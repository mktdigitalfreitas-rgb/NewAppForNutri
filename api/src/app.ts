import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import './types.js';
import { config } from './config.js';
import {
  avisoDeEsquema,
  conferirEsquema,
  openDatabase,
  type Db,
  type EstadoDoEsquema,
} from './db/index.js';
import { motivoDoDefeito } from './lib/diagnostico.js';
import { AppError } from './lib/errors.js';
import { instalarMensagensEmPortugues } from './lib/validacao.js';
import { createPhotoStorage, type PhotoStorage } from './lib/photos.js';
import { authRoutes } from './routes/auth.js';
import { foodRoutes } from './routes/foods.js';
import { patientRoutes } from './routes/me.js';
import { nutritionistRoutes } from './routes/patients.js';
import { conjuntoDeTriagem, type ConjuntoDeTriagem } from './intake/conjunto.js';
import { PERGUNTAS, TEXTO_DE_ABERTURA } from './intake/perguntas.js';
import { photoRoutes } from './routes/photos.js';
import { erroParaLog } from './security/logs.js';
import { chaveDeLimite } from './security/limites.js';
import { origemPermitida, problemasNasOrigens, varyComOrigin } from './cors.js';
import { rodarManutencao } from './automations/manutencao.js';

export interface BuildOptions {
  /** Banco já aberto (os testes passam um PGlite em memória). */
  db?: Db;
  /** Destino das fotos (os testes passam o de memória). */
  photos?: PhotoStorage;
  /**
   * As perguntas do primeiro acesso.
   *
   * O padrão é a lista escrita e aprovada pelo nutricionista. Os testes
   * passam a sua própria — inclusive a lista VAZIA, que é o estado em que a
   * função inteira fica desligada (decisão §23) e que precisa continuar
   * provado mesmo com as perguntas no ar.
   */
  triagem?: ConjuntoDeTriagem;
  databaseUrl?: string;
  logger?: boolean;
  /**
   * Os endereços de navegador autorizados. O padrão é o que está configurado
   * em `CORS_ORIGIN`; os testes passam a sua lista, porque é a configuração
   * que precisa ser provada nos dois estados (dentro e fora da lista).
   */
  corsOrigins?: string[];
  /**
   * A manutenção periódica (expurgo das remoções vencidas) pegando carona nas
   * requisições. Desligada nos testes por padrão; o teste que a prova liga.
   */
  manutencaoAutomatica?: boolean;
  /**
   * Os tempos da manutenção. Os testes encurtam o intervalo para provar o
   * batimento sem esperar uma hora.
   */
  manutencao?: {
    intervaloMinutos?: number;
    expiracaoMinutos?: number;
    maxFotos?: number;
    /** Dias de guarda do PDF importado; o teste o encurta para zero. */
    pdfDias?: number;
    maxPdfs?: number;
  };
}

export async function buildApp(options: BuildOptions = {}): Promise<FastifyInstance> {
  /**
   * As mensagens do Zod em português, antes de qualquer esquema rodar.
   *
   * Sem isto o aplicativo recebia, e mostrava na tela do paciente,
   * `"Too big: expected string to have <=80 characters"` (achado P3 do
   * fiscal). Ver `src/lib/validacao.ts`.
   */
  instalarMensagensEmPortugues();

  const corsOrigins = options.corsOrigins ?? config.corsOrigins;
  /**
   * Conferido na SUBIDA e gritado no log. Não derruba o servidor de
   * propósito: a mesma configuração serve o app do paciente, e recusar subir
   * por causa do endereço do site trocaria "o site fica mudo" por "o app
   * inteiro para". Ver `src/cors.ts`.
   */
  const avisosDeCors = options.corsOrigins ? [] : problemasNasOrigens(config.corsOriginBruto);

  const app = Fastify({
    logger:
      options.logger ??
      (config.isTest ? false : { level: config.isProduction ? 'info' : 'debug' }),
    // A foto chega em base64 no corpo do JSON, e base64 infla ~33%.
    bodyLimit: 12 * 1024 * 1024,
    trustProxy: config.isProduction,
  });

  const db = options.db ?? (await openDatabase(options.databaseUrl));
  app.decorate('db', db);
  app.decorate('photos', options.photos ?? createPhotoStorage());
  app.decorate('triagem', options.triagem ?? conjuntoDeTriagem(PERGUNTAS, TEXTO_DE_ABERTURA));
  app.addHook('onClose', async () => {
    // Só fechamos o que nós abrimos: quem passou o banco cuida de fechá-lo.
    if (!options.db) await db.close();
  });

  for (const aviso of avisosDeCors) app.log.warn(`[cors] ${aviso}`);

  /**
   * O BATIMENTO DA MANUTENÇÃO.
   *
   * O expurgo das remoções vencidas tinha um chamador só — a nutricionista
   * tocando "rodar agora" —, então em produção o dado que a paciente mandou
   * apagar ficava guardado indefinidamente (LGPD art. 18). Não há processo
   * vivo numa função de borda, então o relógio pega carona no único evento
   * garantido: uma requisição qualquer. O banco guarda a hora da última
   * corrida; a memória do processo só serve para não perguntar ao banco a
   * cada requisição. Ver `src/automations/manutencao.ts`.
   */
  if (options.manutencaoAutomatica ?? config.manutencaoAutomatica) {
    const opcoesDaManutencao = {
      intervaloMinutos: options.manutencao?.intervaloMinutos ?? config.manutencaoIntervaloMinutos,
      expiracaoMinutos: options.manutencao?.expiracaoMinutos ?? config.manutencaoExpiracaoMinutos,
      maxFotos: options.manutencao?.maxFotos ?? config.manutencaoMaxFotos,
      pdfDias: options.manutencao?.pdfDias ?? config.pdfDoPlanoDias,
      maxPdfs: options.manutencao?.maxPdfs ?? config.pdfDoPlanoMaxPorCorrida,
    };
    // Um minuto de folga entre duas perguntas ao banco, por processo. Com o
    // intervalo em 60 min isso é, no pior caso, uma consulta por minuto —
    // nada perto de uma por requisição.
    const folgaEntrePerguntas = Math.min(60_000, opcoesDaManutencao.intervaloMinutos * 60_000);
    let proximaPergunta = 0;
    /** Uma corrida por processo. Sem isto, soltar o `await` soltaria N. */
    let correndo = false;
    /**
     * A corrida em voo, para quem PRECISA esperá-la — que são os testes, e
     * só eles. Nenhuma requisição a espera: é exatamente esse o conserto.
     * Sem esta alça, provar o expurgo automático viraria `setTimeout` em
     * teste, que é como se compra instabilidade a prazo.
     */
    let emCurso: Promise<void> = Promise.resolve();
    app.decorate('manutencaoEmCurso', () => emCurso);

    /**
     * A manutenção NÃO é esperada pela requisição que a dispara.
     *
     * Era, e o fiscal mediu o preço: `GET /health` levando **6.085 ms** com
     * 20 fotos na fila a 300 ms cada. Quem pagava era um usuário qualquer,
     * escolhido por azar — e o candidato mais provável é justamente o
     * monitor de disponibilidade, que bate de hora em hora, que é o mesmo
     * intervalo do expurgo. O instrumento que existe para dizer se a API
     * está de pé seria o que mais a veria lenta.
     *
     * Soltar o `await` é o conserto certo e não o atalho: nada na resposta
     * depende do resultado do expurgo, e o estado dele mora no banco
     * (`maintenance_jobs`), não nesta requisição. Se o runtime congelar o
     * processo no meio — é serverless, acontece —, a tomada do serviço
     * expira em `MANUTENCAO_EXPIRACAO_MINUTOS` e a próxima requisição
     * recomeça de onde deu; a fila de fotos só perde uma entrada depois que
     * o armazenamento confirma. Ver `src/automations/manutencao.ts`.
     */
    app.addHook('onRequest', async () => {
      const agora = Date.now();
      if (correndo || agora < proximaPergunta) return;
      proximaPergunta = agora + folgaEntrePerguntas;
      correndo = true;
      const comeco = Date.now();
      emCurso = rodarManutencao(db, app.photos, opcoesDaManutencao, (_file, erro) =>
        // O NOME DO ARQUIVO não entra no log: ele é a chave que dá acesso à
        // imagem (§4/A2). Só o motivo.
        app.log.error({ err: erro }, 'falha ao apagar foto expurgada do armazenamento'),
      )
        .then((resultado) => {
          if (
            resultado.rodou &&
            (resultado.refeicoes || resultado.pesagens || resultado.fotosApagadas)
          ) {
            app.log.info(
              { expurgo: resultado, ms: Date.now() - comeco },
              'manutenção: remoções vencidas apagadas',
            );
          }
        })
        .catch((erro: unknown) => {
          // Manutenção que falha não pode derrubar a requisição de ninguém —
          // e agora nem poderia, porque ninguém está esperando por ela.
          app.log.error({ err: erroParaLog(erro) }, 'manutenção periódica falhou');
        })
        .finally(() => {
          correndo = false;
        });
      void emCurso;
    });
  }

  /**
   * O esquema conferido na SUBIDA, e gritado como ERRO.
   *
   * Um banco atrás do código não deixa nenhuma tela funcionar, então isto não
   * é aviso: é erro no log, no primeiro lugar em que alguém olha. Não derruba
   * a subida porque um processo que não sobe não responde o `/health`, e é
   * justamente o `/health` que precisa explicar o que está faltando.
   *
   * O `catch` NÃO é mais mudo. Ele engolia a exceção do pacote publicado
   * (`loadMigrations()` sem o SQL) e por isso a subida não deixava nenhum
   * rastro do que o `/health` ia reclamar logo em seguida. Ver
   * `src/db/migrations.ts`.
   */
  const esquemaNaSubida = await conferirEsquema(db).catch((erro: unknown) => {
    const motivo = motivoDoDefeito(erro);
    app.log.error({ err: erroParaLog(erro) }, 'não consegui conferir o esquema na subida');
    if (!config.isTest) console.error('[esquema] não consegui conferir o esquema na subida', motivo);
    return null;
  });
  const avisoDoEsquema = esquemaNaSubida ? avisoDeEsquema(esquemaNaSubida) : null;
  if (avisoDoEsquema) app.log.error(`[esquema] ${avisoDoEsquema}`);

  await app.register(helmet, {
    contentSecurityPolicy: false, // API JSON, não serve HTML
    // Com CORS configurado, `same-site` barraria a leitura da resposta pelo
    // app rodando em outra porta — o navegador recusa antes de o JavaScript
    // ver qualquer coisa. Sem CORS (o caso do celular), fica no padrão
    // restritivo.
    crossOriginResourcePolicy: {
      policy: corsOrigins.length > 0 ? 'cross-origin' : 'same-site',
    },
  });

  await app.register(jwt, {
    secret: config.jwt.secret,
    sign: { expiresIn: config.jwt.expiresIn },
  });

  await app.register(rateLimit, {
    global: true,
    max: config.rateLimitMax,
    timeWindow: '1 minute',
    // Por usuário logado quando o token for VERDADEIRO; por IP caso
    // contrário. A versão anterior usava os últimos 24 caracteres do
    // cabeçalho `Authorization` sem conferir nada, e quem variasse esse
    // cabeçalho ganhava uma cota nova a cada requisição — o teto deixava de
    // existir. Ver `src/security/limites.ts`.
    keyGenerator: chaveDeLimite,
    // SEM `errorResponseBuilder` aqui, de propósito. Ele devolvia um objeto
    // simples, sem `statusCode`, e o tradutor de erros logo abaixo decide
    // pelo `statusCode`: o resultado é que a requisição bloqueada saía como
    // **500 internal_error** em vez de 429. Medido contra a instância local
    // na Rodada 3 (`x-ratelimit-remaining: 0` + `retry-after: 6` numa
    // resposta 500). O corpo certo já é montado no ramo `status === 429` do
    // tradutor, que é o mesmo texto — então o lugar certo é um só.
  });

  /**
   * CORS: o app no celular não precisa, mas o app no navegador não funciona
   * sem ele.
   *
   * Os cabeçalhos sozinhos não bastavam. Antes de um POST com
   * `Content-Type: application/json`, o navegador manda um OPTIONS de
   * sondagem, e o Fastify respondia 404 a ele porque nenhuma rota declara
   * OPTIONS — e um 404 reprova a sondagem, então a requisição de verdade
   * nunca saía. Por isso o OPTIONS é respondido aqui, com 204.
   */
  if (corsOrigins.length > 0) {
    app.addHook('onSend', async (request, reply) => {
      // `Vary: Origin` SEMPRE, inclusive quando a origem é recusada: a
      // resposta passou a depender do cabeçalho `Origin`, e sem isto um cache
      // compartilhado serviria a resposta de uma origem para outra.
      //
      // SOMANDO ao que já estiver em `Vary`, nunca sobrescrevendo: hoje nada
      // mais escreve esse cabeçalho, mas no dia em que entrar compressão
      // (`Vary: Accept-Encoding`) apagá-lo seria um defeito caríssimo de
      // achar. Ver `varyComOrigin` em `src/cors.ts`.
      reply.header('Vary', varyComOrigin(reply.getHeader('Vary') as string | string[] | undefined));
      const permitida = origemPermitida(corsOrigins, request.headers.origin);
      // Fora da lista (ou sem `Origin`): nenhum cabeçalho de CORS. O navegador
      // barra sozinho; quem não é navegador nunca precisou deles.
      if (!permitida) return;
      // A origem QUE BATEU, uma só. Mandar a lista inteira é cabeçalho
      // inválido, e `*` abriria a API para qualquer site.
      reply.header('Access-Control-Allow-Origin', permitida);
      reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      reply.header('Access-Control-Max-Age', '600');
    });

    app.options('/*', async (_request, reply) => reply.code(204).send());
  }

  /**
   * Tradutor de erros.
   *
   * O app SEMPRE recebe `{ error, message }` com a mensagem em português e
   * sem jargão. O que é detalhe interno fica no log do servidor — uma
   * mensagem de erro do Postgres na tela do paciente não ajuda ninguém e
   * conta a estranhos como o sistema é feito por dentro.
   */
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      const first = error.issues[0];
      return reply.code(400).send({
        error: 'validation_error',
        message: first?.message ?? 'Confira os dados enviados.',
        field: first?.path.join('.') ?? null,
      });
    }
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({ error: error.code, message: error.message });
    }
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 429) {
      return reply.code(429).send({
        error: 'too_many_requests',
        message: 'Muitas requisições em pouco tempo. Tente de novo em instantes.',
      });
    }
    if (status === 413) {
      return reply.code(413).send({
        error: 'payload_too_large',
        message: 'O envio é muito grande. Tente uma foto menor.',
      });
    }
    if (status === 400) {
      return reply.code(400).send({
        error: 'bad_request',
        message: 'Não entendi o pedido. Confira os dados enviados.',
      });
    }

    // O erro vai SANITIZADO para o log: um erro do Postgres carrega o valor
    // da linha em `detail` ("Key (photo_file)=(…)", "Key (email)=(…)"), e o
    // log do servidor é lido por quem tem o painel da hospedagem. Ver
    // `src/security/logs.ts`.
    request.log.error({ err: erroParaLog(error) }, 'erro não tratado');
    return reply.code(500).send({
      error: 'internal_error',
      message: 'Algo deu errado do nosso lado. Tente novamente em instantes.',
    });
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ error: 'not_found', message: 'Endereço não encontrado.' }),
  );

  /**
   * Diagnóstico da implantação. É a primeira coisa a abrir depois de subir a
   * API em algum lugar, e responde as três perguntas que de fato dão errado:
   * o banco respondeu, as fotos vão para onde, a IA está ligada.
   *
   * O estado do banco é consultado aqui, e não presumido: uma DATABASE_URL
   * errada só apareceria na primeira tela que o paciente abrisse, como um
   * erro genérico. A mensagem do erro NÃO é devolvida — ela carrega a
   * máquina e o usuário do banco.
   */
  app.get('/health', async () => {
    /**
     * DUAS perguntas, dois `try` — e é aqui que estava o defeito.
     *
     * Antes era um `try` só, cobrindo o `SELECT 1` e a conferência do
     * esquema, com um `catch` que escrevia `database: 'erro'` e
     * `esquema: null`. Em produção o pacote publicado viaja SEM o SQL das
     * migrações, e `conferirEsquema()` pedia a lista a `loadMigrations()`,
     * que nesse estado lança. Resultado: `{"ok":false,"database":"erro"}`
     * com o banco perfeitamente são, atendendo login e `/patients` ao lado.
     * Um defeito que nenhuma rota normal dispara, porque nenhuma outra chama
     * `conferirEsquema()` — e que não aparecia no log porque o `app.log`
     * daquele runtime não chega a lugar nenhum que alguém leia.
     *
     * As duas falhas agora são separadas: "o banco não respondeu" e "não
     * consegui conferir o esquema" são coisas diferentes e passaram a ter
     * nomes diferentes. E o MOTIVO sai no corpo, higienizado
     * (`src/lib/diagnostico.ts`): o instrumento de diagnóstico não pode ser
     * o único lugar onde a informação se perde.
     */
    let database: 'ok' | 'erro' | 'esquema-desatualizado' | 'esquema-a-frente' = 'ok';
    let esquema: EstadoDoEsquema | null = null;
    const problemas: Array<{ onde: string; classe: string; codigo: string | null; resumo: string }> =
      [];

    const anotar = (onde: string, erro: unknown, mensagem: string): void => {
      const motivo = motivoDoDefeito(erro);
      problemas.push({ onde, ...motivo });
      app.log.error({ err: erroParaLog(erro) }, mensagem);
      // `console.error` ALÉM do logger, de propósito. Na função de borda o
      // pino não aparece no painel de logs; o `console` aparece. Sem esta
      // linha o motivo some exatamente onde ele é mais caro de achar.
      if (!config.isTest) console.error(`[health] ${mensagem}`, motivo);
    };

    try {
      await app.db.all('SELECT 1');
    } catch (erro) {
      database = 'erro';
      anotar('banco', erro, 'o banco não respondeu no /health');
    }

    if (database === 'ok') {
      try {
        /**
         * O esquema é CONSULTADO a cada chamada, e não guardado da subida:
         * as migrações podem ser aplicadas com a API no ar, e aí o `/health`
         * tem de ficar verde sem precisar reiniciar nada.
         */
        esquema = await conferirEsquema(app.db);
        if (!esquema.ok) database = 'esquema-desatualizado';
        else if (esquema.adiante.length > 0) database = 'esquema-a-frente';
      } catch (erro) {
        anotar('esquema', erro, 'não consegui conferir o esquema no /health');
      }
    }

    const avisoDeEsquemaAgora = esquema ? avisoDeEsquema(esquema) : null;
    return {
      /**
       * `ok` responde UMA pergunta: esta API serve as telas agora?
       *
       * Banco à frente do código responde que sim — as migrações deste
       * sistema só acrescentam, e quem voltou o código atrás continua com o
       * app funcionando. O aviso vai em `esquemaAvisos`, que é onde se lê o
       * que precisa de atenção sem precisar de plantão.
       */
      ok: database === 'ok' || database === 'esquema-a-frente',
      env: config.env,
      database,
      /**
       * O que falta para o código rodar, em números e em português. Sai
       * sempre, inclusive quando está tudo certo, porque "qual versão do
       * esquema está no ar" é a pergunta de toda investigação de defeito.
       */
      esquema: esquema
        ? {
            exigida: esquema.exigida,
            aplicada: esquema.aplicada,
            faltando: esquema.faltando,
            adiante: esquema.adiante,
          }
        : null,
      esquemaAvisos: avisoDeEsquemaAgora ? [avisoDeEsquemaAgora] : [],
      /**
       * O QUE deu errado, higienizado. Lista vazia é o estado normal.
       *
       * Fica fora de `esquemaAvisos` porque são coisas de natureza
       * diferente: aquilo é um recado para a pessoa, isto é a evidência que
       * sobrou do erro. Sem máquina, sem usuário, sem caminho, sem valor de
       * linha — ver `src/lib/diagnostico.ts`.
       */
      problemas,
      aiEnabled: config.analysis.apiKey.length > 0,
      photos: app.photos.kind,
      /**
       * Configuração de CORS com problema (endereço com caminho, endereço que
       * não é endereço). Vem AQUI porque é a primeira tela que se abre depois
       * de publicar, e porque o sintoma — site mudo, sem erro nenhum — não
       * aparece em lugar nenhum além desta lista.
       *
       * Sai a QUANTIDADE de origens, não a lista: `/health` é aberto sem
       * sessão. O texto do aviso cita o valor configurado porque sem ele o
       * aviso não serve para nada, e ele só existe quando há o que consertar.
       */
      corsOrigens: corsOrigins.length,
      corsAvisos: avisosDeCors,
    };
  });

  await app.register(authRoutes);
  await app.register(patientRoutes);
  await app.register(nutritionistRoutes);
  await app.register(photoRoutes);
  await app.register(foodRoutes);

  return app;
}
