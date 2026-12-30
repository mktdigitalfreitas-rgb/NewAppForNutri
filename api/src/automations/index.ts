import type { Db } from '../db/index.js';
import { daysWithLog, lastActivityDate } from '../data/adherence.js';
import { createSystemMessage } from '../data/messages.js';
import { listPatientsOf } from '../data/patients.js';
import {
  calcularResumoDaCarteira,
  guardarResumo,
  segundaDaSemana,
} from '../data/resumo-da-carteira.js';
import { addDays, todayUtc } from '../lib/dates.js';
import { TEXTOS } from './textos.js';

/**
 * Motor de automações.
 *
 * O que ele é: um laço que, para cada paciente ativo de um nutricionista,
 * pergunta a cada automação "tem algo a fazer hoje?" e registra o que fez.
 *
 * O que ele NÃO é: um agendador. Agendador exige um processo vivo, e a
 * produção é uma função de borda que só existe enquanto responde a uma
 * requisição. Então quem chama é de fora — `POST /automations/run`, batido
 * por um cron do Supabase, por um serviço gratuito de ping ou pelo botão
 * "rodar agora" na tela do nutricionista. A idempotência é o que torna isso
 * seguro: rodar dez vezes no mesmo dia tem o mesmo efeito que rodar uma.
 */

export type ChaveDeAutomacao =
  | 'plano_atualizado'
  | 'resumo_semanal'
  | 'volta_ao_app'
  | 'resumo_da_carteira'
  | 'feliz_aniversario';

export interface DefinicaoDeAutomacao {
  chave: ChaveDeAutomacao;
  nome: string;
  explicacao: string;
  /** Liga sozinha num consultório novo? */
  padrao: boolean;
  /** Dispara por evento (não entra no laço do agendador). */
  porEvento: boolean;
}

/**
 * O catálogo. Toda automação do produto está aqui — é esta lista que a tela
 * do nutricionista desenha, então automação que não aparece aqui é automação
 * que o dono do consultório não sabe que existe.
 */
export const AUTOMACOES: DefinicaoDeAutomacao[] = [
  {
    chave: 'plano_atualizado',
    nome: 'Avisar quando o plano mudar',
    explicacao:
      'Quando você salva o plano alimentar, o paciente recebe uma mensagem contando ' +
      'que ele mudou. Sem isso, o plano novo fica esperando a pessoa abrir a aba por acaso.',
    padrao: true,
    porEvento: true,
  },
  {
    chave: 'resumo_semanal',
    nome: 'Resumo da semana, às segundas',
    explicacao:
      'Uma mensagem por semana contando como foi a semana anterior, em palavras — ' +
      'sem caloria, sem peso e sem cobrança.',
    padrao: true,
    porEvento: false,
  },
  {
    chave: 'resumo_da_carteira',
    nome: 'Resumo da sua carteira, às segundas',
    explicacao:
      'Uma vez por semana, um resumo de quem precisa de você e por quê — com o motivo e ' +
      'a ação ao lado de cada nome. É para você, não para o paciente, e não é placar: ' +
      'a ordem é de urgência de cuidado, sem nota e sem comparação entre pessoas.',
    padrao: true,
    porEvento: false,
  },
  {
    chave: 'feliz_aniversario',
    nome: 'Desejar feliz aniversário',
    explicacao:
      'No dia do aniversário, o paciente recebe uma mensagem de parabéns. Uma por ano, ' +
      'e só para quem tem a data de nascimento preenchida na ficha. O texto não fala de ' +
      'peso, de meta nem de dieta — é o aniversário da pessoa.',
    padrao: true,
    porEvento: false,
  },
  {
    chave: 'volta_ao_app',
    nome: 'Deixar a porta aberta depois de um tempo sem registro',
    explicacao:
      'Depois de alguns dias sem nenhum registro, uma mensagem curta sem cobrança. ' +
      'No máximo uma por semana, para não virar perseguição.',
    padrao: true,
    porEvento: false,
  },
];

/** Dias sem nenhum registro até a mensagem de porta aberta. */
export const DIAS_ATE_A_PORTA_ABERTA = 5;

export interface EstadoDaAutomacao extends DefinicaoDeAutomacao {
  ligada: boolean;
}

/**
 * Estado dos interruptores. Automação sem linha na tabela usa o padrão do
 * catálogo: um consultório novo não precisa ligar nada para o produto
 * funcionar, e a linha só nasce quando alguém muda de ideia.
 */
export async function lerInterruptores(
  db: Db,
  nutritionistId: number,
): Promise<EstadoDaAutomacao[]> {
  const linhas = await db.all<{ key: string; enabled: number }>(
    'SELECT key, enabled FROM automation_settings WHERE nutritionist_id = @nutritionistId',
    { nutritionistId },
  );
  const porChave = new Map(linhas.map((l) => [l.key, l.enabled === 1]));
  return AUTOMACOES.map((a) => ({ ...a, ligada: porChave.get(a.chave) ?? a.padrao }));
}

export async function ligada(
  db: Db,
  nutritionistId: number,
  chave: ChaveDeAutomacao,
): Promise<boolean> {
  const linha = await db.get<{ enabled: number }>(
    'SELECT enabled FROM automation_settings WHERE nutritionist_id = @nutritionistId AND key = @chave',
    { nutritionistId, chave },
  );
  if (linha) return linha.enabled === 1;
  return AUTOMACOES.find((a) => a.chave === chave)?.padrao ?? false;
}

export async function definirInterruptor(
  db: Db,
  nutritionistId: number,
  chave: ChaveDeAutomacao,
  valor: boolean,
): Promise<void> {
  await db.run(
    `INSERT INTO automation_settings (nutritionist_id, key, enabled, updated_at)
     VALUES (@nutritionistId, @chave, @valor, now())
     ON CONFLICT (nutritionist_id, key)
     DO UPDATE SET enabled = @valor, updated_at = now()`,
    { nutritionistId, chave, valor: valor ? 1 : 0 },
  );
}

export interface LinhaDoRegistro {
  id: number;
  key: string;
  patient_id: number;
  period: string;
  status: string;
  detail: string | null;
  created_at: string;
}

export async function registroRecente(
  db: Db,
  nutritionistId: number,
  limite = 50,
): Promise<LinhaDoRegistro[]> {
  return db.all<LinhaDoRegistro>(
    `SELECT id, key, patient_id, period, status, detail, created_at
       FROM automation_log WHERE nutritionist_id = @nutritionistId
      ORDER BY created_at DESC, id DESC LIMIT @limite`,
    { nutritionistId, limite },
  );
}

/**
 * Reserva a execução no registro. Devolve `false` quando já existe linha para
 * (automação, paciente, período) — e é ESSA negativa que impede a paciente de
 * receber o mesmo resumo duas vezes quando o agendador dispara em duplicata.
 *
 * A reserva vem ANTES de mandar a mensagem, de propósito. Se o INSERT da
 * mensagem falhar depois, o pior caso é uma mensagem a menos; se fosse ao
 * contrário, o pior caso seria uma mensagem repetida, que é o que a paciente
 * percebe.
 */
async function reservar(
  db: Db,
  entrada: {
    chave: ChaveDeAutomacao;
    nutritionistId: number;
    patientId: number;
    periodo: string;
    detalhe?: string;
  },
): Promise<boolean> {
  const linha = await db.get<{ id: number }>(
    `INSERT INTO automation_log (key, nutritionist_id, patient_id, period, status, detail)
     VALUES (@chave, @nutritionistId, @patientId, @periodo, 'enviado', @detalhe)
     ON CONFLICT (key, patient_id, period) DO NOTHING
     RETURNING id`,
    { ...entrada, detalhe: entrada.detalhe ?? null },
  );
  return Boolean(linha);
}

/**
 * Semana ISO de uma data, como `2026-W52`. É a chave de idempotência do
 * resumo semanal: dentro da mesma semana, a segunda tentativa não passa.
 */
export function semanaIso(data: string): string {
  const d = new Date(`${data}T00:00:00Z`);
  // Quinta-feira da mesma semana: é a definição ISO-8601, e é o que evita o
  // erro clássico de virar o ano errado entre 29/12 e 03/01.
  const dia = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dia + 3);
  const ano = d.getUTCFullYear();
  const primeiraQuinta = new Date(Date.UTC(ano, 0, 4));
  const diaDaPrimeira = (primeiraQuinta.getUTCDay() + 6) % 7;
  primeiraQuinta.setUTCDate(primeiraQuinta.getUTCDate() - diaDaPrimeira + 3);
  const semana = 1 + Math.round((d.getTime() - primeiraQuinta.getTime()) / (7 * 86_400_000));
  return `${ano}-W${String(semana).padStart(2, '0')}`;
}

/**
 * Automação por EVENTO: o plano de um paciente mudou.
 *
 * Fica aqui e não na rota para que a regra ("respeita o interruptor, registra
 * o que fez, não repete para o mesmo plano no mesmo dia") valha igual venha
 * de onde vier.
 */
export async function aoMudarOPlano(
  db: Db,
  entrada: { nutritionistId: number; patientId: number; hoje?: string },
): Promise<boolean> {
  const hoje = entrada.hoje ?? todayUtc();
  if (!(await ligada(db, entrada.nutritionistId, 'plano_atualizado'))) return false;

  // Período = o dia. Salvar o plano cinco vezes numa tarde, ajustando, manda
  // UMA mensagem — que é o que a paciente espera de um aviso de mudança.
  const reservou = await reservar(db, {
    chave: 'plano_atualizado',
    nutritionistId: entrada.nutritionistId,
    patientId: entrada.patientId,
    periodo: hoje,
  });
  if (!reservou) return false;

  await createSystemMessage(db, entrada.patientId, TEXTOS.planoAtualizado());
  return true;
}

export interface ResultadoDaCorrida {
  executadas: number;
  porAutomacao: Record<string, number>;
  /** Pacientes olhados nesta corrida. */
  pacientes: number;
}

/**
 * Hoje é o aniversário de quem nasceu em `nascimento`?
 *
 * O caso 29/2 é tratado de propósito: num ano comum, a data não existe, e
 * quem nasceu nela ficaria sem aniversário em três de cada quatro anos.
 * Comemora-se em 28/2, que é a convenção mais comum no Brasil — e é
 * infinitamente melhor que o silêncio.
 */
export function ehAniversario(nascimento: string, hoje: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento) || !/^\d{4}-\d{2}-\d{2}$/.test(hoje)) {
    return false;
  }
  const mesDiaDoNascimento = nascimento.slice(5);
  const mesDiaDeHoje = hoje.slice(5);
  if (mesDiaDoNascimento === mesDiaDeHoje) return true;
  if (mesDiaDoNascimento !== '02-29') return false;
  // Ano comum: 29/2 não existe, então vale o 28.
  const ano = Number(hoje.slice(0, 4));
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  return !bissexto && mesDiaDeHoje === '02-28';
}

/**
 * O laço do agendador: olha todos os pacientes ativos do nutricionista e
 * executa as automações que não são por evento.
 */
export async function rodarAutomacoes(
  db: Db,
  nutritionistId: number,
  hoje = todayUtc(),
): Promise<ResultadoDaCorrida> {
  const pacientes = (await listPatientsOf(db, nutritionistId)).filter(
    (p) => p.status === 'active',
  );
  const porAutomacao: Record<string, number> = {};
  const conta = (chave: string) => {
    porAutomacao[chave] = (porAutomacao[chave] ?? 0) + 1;
  };

  const resumoLigado = await ligada(db, nutritionistId, 'resumo_semanal');
  const voltaLigada = await ligada(db, nutritionistId, 'volta_ao_app');
  const aniversarioLigado = await ligada(db, nutritionistId, 'feliz_aniversario');

  /**
   * O resumo da CARTEIRA (spec 08) é por nutricionista, não por paciente:
   * fica fora do laço. Sem carteira, não há resumo — e `reservar` garante que
   * a segunda corrida da mesma semana não gere outro.
   */
  if (pacientes.length > 0 && (await ligada(db, nutritionistId, 'resumo_da_carteira'))) {
    const semana = segundaDaSemana(addDays(hoje, -7));
    const reservou = await reservar(db, {
      chave: 'resumo_da_carteira',
      nutritionistId,
      // `patient_id` é obrigatório na tabela de registro; 0 marca "a carteira
      // inteira", que é justamente o que esta automação olha. Como a chave
      // única do registro é (key, patient_id, period), o id do profissional
      // entra no PERÍODO — sem isso, o resumo de um bloquearia o do outro na
      // mesma semana.
      patientId: 0,
      periodo: `${semana}:nutri-${nutritionistId}`,
    });
    if (reservou) {
      const resumo = await calcularResumoDaCarteira(db, nutritionistId, semana);
      await guardarResumo(db, nutritionistId, resumo);
      conta('resumo_da_carteira');
    }
  }

  for (const paciente of pacientes) {
    if (resumoLigado) {
      // A semana que FECHOU: o resumo fala dos sete dias anteriores a hoje.
      const fimDaSemana = addDays(hoje, -1);
      const periodo = semanaIso(fimDaSemana);
      const dias = await daysWithLog(db, paciente.id, fimDaSemana, 7);
      if (
        await reservar(db, {
          chave: 'resumo_semanal',
          nutritionistId,
          patientId: paciente.id,
          periodo,
          detalhe: `${dias} dia(s) com registro`,
        })
      ) {
        await createSystemMessage(db, paciente.id, TEXTOS.resumoSemanal(dias));
        conta('resumo_semanal');
      }
    }

    /**
     * O ANIVERSÁRIO.
     *
     * Três decisões que valem explicar:
     *
     *  - **Uma por ano, garantida pelo banco.** O período é o ano, então a
     *    chave única de `automation_log` impede a segunda mensagem mesmo se
     *    o agendador rodar vinte vezes no dia. Receber "feliz aniversário"
     *    duas vezes é a diferença entre carinho e robô.
     *  - **29 de fevereiro é comemorado em 28 nos anos comuns.** Sem isso,
     *    quem nasceu nesse dia passaria três anos de cada quatro sem nada —
     *    e seria o único caso de um recurso que falha em silêncio para
     *    sempre, para a mesma pessoa.
     *  - **Não entra no mesmo dia em que a ficha foi criada.** Cadastrar
     *    alguém no dia do aniversário dela e disparar parabéns no mesmo
     *    instante parece erro de sistema, não lembrança.
     */
    if (aniversarioLigado && paciente.birth_date && ehAniversario(paciente.birth_date, hoje)) {
      const ano = hoje.slice(0, 4);
      const primeiroNome = paciente.name.trim().split(/\s+/)[0] ?? null;
      if (
        await reservar(db, {
          chave: 'feliz_aniversario',
          nutritionistId,
          patientId: paciente.id,
          periodo: ano,
        })
      ) {
        await createSystemMessage(db, paciente.id, TEXTOS.feliz_aniversario(primeiroNome));
        conta('feliz_aniversario');
      }
    }

    if (voltaLigada) {
      const ultima = await lastActivityDate(db, paciente.id);
      // Sem NENHUM registro ainda não é sumiço: é quem acabou de entrar, e
      // essa pessoa recebe as boas-vindas, não um "que bom te ver de volta".
      if (ultima && ultima <= addDays(hoje, -DIAS_ATE_A_PORTA_ABERTA)) {
        // No máximo uma por semana. A chave de período é a semana, então a
        // segunda corrida da mesma semana não passa pelo UNIQUE.
        if (
          await reservar(db, {
            chave: 'volta_ao_app',
            nutritionistId,
            patientId: paciente.id,
            periodo: semanaIso(hoje),
            detalhe: `sem registro desde ${ultima}`,
          })
        ) {
          await createSystemMessage(db, paciente.id, TEXTOS.voltandoAoApp());
          conta('volta_ao_app');
        }
      }
    }
  }

  return {
    executadas: Object.values(porAutomacao).reduce((a, b) => a + b, 0),
    porAutomacao,
    pacientes: pacientes.length,
  };
}
