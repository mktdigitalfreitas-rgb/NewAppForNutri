import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { countFeedback, listFeedback } from '../data/analysis.js';
import {
  aoMudarOPlano,
  definirInterruptor,
  lerInterruptores,
  registroRecente,
  rodarAutomacoes,
} from '../automations/index.js';
import {
  adherenceForRange,
  lastActivityDate,
  lastActivityDateMany,
  summarize,
  weekSummaryMany,
} from '../data/adherence.js';
import { activityFeed } from '../data/feed.js';
import {
  commentsForMeals,
  createMealComment,
  dayTotals,
  deleteMealComment,
  findMealComment,
  findMealLog,
  lastWeight,
  lastWeightMany,
  listMealLogs,
  listMeasurements,
  listWeights,
} from '../data/logs.js';
import {
  createMessage,
  countUnreadMany,
  ensureQuickReplies,
  listMessages,
  markMessagesRead,
  replaceQuickReplies,
} from '../data/messages.js';
import {
  createPatient,
  deletePatient,
  ensureInviteCode,
  findPatientById,
  getSettings,
  listPatientsOf,
  rotateInviteCode,
  updatePatient,
  updateSettings,
} from '../data/patients.js';
import {
  listDietMeals,
  listRoutineTasks,
  replaceDietPlan,
  replaceRoutine,
} from '../data/plan.js';
import { listIntakeAnswers } from '../data/intake.js';
import { registrarRotasDePlanoImportado } from './plano-importado.js';
import { listarMarcos } from '../data/marcos.js';
import { expurgarRemocoesVencidas, tamanhoDaFilaDeFotos } from '../data/remocoes.js';
import { expurgarPdfsVencidos } from '../data/plano-importado.js';
import { drenarFilaDeFotos } from '../automations/manutencao.js';
import { lerResumo, listarResumos, segundaDaSemana } from '../data/resumo-da-carteira.js';
import { parseItems, type PatientWithUser } from '../data/types.js';
import { PREFIRO_NAO_RESPONDER } from '../intake/perguntas.js';
import { createUser, findUserByEmail, updateUserProfile } from '../data/users.js';
import { config } from '../config.js';
import { addDays, ageFromBirthDate, isIsoDate, todayUtc } from '../lib/dates.js';
import { ACTIVITY_LABELS, estimateEnergy, fatFreeMass } from '../lib/energy.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { generateTempPassword, hashPassword } from '../lib/password.js';
import { serieComTendencia } from '../lib/tendencia-de-peso.js';
import { recursoDaRota, registrarAcesso } from '../security/auditoria.js';
import { canAccessPatient, requireNutritionist } from './guards.js';
import { commentPublic, mealPublic, patientForNutritionist, settingsPublic } from './presenters.js';

/**
 * Janela do desfazer da reação (spec 07). Passado isso, o paciente já pode
 * ter visto o emoji no diário dele, e apagar seria mexer na memória de outra
 * pessoa: o caminho honesto vira escrever um segundo comentário.
 */
const JANELA_DE_DESFAZER_MS = 5 * 60 * 1000;

const isoDate = z.string().refine(isIsoDate, 'Informe a data no formato AAAA-MM-DD.');
const idParam = z.object({ id: z.coerce.number().int().positive() });

const sexSchema = z.enum(['female', 'male']);
const activitySchema = z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']);

/** Campos da ficha que o nutricionista edita. Nulo apaga; ausente não mexe. */
const fichaSchema = z.object({
  status: z.enum(['active', 'pending', 'archived']).optional(),
  birthDate: isoDate.nullable().optional(),
  heightCm: z.coerce.number().min(100).max(250).nullable().optional(),
  startWeightKg: z.coerce.number().min(20).max(400).nullable().optional(),
  targetWeightKg: z.coerce.number().min(20).max(400).nullable().optional(),
  goal: z.string().trim().max(400).nullable().optional(),
  kcalGoal: z.coerce.number().int().min(500).max(10_000).nullable().optional(),
  proteinGoalG: z.coerce.number().min(0).max(1000).nullable().optional(),
  carbGoalG: z.coerce.number().min(0).max(1000).nullable().optional(),
  fatGoalG: z.coerce.number().min(0).max(1000).nullable().optional(),
  privateNotes: z.string().trim().max(10_000).nullable().optional(),
  sex: sexSchema.nullable().optional(),
  activityLevel: activitySchema.nullable().optional(),
  energyFormula: z
    .enum(['mifflin', 'harris_benedict', 'cunningham', 'schofield'])
    .nullable()
    .optional(),
});

const settingsSchema = z.object({
  showCalories: z.boolean().optional(),
  showWeight: z.boolean().optional(),
  diaryEnabled: z.boolean().optional(),
  messagesEnabled: z.boolean().optional(),
  measurementsEnabled: z.boolean().optional(),
  hungerMoodEnabled: z.boolean().optional(),
  shoppingListEnabled: z.boolean().optional(),
  milestonesEnabled: z.boolean().optional(),
});

/**
 * Rotas do NUTRICIONISTA.
 *
 * Toda rota que fala de um paciente passa por `owned()`. Nenhuma delas
 * consulta o banco pelo id da URL antes de saber de quem é a ficha — é essa
 * ordem que impede o caso mais banal de vazamento num sistema assim: trocar
 * o número no endereço e ver o paciente de outro profissional.
 *
 * Quando a ficha não é dele, a resposta é 404 e não 403: quem não tem acesso
 * não deve nem descobrir que aquele paciente existe.
 */
export async function nutritionistRoutes(app: FastifyInstance): Promise<void> {
  const owned = async (request: FastifyRequest, id: number): Promise<PatientWithUser> => {
    const patient = await findPatientById(app.db, id);
    if (!patient || !canAccessPatient(request, patient)) {
      throw notFound('Paciente não encontrado.');
    }
    // Auditoria de acesso (achado M6, LGPD art. 37/46). Aqui, e não em cada
    // rota, porque este é o único caminho até o dado do paciente: uma rota
    // nova não consegue esquecer de auditar. Só ids e o molde da rota entram
    // no registro — nunca nome, valor clínico ou texto. Ver
    // `src/security/auditoria.ts`.
    await registrarAcesso(
      app.db,
      {
        actorUserId: request.auth.sub,
        actorRole: request.auth.role,
        patientId: patient.id,
        recurso: recursoDaRota(request.routeOptions?.url),
        acao: request.method,
      },
      (erro) => request.log.error({ erro }, 'falha ao gravar auditoria de acesso'),
    );
    return patient;
  };

  /**
   * As rotas da importação de plano por PDF.
   *
   * Registradas AQUI, dentro deste arquivo, para receberem o mesmo `owned()`
   * das outras: ele é o único caminho até o dado de um paciente e é ele que
   * grava a auditoria de acesso. Uma rota que fizesse a própria conferência
   * "quase igual" sairia do registro sem ninguém notar. Ver
   * `src/routes/plano-importado.ts`.
   */
  registrarRotasDePlanoImportado(app, { owned });

  // -------------------------------------------------------------------------
  // Lista e criação

  /**
   * A lista de pacientes, que é a tela inicial do profissional.
   *
   * Cada linha já vem com o estado da semana, o último registro e as
   * mensagens não lidas, porque é por isso que ele abre o app: ver quem
   * precisa de atenção hoje. Fazer isso em três chamadas por paciente seria
   * N+1 numa tela que abre sempre.
   */
  app.get('/patients', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({
        includeArchived: z.coerce.boolean().default(false),
        date: isoDate.default(todayUtc()),
      })
      .parse(request.query);

    const patients = await listPatientsOf(app.db, request.auth.sub, {
      includeArchived: query.includeArchived,
    });

    /**
     * Quatro buscas para a lista INTEIRA, não por paciente.
     *
     * Era aqui o N+1 do item 7 da medição de desempenho: o laço fazia 9
     * consultas por paciente (6 da aderência + 3), então 63 pacientes viravam
     * ~570 idas ao banco. Agora são 9, independentemente do tamanho da lista.
     */
    const ids = patients.map((patient) => patient.id);
    const [semanas, ultimosRegistros, naoLidas, pesos] = await Promise.all([
      weekSummaryMany(
        app.db,
        patients.map((patient) => ({ id: patient.id, kcalGoal: patient.kcal_goal })),
        query.date,
      ),
      lastActivityDateMany(app.db, ids),
      countUnreadMany(app.db, ids, 'nutritionist'),
      lastWeightMany(app.db, ids),
    ]);

    const rows = await Promise.all(
      patients.map(async (patient) => {
        const week = semanas.get(patient.id) ?? { state: 'no_data' as const, rate: null, days: [] };
        const lastSeen = ultimosRegistros.get(patient.id) ?? null;
        const unread = naoLidas.get(patient.id) ?? 0;
        const weight = pesos.get(patient.id);
        return {
          id: patient.id,
          name: patient.name,
          status: patient.status,
          goal: patient.goal,
          weekState: week.state,
          weekRate: week.rate,
          lastActivityDate: lastSeen,
          daysWithoutRecord:
            lastSeen === null
              ? null
              : Math.max(0, Math.round((Date.parse(query.date) - Date.parse(lastSeen)) / 86_400_000)),
          unreadMessages: unread,
          lastWeightKg: weight?.weight_kg ?? null,
          targetWeightKg: patient.target_weight_kg,
        };
      }),
    );

    /**
     * Os alertas são o que o profissional de fato procura na tela: quem
     * sumiu, quem pediu para entrar e quem está esperando resposta. Vêm
     * calculados aqui para que todos os aparelhos usem o mesmo critério.
     */
    const alerts = {
      pending: rows.filter((row) => row.status === 'pending').map((row) => row.id),
      missing: rows
        .filter(
          (row) =>
            row.status === 'active' &&
            (row.daysWithoutRecord === null ||
              row.daysWithoutRecord >= config.adherence.inactivityAlertDays),
        )
        .map((row) => row.id),
      unanswered: rows.filter((row) => row.unreadMessages > 0).map((row) => row.id),
    };

    return { patients: rows, alerts, date: query.date };
  });

  /**
   * Cria o paciente pelo profissional.
   *
   * A senha temporária é devolvida UMA vez, aqui, e não fica guardada em
   * lugar nenhum em texto claro — o que vai para o banco é o hash. O paciente
   * entra com ela e é obrigado a trocar no primeiro acesso.
   */
  app.post('/patients', { preHandler: requireNutritionist }, async (request, reply) => {
    const body = z
      .object({
        name: z.string().trim().min(2, 'Informe o nome do paciente.').max(120),
        email: z.string().trim().email('Informe um e-mail válido.').max(160),
        status: z.enum(['active', 'pending']).default('active'),
      })
      .merge(fichaSchema.omit({ status: true }))
      .parse(request.body);

    if (await findUserByEmail(app.db, body.email)) {
      throw conflict('Já existe uma conta com este e-mail.');
    }

    const tempPassword = generateTempPassword();
    const user = await createUser(app.db, {
      role: 'patient',
      name: body.name,
      email: body.email,
      passwordHash: await hashPassword(tempPassword),
      mustChangePassword: true,
    });

    const patient = await createPatient(app.db, {
      userId: user.id,
      nutritionistId: request.auth.sub,
      status: body.status,
      birthDate: body.birthDate ?? null,
      heightCm: body.heightCm ?? null,
      startWeightKg: body.startWeightKg ?? null,
      targetWeightKg: body.targetWeightKg ?? null,
      goal: body.goal ?? null,
      kcalGoal: body.kcalGoal ?? null,
      proteinGoalG: body.proteinGoalG ?? null,
      carbGoalG: body.carbGoalG ?? null,
      fatGoalG: body.fatGoalG ?? null,
      sex: body.sex ?? null,
      activityLevel: body.activityLevel ?? null,
      energyFormula: body.energyFormula ?? null,
    });

    const full = await owned(request, patient.id);
    return reply.code(201).send({
      patient: patientForNutritionist(full),
      settings: settingsPublic(await getSettings(app.db, patient.id)),
      // Mostre esta senha ao paciente agora: ela não aparece de novo.
      temporaryPassword: tempPassword,
    });
  });

  app.get('/patients/:id', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);
    const [settings, weight, lastSeen, feedbackCount, marcos] = await Promise.all([
      getSettings(app.db, patient.id),
      lastWeight(app.db, patient.id),
      lastActivityDate(app.db, patient.id),
      countFeedback(app.db, patient.id),
      listarMarcos(app.db, patient.id),
    ]);
    return {
      patient: patientForNutritionist(patient),
      settings: settingsPublic(settings),
      /**
       * Os marcos do paciente (spec 04), para o profissional saber o que o
       * app reconheceu. Aqui aparecem TODOS, inclusive os já vistos: é
       * histórico de comportamento, não notificação.
       */
      milestones: marcos.map((marco) => ({
        code: marco.code,
        achievedOn: marco.achieved_on,
      })),
      lastWeightKg: weight?.weight_kg ?? null,
      lastActivityDate: lastSeen,
      ageYears: patient.birth_date ? ageFromBirthDate(patient.birth_date) : null,
      analysisCorrections: feedbackCount,
      /**
       * A triagem do primeiro acesso está ligada neste servidor?
       *
       * Vem aqui para a ficha não precisar descobrir isso levando um 404 de
       * `GET /patients/:id/intake` toda vez que abre (achado C22): era uma ida
       * e volta desperdiçada por abertura, e um erro no console do aparelho.
       */
      intakeEnabled: app.triagem.ativa,
    };
  });

  app.patch('/patients/:id', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const body = fichaSchema
      .extend({
        name: z.string().trim().min(2).max(120).optional(),
        email: z.string().trim().email('Informe um e-mail válido.').max(160).optional(),
      })
      .parse(request.body);

    const patient = await owned(request, id);

    if (body.email !== undefined) {
      const existing = await findUserByEmail(app.db, body.email);
      if (existing && existing.id !== patient.user_id) {
        throw conflict('Já existe uma conta com este e-mail.');
      }
    }
    if (body.name !== undefined || body.email !== undefined) {
      await updateUserProfile(app.db, patient.user_id, { name: body.name, email: body.email });
    }
    await updatePatient(app.db, patient.id, body as Record<string, unknown>);

    return { patient: patientForNutritionist(await owned(request, id)) };
  });

  /**
   * Exclusão da conta do paciente (LGPD).
   *
   * Apaga o usuário, e as cascatas do esquema levam ficha, diário, fotos
   * referenciadas, mensagens e medidas. Não há "arquivo morto": o que o
   * paciente pediu para apagar some.
   */
  app.delete('/patients/:id', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);
    await deletePatient(app.db, patient.id);
    return { deleted: true };
  });

  // -------------------------------------------------------------------------
  // Chaves por paciente

  app.get('/patients/:id/settings', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);
    return { settings: settingsPublic(await getSettings(app.db, patient.id)) };
  });

  /**
   * Liga e desliga o que o paciente vê. É aqui que mora a decisão 5 do PRD:
   * desligar `showCalories` não esconde número na tela — nenhum número sai
   * da API para aquele paciente.
   */
  app.patch('/patients/:id/settings', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const body = settingsSchema.parse(request.body);
    const patient = await owned(request, id);
    const settings = await updateSettings(app.db, patient.id, body);
    return { settings: settingsPublic(settings) };
  });

  // -------------------------------------------------------------------------
  // Plano alimentar e rotina

  app.get('/patients/:id/plan', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);
    const [meals, tasks] = await Promise.all([
      listDietMeals(app.db, patient.id),
      listRoutineTasks(app.db, patient.id),
    ]);
    return { meals, routine: tasks };
  });

  /**
   * Substitui o plano inteiro de uma vez — é o que o editor do app faz, e
   * evita o estado intermediário em que o paciente veria meio plano antigo
   * com meio plano novo.
   */
  app.put('/patients/:id/plan', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const body = z
      .object({
        meals: z
          .array(
            z.object({
              // O id da refeição que já existe. É ele que permite RENOMEAR sem
              // perder o histórico: sem id, o casamento cai para o nome.
              id: z.coerce.number().int().positive().nullable().optional(),
              name: z.string().trim().min(1, 'Dê um nome à refeição.').max(120),
              time: z
                .string()
                // A faixa, e não só o formato: '99:99' e '25:00' passavam
                // (achado A7) e viravam o horário do lembrete do paciente.
                .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe um horário real, como 07:30.')
                .nullable()
                .optional(),
              description: z.string().trim().max(2000).nullable().optional(),
              kcal: z.coerce.number().int().min(0).max(10_000).nullable().optional(),
              substitutions: z.string().trim().max(2000).nullable().optional(),
              weekday: z.coerce.number().int().min(0).max(6).nullable().optional(),
            }),
          )
          .max(40, 'São no máximo 40 refeições no plano.'),
      })
      .parse(request.body);

    const patient = await owned(request, id);
    const meals = await replaceDietPlan(app.db, patient.id, body.meals);
    // Automação por evento: a paciente é avisada de que o plano mudou. Se o
    // interruptor estiver desligado, ou se o plano já tiver sido salvo hoje,
    // `aoMudarOPlano` devolve false e nada é enviado.
    //
    // O `catch` não é preguiça: salvar o plano é a AÇÃO PRINCIPAL desta rota,
    // e um acessório nunca pode derrubá-la. O caso concreto que me levou a
    // escrever isto: publicar a função antes de aplicar a migração 6 deixaria
    // `automation_settings` sem existir — e aí a nutricionista não
    // conseguiria mais salvar plano nenhum, por causa de uma mensagem. O erro
    // vai para o log; o plano é salvo.
    let avisou = false;
    try {
      avisou = await aoMudarOPlano(app.db, {
        nutritionistId: request.auth.sub,
        patientId: patient.id,
      });
    } catch (erro) {
      request.log.error({ err: erro }, 'automacao plano_atualizado falhou');
    }
    return { meals, pacienteAvisado: avisou };
  });

  /**
   * As automações do consultório: o que existe, se está ligado e o que já foi
   * executado. Uma automação que o dono do consultório não consegue ver nem
   * desligar é uma automação que ele vai desconfiar.
   */
  app.get('/automations', { preHandler: requireNutritionist }, async (request) => {
    const nutritionistId = request.auth.sub;
    return {
      automations: await lerInterruptores(app.db, nutritionistId),
      log: await registroRecente(app.db, nutritionistId),
    };
  });

  app.patch('/automations/:key', { preHandler: requireNutritionist }, async (request) => {
    const params = z
      .object({
        key: z.enum([
          'plano_atualizado',
          'resumo_semanal',
          'volta_ao_app',
          'resumo_da_carteira',
        ]),
      })
      .parse(request.params);
    const body = z.object({ enabled: z.boolean() }).parse(request.body);
    await definirInterruptor(app.db, request.auth.sub, params.key, body.enabled);
    return { automations: await lerInterruptores(app.db, request.auth.sub) };
  });

  /**
   * O "agendador". Não há processo vivo em função de borda, então quem bate
   * nesta rota é de fora: um cron, um ping gratuito, ou o botão "rodar agora"
   * da tela. Idempotente por construção — rodar dez vezes no mesmo dia tem o
   * mesmo efeito que rodar uma.
   */
  app.post('/automations/run', { preHandler: requireNutritionist }, async (request) => {
    const body = z
      .object({ date: z.string().refine(isIsoDate, 'Data inválida.').optional() })
      .parse(request.body ?? {});
    const resultado = await rodarAutomacoes(app.db, request.auth.sub, body.date);

    /**
     * O expurgo das remoções vencidas pega carona aqui: é o único batimento
     * regular que existe (não há processo vivo em função de borda). É ele que
     * cumpre a promessa de que remover remove — sem ele, o registro que a
     * paciente mandou apagar ficaria guardado para sempre, invisível.
     *
     * As fotos saem depois da linha, e uma falha no armazenamento não derruba
     * a corrida: o pior caso é um arquivo órfão, que a limpeza seguinte não
     * reencontra. Ficaria pior ao contrário — apagar a foto e manter a linha.
     */
    const expurgo = await expurgarRemocoesVencidas(app.db, { nutritionistId: request.auth.sub });
    /**
     * As fotos saem pela FILA, a mesma que a manutenção automática drena.
     * Antes era um laço aqui, e uma falha do armazenamento deixava o arquivo
     * órfão para sempre — sem nenhuma linha apontando para ele, ninguém
     * saberia que ele existe. Agora a entrada só sai da fila quando o
     * armazenamento confirma, e o que falhar é retentado na corrida seguinte.
     */
    const fotosApagadas = await drenarFilaDeFotos(
      app.db,
      app.photos,
      Math.max(expurgo.fotos.length, config.manutencaoMaxFotos),
      (_arquivo, erro) =>
        request.log.error({ err: erro }, 'falha ao apagar foto de refeição expurgada'),
    );

    /**
     * O PDF importado também tem prazo, e ele vence aqui.
     *
     * Sem recorte por consultório: o prazo é o mesmo para todo mundo, e o
     * arquivo é documento de terceiro. Quem bate nesta rota está varrendo o
     * que venceu; não varrer o PDF deixaria o documento de alguém parado no
     * banco até que a manutenção automática passasse.
     */
    const pdfsExpurgados = await expurgarPdfsVencidos(app.db, {
      dias: config.pdfDoPlanoDias,
      limite: config.pdfDoPlanoMaxPorCorrida,
    });

    return {
      ...resultado,
      expurgo: {
        refeicoes: expurgo.refeicoes,
        pesagens: expurgo.pesagens,
        fotosApagadas,
        fotosNaFila: await tamanhoDaFilaDeFotos(app.db),
        pdfsExpurgados,
      },
    };
  });

  /**
   * O resumo semanal da carteira (spec 08).
   *
   * Só do profissional logado — `request.auth.sub` é a única fonte do id, e
   * não há parâmetro nenhum que permita pedir a carteira de outra pessoa.
   * Nenhuma rota de paciente devolve isto.
   */
  app.get('/digests', { preHandler: requireNutritionist }, async (request) => {
    return { digests: await listarResumos(app.db, request.auth.sub) };
  });

  app.get('/digests/latest', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({ week: z.string().refine(isIsoDate, 'Semana inválida.').optional() })
      .parse(request.query ?? {});
    /**
     * Sem semana pedida, a última FECHADA — que é a de que a segunda-feira
     * fala. Se o agendador ainda não rodou, o resumo é calculado na hora:
     * melhor que uma tela vazia esperando um cron.
     */
    const semana = query.week ? segundaDaSemana(query.week) : undefined;
    return { digest: await lerResumo(app.db, request.auth.sub, semana) };
  });

  app.put('/patients/:id/routine', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const body = z
      .object({
        tasks: z
          .array(
            z.object({
              kind: z
                .enum(['water', 'exercise', 'sleep', 'supplement', 'other'])
                .default('other'),
              id: z.coerce.number().int().positive().nullable().optional(),
              label: z.string().trim().min(1, 'Dê um nome à tarefa.').max(120),
              target: z.coerce.number().min(0).max(100_000).nullable().optional(),
              unit: z.string().trim().max(20).nullable().optional(),
            }),
          )
          .max(20, 'São no máximo 20 tarefas na rotina.'),
      })
      .parse(request.body);

    const patient = await owned(request, id);
    const tasks = await replaceRoutine(app.db, patient.id, body.tasks);
    return { routine: tasks };
  });

  // -------------------------------------------------------------------------
  // Acompanhamento

  app.get('/patients/:id/adherence', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({
        days: z.coerce.number().int().min(7).max(365).default(30),
        to: isoDate.default(todayUtc()),
      })
      .parse(request.query);
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);

    const from = addDays(query.to, -(query.days - 1));
    const days = await adherenceForRange(app.db, patient.id, from, query.to, patient.kcal_goal);
    return { from, to: query.to, ...summarize(days), days };
  });

  /**
   * O diário do paciente como o profissional o lê.
   *
   * Aqui os nutrientes aparecem SEMPRE: a chave `show_calories` existe para
   * poupar o paciente de números, não para esconder dados de quem o
   * acompanha. É quem cuida que precisa ver.
   */
  app.get('/patients/:id/diary', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({
        from: isoDate.optional(),
        to: isoDate.default(todayUtc()),
        days: z.coerce.number().int().min(1).max(120).default(14),
      })
      .parse(request.query);
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);

    const from = query.from ?? addDays(query.to, -(query.days - 1));
    const meals = await listMealLogs(app.db, patient.id, from, query.to);
    const comments = await commentsForMeals(
      app.db,
      meals.map((meal) => meal.id),
    );

    return {
      from,
      to: query.to,
      meals: meals.map((meal) =>
        mealPublic(meal, {
          showNutrients: true,
          comments: comments.get(meal.id) ?? [],
          resumido: true,
        }),
      ),
    };
  });

  /** Comentário do profissional numa refeição — o "feedback em 1 toque". */
  app.post(
    '/patients/:id/meals/:mealId/comments',
    { preHandler: requireNutritionist },
    async (request, reply) => {
      const params = z
        .object({
          id: z.coerce.number().int().positive(),
          mealId: z.coerce.number().int().positive(),
        })
        .parse(request.params);
      const body = z
        .object({
          body: z.string().trim().max(2000).nullable().optional(),
          emoji: z.string().trim().max(16).nullable().optional(),
        })
        .refine(
          (value) => (value.body ?? '').length > 0 || (value.emoji ?? '').length > 0,
          'Escreva algo ou escolha um emoji.',
        )
        .parse(request.body);

      const patient = await owned(request, params.id);
      const meal = await findMealLog(app.db, params.mealId);
      // A refeição tem de ser DESTE paciente: sem esta checagem, o id da
      // refeição na URL seria um caminho para comentar na de outro.
      if (!meal || meal.patient_id !== patient.id) {
        throw notFound('Refeição não encontrada.');
      }

      const comment = await createMealComment(app.db, {
        mealLogId: meal.id,
        authorUserId: request.auth.sub,
        authorRole: 'nutritionist',
        body: body.body ?? null,
        emoji: body.emoji ?? null,
      });
      return reply.code(201).send({ comment: commentPublic(comment) });
    },
  );

  /**
   * Desfazer a reação em um toque (spec 07).
   *
   * Quatro portas, nesta ordem, e nenhuma delas é dispensável:
   *   1. `owned()` — a ficha é deste nutricionista;
   *   2. a refeição é DESTE paciente (sem isso o id na URL comentaria a de outro);
   *   3. o comentário é DESTA refeição e foi escrito por QUEM está pedindo;
   *   4. faz menos de 5 minutos.
   *
   * `notFound` em vez de `forbidden` nos casos 2 e 3 de propósito: quem não
   * tem acesso não descobre que o recurso existe.
   */
  app.delete(
    '/patients/:id/meals/:mealId/comments/:commentId',
    { preHandler: requireNutritionist },
    async (request, reply) => {
      const params = z
        .object({
          id: z.coerce.number().int().positive(),
          mealId: z.coerce.number().int().positive(),
          commentId: z.coerce.number().int().positive(),
        })
        .parse(request.params);

      const patient = await owned(request, params.id);
      const meal = await findMealLog(app.db, params.mealId);
      if (!meal || meal.patient_id !== patient.id) throw notFound('Refeição não encontrada.');

      const comment = await findMealComment(app.db, params.commentId);
      if (
        !comment ||
        comment.meal_log_id !== meal.id ||
        comment.author_user_id !== request.auth.sub
      ) {
        throw notFound('Comentário não encontrado.');
      }

      const idadeMs = Date.now() - new Date(comment.created_at).getTime();
      if (idadeMs > JANELA_DE_DESFAZER_MS) {
        throw badRequest(
          'Este comentário já foi visto pelo paciente. Em vez de apagar, escreva outro.',
        );
      }

      await deleteMealComment(app.db, comment.id);
      return reply.code(204).send();
    },
  );

  /**
   * As respostas do primeiro acesso, para o profissional responsável.
   *
   * O que ele recebe são as respostas LITERAIS e, quando for o caso, uma
   * sugestão de configuração. Nada de escore, faixa ou nível: esta função
   * existe para ele descobrir que talvez deva desligar os números ANTES de o
   * paciente passar um mês vendo caloria todo dia — não para o app
   * classificar ninguém.
   *
   * 404 enquanto o arquivo de perguntas estiver vazio.
   */
  app.get('/patients/:id/intake', { preHandler: requireNutritionist }, async (request) => {
    if (!app.triagem.ativa) throw notFound('Recurso não encontrado.');
    const params = idParam.parse(request.params);
    const patient = await owned(request, params.id);
    const respostas = await listIntakeAnswers(app.db, patient.id);

    return {
      answered: respostas.length > 0,
      answers: respostas.map((resposta) => {
        const pergunta = app.triagem.acharPergunta(resposta.question_code);
        const opcao = pergunta?.opcoes.find((o) => o.code === resposta.answer_code);
        return {
          questionCode: resposta.question_code,
          question: pergunta?.texto ?? resposta.question_code,
          answerCode: resposta.answer_code,
          // "Prefiro não responder" é do app, não da lista do profissional.
          answer:
            resposta.answer_code === PREFIRO_NAO_RESPONDER
              ? null
              : (opcao?.texto ?? resposta.answer_code),
          createdAt: resposta.created_at,
        };
      }),
      /**
       * Sugestão, nunca ação. O app jamais muda uma chave sozinho: quem
       * decide é o profissional, nos botões da própria ficha.
       */
      suggestHideNumbers: app.triagem.sugereOcultarNumeros(respostas),
    };
  });

  app.get('/patients/:id/progress', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({
        days: z.coerce.number().int().min(7).max(730).default(90),
        to: isoDate.default(todayUtc()),
      })
      .parse(request.query);
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);
    const from = addDays(query.to, -(query.days - 1));

    const [weights, measurements, adherence] = await Promise.all([
      // Janela maior que a pedida pelo mesmo motivo do lado do paciente: a
      // tendência de hoje depende das pesagens anteriores ao gráfico.
      listWeights(app.db, patient.id, addDays(from, -90), query.to),
      listMeasurements(app.db, patient.id),
      adherenceForRange(app.db, patient.id, from, query.to, patient.kcal_goal),
    ]);

    return {
      from,
      to: query.to,
      startWeightKg: patient.start_weight_kg,
      targetWeightKg: patient.target_weight_kg,
      weights: serieComTendencia(
        weights.map((row) => ({ date: row.date, weightKg: row.weight_kg })),
      ).filter((ponto) => ponto.date >= from),
      measurements,
      adherence,
    };
  });

  /**
   * O resumo de consulta: o que aconteceu desde a última vez, numa resposta
   * só, para o profissional abrir no atendimento sem navegar por cinco telas.
   */
  app.get('/patients/:id/report', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({
        days: z.coerce.number().int().min(7).max(365).default(30),
        to: isoDate.default(todayUtc()),
      })
      .parse(request.query);
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);
    const from = addDays(query.to, -(query.days - 1));

    const [days, weights, measurements, meals, totals] = await Promise.all([
      adherenceForRange(app.db, patient.id, from, query.to, patient.kcal_goal),
      listWeights(app.db, patient.id, from, query.to),
      listMeasurements(app.db, patient.id),
      listMealLogs(app.db, patient.id, from, query.to),
      dayTotals(app.db, patient.id, query.to),
    ]);

    const withKcal = days.filter((day) => day.kcal > 0);
    const averageKcal =
      withKcal.length === 0
        ? null
        : Math.round(withKcal.reduce((sum, day) => sum + day.kcal, 0) / withKcal.length);

    /**
     * Os itens mais registrados no período. Serve a uma conversa concreta
     * ("você almoçou arroz e frango 18 vezes") em vez de um percentual solto.
     */
    const counts = new Map<string, number>();
    for (const meal of meals) {
      for (const item of parseItems(meal.items_json)) {
        const key = item.name.toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    const topFoods = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, times]) => ({ name, times }));

    const first = weights[0];
    const last = weights[weights.length - 1];

    return {
      patient: patientForNutritionist(patient),
      period: { from, to: query.to, days: query.days },
      adherence: { ...summarize(days), days },
      averageKcal,
      kcalGoal: patient.kcal_goal,
      todayTotals: totals,
      mealsLogged: meals.length,
      weight:
        first && last
          ? {
              firstDate: first.date,
              firstKg: first.weight_kg,
              lastDate: last.date,
              lastKg: last.weight_kg,
              deltaKg: Math.round((last.weight_kg - first.weight_kg) * 10) / 10,
            }
          : null,
      lastMeasurement: measurements[measurements.length - 1] ?? null,
      topFoods,
    };
  });

  // -------------------------------------------------------------------------
  // Calculadora de gasto energético

  /**
   * Estimativa de gasto energético.
   *
   * Devolve TODAS as fórmulas que os dados permitem calcular, com a
   * publicação de cada uma, e diz o que falta para as outras. Não grava nada:
   * a estimativa é um apoio à decisão do profissional, e a meta só muda
   * quando ele a define na ficha.
   */
  app.post('/patients/:id/energy', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const body = z
      .object({
        weightKg: z.coerce.number().min(20).max(400).optional(),
        heightCm: z.coerce.number().min(100).max(250).optional(),
        ageYears: z.coerce.number().int().min(0).max(120).optional(),
        sex: sexSchema.optional(),
        activityLevel: activitySchema.optional(),
        bodyFatPct: z.coerce.number().min(2).max(70).optional(),
        fatFreeMassKg: z.coerce.number().min(10).max(200).optional(),
      })
      .parse(request.body ?? {});

    const patient = await owned(request, id);
    const weight = await lastWeight(app.db, patient.id);

    // O corpo da requisição tem prioridade; o que falta vem da ficha. Assim a
    // tela consegue simular ("e se ela pesasse 70 kg?") sem alterar nada.
    const weightKg = body.weightKg ?? weight?.weight_kg ?? patient.start_weight_kg ?? null;
    if (weightKg === null) {
      throw badRequest('Informe o peso, ou registre um peso para este paciente.');
    }
    const ageYears =
      body.ageYears ?? (patient.birth_date ? ageFromBirthDate(patient.birth_date) : null);
    const ffm =
      body.fatFreeMassKg ??
      (body.bodyFatPct !== undefined ? fatFreeMass(weightKg, body.bodyFatPct) : null);

    const estimate = estimateEnergy({
      weightKg,
      heightCm: body.heightCm ?? patient.height_cm,
      ageYears,
      sex: body.sex ?? patient.sex,
      activityLevel: body.activityLevel ?? patient.activity_level,
      fatFreeMassKg: ffm,
      bodyFatPct: body.bodyFatPct ?? null,
    });

    const activityLevel = body.activityLevel ?? patient.activity_level;
    return {
      ...estimate,
      usedInputs: {
        weightKg,
        heightCm: body.heightCm ?? patient.height_cm,
        ageYears,
        sex: body.sex ?? patient.sex,
        activityLevel,
        activityLabel: activityLevel ? ACTIVITY_LABELS[activityLevel] : null,
        fatFreeMassKg: ffm,
      },
      note:
        'Estimativa de apoio. A meta do paciente só muda quando você a define na ficha.',
    };
  });

  // -------------------------------------------------------------------------
  // Mensagens

  app.get('/patients/:id/messages', { preHandler: requireNutritionist }, async (request) => {
    const { id } = idParam.parse(request.params);
    const patient = await owned(request, id);
    const messages = await listMessages(app.db, patient.id);
    await markMessagesRead(app.db, patient.id, 'nutritionist');
    return {
      messages: messages.map((message) => ({
        id: message.id,
        senderRole: message.sender_role,
        body: message.body,
        automatic: message.automatic === 1,
        createdAt: message.created_at,
      })),
    };
  });

  app.post('/patients/:id/messages', { preHandler: requireNutritionist }, async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = z
      .object({ body: z.string().trim().min(1, 'Escreva a mensagem.').max(2000) })
      .parse(request.body);
    const patient = await owned(request, id);

    const message = await createMessage(app.db, {
      patientId: patient.id,
      senderRole: 'nutritionist',
      senderUserId: request.auth.sub,
      body: body.body,
    });
    return reply.code(201).send({
      message: {
        id: message.id,
        senderRole: message.sender_role,
        body: message.body,
        createdAt: message.created_at,
      },
    });
  });

  // -------------------------------------------------------------------------
  // Feed, código do profissional e respostas prontas

  /** Linha do tempo com o que acabou de acontecer em todos os pacientes. */
  app.get('/feed', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({ limit: z.coerce.number().int().min(1).max(200).default(60) })
      .parse(request.query);
    return { items: await activityFeed(app.db, request.auth.sub, query.limit) };
  });

  app.get('/invite-code', { preHandler: requireNutritionist }, async (request) => {
    const invite = await ensureInviteCode(app.db, request.auth.sub);
    return { code: invite.code, pin: invite.pin };
  });

  /**
   * Gera um código novo e desativa o antigo — para quando o código vazou. Os
   * pacientes já cadastrados não são afetados: o código só serve na entrada.
   */
  app.post('/invite-code/rotate', { preHandler: requireNutritionist }, async (request) => {
    const invite = await rotateInviteCode(app.db, request.auth.sub);
    return { code: invite.code, pin: invite.pin };
  });

  app.get('/quick-replies', { preHandler: requireNutritionist }, async (request) => {
    const replies = await ensureQuickReplies(app.db, request.auth.sub);
    return { quickReplies: replies };
  });

  app.put('/quick-replies', { preHandler: requireNutritionist }, async (request) => {
    const body = z
      .object({
        bodies: z
          .array(z.string().trim().min(1).max(300))
          .max(20, 'São no máximo 20 respostas prontas.'),
      })
      .parse(request.body);
    const replies = await replaceQuickReplies(app.db, request.auth.sub, body.bodies);
    return { quickReplies: replies };
  });

  /**
   * As correções que pacientes e profissional fizeram em cima da análise de
   * foto. É o material do `npm run eval`: onde a IA erra, e quanto.
   */
  app.get('/analysis-feedback', { preHandler: requireNutritionist }, async (request) => {
    const query = z
      .object({ limit: z.coerce.number().int().min(1).max(1000).default(200) })
      .parse(request.query);
    const rows = await listFeedback(app.db, query.limit);

    // Só o que é de paciente deste profissional: a tabela é global.
    const mine = await listPatientsOf(app.db, request.auth.sub, { includeArchived: true });
    const ids = new Set(mine.map((patient) => patient.id));

    return {
      items: rows
        .filter((row) => ids.has(row.patient_id))
        .map((row) => ({
          id: row.id,
          patientId: row.patient_id,
          mealLogId: row.meal_log_id,
          estimated: JSON.parse(row.estimated_json),
          corrected: JSON.parse(row.corrected_json),
          correctedByRole: row.corrected_by_role,
          createdAt: row.created_at,
        })),
    };
  });
}
