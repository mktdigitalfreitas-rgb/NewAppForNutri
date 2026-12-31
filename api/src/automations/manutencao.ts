/**
 * A manutenção que roda SOZINHA.
 *
 * ---------------------------------------------------------------------------
 * O problema
 * ---------------------------------------------------------------------------
 *
 * `expurgarRemocoesVencidas()` tinha um chamador só: `POST /automations/run`,
 * que é a nutricionista tocando "rodar agora" na tela. Não há cron nenhum no
 * repositório. Em produção, portanto, "removido é removido" era mentira: a
 * refeição que a paciente mandou apagar e a foto dela continuariam guardadas,
 * invisíveis, até alguém abrir uma tela. Dado de saúde que não some quando o
 * titular pede para sumir não é um defeito de conveniência — é a promessa que
 * a LGPD cobra (art. 18, V e VI).
 *
 * ---------------------------------------------------------------------------
 * Por que não um cron de verdade
 * ---------------------------------------------------------------------------
 *
 * A API é uma função: só existe enquanto responde. Não há processo vivo onde
 * pendurar um `setInterval` — e onde houvesse (o servidor em contêiner), cada
 * réplica rodaria o seu, concorrendo entre si. Então o batimento vem do único
 * evento que com certeza acontece: **uma requisição qualquer**. Toda
 * requisição pergunta ao banco, no máximo uma vez por intervalo e por
 * processo, se já passou da hora. Quem pega o serviço é um só, porque a
 * tomada é um `UPDATE` condicionado — dois processos tentando, um ganha.
 *
 * Isso é suficiente porque o estado que o expurgo apaga só é alcançável por
 * uma API que está recebendo requisições. Uma API sem nenhum tráfego por
 * semanas é uma API que ninguém está usando; ainda assim, `docs/OPERACAO.md`
 * (seção 2) manda pendurar um monitor gratuito batendo `GET /health` de hora
 * em hora, para que o relógio não dependa de ninguém abrir o aplicativo.
 *
 * **Quem chama isto NÃO espera pelo resultado.** O gancho `onRequest` solta a
 * corrida e devolve na hora: enquanto ele esperava, um `GET /health` foi
 * medido em 6.085 ms com 20 fotos na fila, pago por um usuário qualquer. Ver
 * o comentário do gancho em `src/app.ts`.
 *
 * ---------------------------------------------------------------------------
 * Por que a fila de fotos
 * ---------------------------------------------------------------------------
 *
 * Apagar a linha (Postgres) e apagar o arquivo (Storage) são dois sistemas.
 * Entre um e outro o processo pode ser congelado — é serverless, e isso
 * acontece. Sem fila, o arquivo ficaria órfão no armazenamento, sem nenhuma
 * linha apontando para ele: ninguém saberia que ele existe para apagá-lo
 * depois, e ele é uma foto de comida de uma pessoa identificada. A fila é
 * escrita antes da linha sair e só é limpa quando o armazenamento confirma.
 */
import type { Db } from '../db/index.js';
import {
  expurgarRemocoesVencidas,
  falhaAoApagarFoto,
  fotoApagadaDaFila,
  fotosNaFilaDeExclusao,
  tamanhoDaFilaDeFotos,
} from '../data/remocoes.js';
import { expurgarPdfsVencidos, limparRestosDeImportacoes } from '../data/plano-importado.js';
import { deletePhoto, type PhotoStorage } from '../lib/photos.js';
import { esquecerFoto } from '../security/fotos.js';

export const SERVICO_DE_EXPURGO = 'expurgo';

export interface ResultadoDaManutencao {
  /** Falso quando outro processo já estava com o serviço, ou ainda não deu a hora. */
  rodou: boolean;
  refeicoes: number;
  pesagens: number;
  fotosApagadas: number;
  /** O que ficou para a próxima (fila maior que o teto, ou falha do armazenamento). */
  fotosNaFila: number;
  /** PDFs de plano cujo prazo de guarda venceu e que saíram do banco. */
  pdfsExpurgados: number;
  /**
   * Importações já sem arquivo que ainda guardavam o cabeçalho e o rascunho
   * lidos dele — o resto que o caminho antigo de "descartar" deixava.
   */
  restosLimpos: number;
}

const PARADO: ResultadoDaManutencao = {
  rodou: false,
  refeicoes: 0,
  pesagens: 0,
  fotosApagadas: 0,
  fotosNaFila: 0,
  pdfsExpurgados: 0,
  restosLimpos: 0,
};

export interface OpcoesDaManutencao {
  /** Minutos entre uma corrida e outra. */
  intervaloMinutos: number;
  /** Depois de quanto tempo uma corrida pendurada é considerada morta. */
  expiracaoMinutos: number;
  /** Teto de fotos apagadas por corrida, para não demorar na requisição de alguém. */
  maxFotos: number;
  /** Dias de guarda do PDF importado. Padrão: 180. */
  pdfDias?: number;
  /** Teto de PDFs expurgados por corrida. Padrão: 50. */
  maxPdfs?: number;
  agora?: Date;
}

/**
 * Toma o serviço para este processo, se estiver na hora e ninguém o tiver.
 *
 * É um `UPDATE` condicionado com `RETURNING`: o Postgres serializa as duas
 * tentativas simultâneas, e a segunda não encontra mais a linha no estado que
 * a condição exige. Sem `SELECT` antes — entre ler e escrever caberia o outro
 * processo.
 */
async function tomarOServico(
  db: Db,
  opcoes: OpcoesDaManutencao,
): Promise<boolean> {
  const agora = opcoes.agora ?? new Date();
  const limiteDoIntervalo = new Date(
    agora.getTime() - opcoes.intervaloMinutos * 60_000,
  ).toISOString();
  const limiteDaExpiracao = new Date(
    agora.getTime() - opcoes.expiracaoMinutos * 60_000,
  ).toISOString();

  // A primeira corrida de todas: a linha ainda não existe.
  await db.run(
    `INSERT INTO maintenance_jobs (job) VALUES (@job) ON CONFLICT (job) DO NOTHING`,
    { job: SERVICO_DE_EXPURGO },
  );

  const tomada = await db.run(
    `UPDATE maintenance_jobs
        SET started_at = @agora
      WHERE job = @job
        -- deu a hora desde a última corrida COMPLETA...
        AND (finished_at IS NULL OR finished_at <= @limiteDoIntervalo)
        -- ...e ninguém está com ela agora (ou quem estava morreu no meio).
        AND (started_at IS NULL OR started_at <= @limiteDaExpiracao
             OR (finished_at IS NOT NULL AND finished_at >= started_at))`,
    {
      job: SERVICO_DE_EXPURGO,
      agora: agora.toISOString(),
      limiteDoIntervalo,
      limiteDaExpiracao,
    },
  );
  return tomada > 0;
}

async function devolverOServico(db: Db, erro: string | null, agora: Date): Promise<void> {
  await db.run(
    `UPDATE maintenance_jobs SET finished_at = @agora, last_error = @erro WHERE job = @job`,
    { job: SERVICO_DE_EXPURGO, agora: agora.toISOString(), erro },
  );
}

/**
 * Drena a fila de fotos: apaga do armazenamento e só então tira da fila.
 *
 * A ordem importa. Ao contrário (tirar da fila e depois apagar), uma falha do
 * armazenamento perderia o arquivo de vista para sempre.
 */
export async function drenarFilaDeFotos(
  db: Db,
  photos: PhotoStorage,
  limite: number,
  aoFalhar?: (file: string, erro: unknown) => void,
): Promise<number> {
  let apagadas = 0;
  for (const file of await fotosNaFilaDeExclusao(db, limite)) {
    try {
      await deletePhoto(photos, file);
      await esquecerFoto(db, file);
      await fotoApagadaDaFila(db, file);
      apagadas += 1;
    } catch (erro) {
      // Continua na fila, com a tentativa contada: foto que não some é
      // problema para insistir, não para desistir.
      await falhaAoApagarFoto(db, file, erro instanceof Error ? erro.message : String(erro));
      aoFalhar?.(file, erro);
    }
  }
  return apagadas;
}

/**
 * O expurgo de TODOS os consultórios, se for a hora.
 *
 * Note o recorte ausente: aqui não há `nutritionistId`. `POST /automations/run`
 * expurga só o consultório de quem chamou, porque lá quem chama é uma pessoa;
 * esta é a manutenção do SERVIDOR, e o prazo de 72 h é o mesmo para todo
 * mundo. É justamente o que faltava: sem ela, o consultório cuja
 * nutricionista nunca toca "rodar agora" nunca apaga nada.
 */
export async function rodarManutencao(
  db: Db,
  photos: PhotoStorage,
  opcoes: OpcoesDaManutencao,
  aoFalhar?: (file: string, erro: unknown) => void,
): Promise<ResultadoDaManutencao> {
  const agora = opcoes.agora ?? new Date();
  if (!(await tomarOServico(db, opcoes))) return PARADO;

  try {
    const expurgo = await expurgarRemocoesVencidas(db, { agora });
    const fotosApagadas = await drenarFilaDeFotos(db, photos, opcoes.maxFotos, aoFalhar);
    /**
     * O PDF do plano importado entra na mesma corrida.
     *
     * Ele é documento de TERCEIRO — nome, idade e às vezes a foto do rosto da
     * pessoa para quem o plano foi escrito —, e ficava guardado para sempre:
     * a manutenção que expurga foto de refeição não sabia que ele existe.
     */
    const pdfsExpurgados = await expurgarPdfsVencidos(db, {
      dias: opcoes.pdfDias ?? 180,
      limite: opcoes.maxPdfs ?? 50,
      agora,
    });
    /**
     * E os RESTOS do caminho velho: importação já sem arquivo que ainda
     * guarda o cabeçalho (nome, idade, contato) e o rascunho de alguém que
     * pode nem ser paciente daqui. Roda sempre, de graça quando não há nada.
     */
    const restosLimpos = await limparRestosDeImportacoes(db, { limite: opcoes.maxPdfs ?? 50 });
    await devolverOServico(db, null, new Date());
    return {
      rodou: true,
      refeicoes: expurgo.refeicoes,
      pesagens: expurgo.pesagens,
      fotosApagadas,
      fotosNaFila: await tamanhoDaFilaDeFotos(db),
      pdfsExpurgados,
      restosLimpos,
    };
  } catch (erro) {
    // Devolve o serviço mesmo quebrado: senão a próxima corrida só aconteceria
    // depois da expiração, e o motivo não ficaria registrado em lugar nenhum.
    await devolverOServico(
      db,
      erro instanceof Error ? erro.message.slice(0, 300) : String(erro).slice(0, 300),
      new Date(),
    ).catch(() => {});
    throw erro;
  }
}
