import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { lerConclusaoDoPaciente } from '../data/plano-importado.js';
import { textoSemNumeros } from '../plano-importado/conclusao.js';
import { esconderNumerosSeNecessario } from '../lib/numeros-de-dieta.js';
import { variantesParaOApp } from './presenters.js';
import { analyzeMealPhoto } from '../analysis/index.js';
import { analisarTexto } from '../analysis/texto.js';
import { hasQuotaLeft, recordFeedback, registerAnalysis } from '../data/analysis.js';
import { adherenceForRange, currentStreak, weekSummary } from '../data/adherence.js';
import { findFoodById, nutrientsFor } from '../data/foods.js';
import {
  commentsForMeals,
  createMealComment,
  createMealLog,
  dayTotals,
  findMealLog,
  lastWeight,
  listMeasurements,
  listMealLogs,
  listWeights,
  updateMealLog,
  upsertMeasurement,
  upsertWeight,
} from '../data/logs.js';
import { countUnread, createMessage, listMessages, markMessagesRead } from '../data/messages.js';
import {
  contarMarcacoes,
  marcarItem,
  montarListaDeCompras,
  MAX_MARCACOES_POR_SEMANA,
} from '../data/lista-de-compras.js';
import { segundaDaSemana } from '../data/resumo-da-carteira.js';
import {
  acharRecibo,
  desfazerRemocao,
  listarRecibos,
  reciboPublico,
  removerPeso,
  removerRefeicao,
  JANELA_DE_DESFAZER_HORAS,
} from '../data/remocoes.js';
import { deleteIntakeAnswers, listIntakeAnswers, saveIntakeAnswers } from '../data/intake.js';
import { getSettings } from '../data/patients.js';
import { marcosDoPaciente, marcarMarcoVisto } from '../data/marcos.js';
import {
  listDietMeals,
  listDietMealsOn,
  listMealChecks,
  listRoutineChecks,
  listRoutineTasks,
  mealsOnDate,
  setMealCheck,
  upsertRoutineCheck,
} from '../data/plan.js';
import type { MealItem, WeightLogRow } from '../data/types.js';
import { proximoPassoDoPaciente } from '../intake/proximo-passo.js';
import { config } from '../config.js';
import { addDays, isIsoDate, todayUtc, weekdayOf } from '../lib/dates.js';
import { badRequest, forbidden, notFound, tooManyRequests } from '../lib/errors.js';
import { serieComTendencia } from '../lib/tendencia-de-peso.js';
import {
  isAcceptedMediaType,
  isValidPhotoName,
  readPhotoAsBase64,
  savePhoto,
} from '../lib/photos.js';
import { fotoJaEmRefeicao, pacientePodeUsarFoto, registrarUploadDeFoto } from '../security/fotos.js';
import { currentPatient, requirePatient } from './guards.js';
import {
  commentPublic,
  dayAdherencePublic,
  mealPublic,
  patientForSelf,
  settingsPublic,
} from './presenters.js';

const isoDate = z
  .string()
  .refine(isIsoDate, 'Informe a data no formato AAAA-MM-DD.');

/**
 * Nome de foto vindo do cliente.
 *
 * Era `z.string().max(80)` — texto livre. O fiscal gravou
 * `{"photoFile":"../../etc/passwd"}` e o valor cru saiu no `GET /feed` da
 * nutricionista. O regex que valida isso já existia duas funções adiante, em
 * `lib/photos.ts`; agora ele é aplicado na ENTRADA, que é onde ele custa
 * menos e protege mais. Validar o formato não basta sozinho: cada rota
 * confere também de quem é o arquivo (`pacientePodeUsarFoto`).
 */
const nomeDeFoto = z
  .string()
  .max(80)
  .refine(isValidPhotoName, 'Foto inválida.');

const itemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  grams: z.coerce.number().positive().max(5000),
  kcal: z.coerce.number().min(0).max(10_000),
  protein_g: z.coerce.number().min(0).max(1000),
  carb_g: z.coerce.number().min(0).max(1000),
  fat_g: z.coerce.number().min(0).max(1000),
  fiber_g: z.coerce.number().min(0).max(1000).nullable().optional(),
  source: z.enum(['taco', 'tbca', 'ia', 'manual']),
  food_id: z.coerce.number().int().positive().nullable().optional(),
  confidence: z.enum(['high', 'medium', 'low']).nullable().optional(),
});

/**
 * Rotas do PACIENTE.
 *
 * Três regras valem em todas elas:
 *
 *  1. O paciente só alcança os próprios dados. Isso não é verificado rota por
 *     rota: `currentPatient` resolve a ficha pelo id do token, e nenhuma
 *     destas rotas aceita um id de paciente vindo do cliente.
 *  2. As chaves por paciente são aplicadas AQUI, no servidor. Com
 *     `show_calories` desligada, nenhum número de caloria sai na resposta;
 *     com `diary_enabled` desligado, as rotas do diário recusam.
 *  3. A data é SEMPRE informada pelo app, porque o dia é o do aparelho do
 *     paciente. O servidor só usa `todayUtc()` como último recurso.
 */
export async function patientRoutes(app: FastifyInstance): Promise<void> {
  const me = async (request: Parameters<typeof currentPatient>[0]) =>
    currentPatient(request, app.db);

  /** Recusa quando a chave correspondente está desligada. */
  const requireFeature = async (
    patientId: number,
    feature: 'diary_enabled' | 'messages_enabled' | 'measurements_enabled',
    message: string,
  ): Promise<void> => {
    const settings = await getSettings(app.db, patientId);
    if (settings[feature] !== 1) throw forbidden(message);
  };

  app.get('/me', { preHandler: requirePatient }, async (request) => {
    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    return {
      patient: patientForSelf(patient, settings),
      nextStep: await proximoPassoDoPaciente(app.db, patient.id, app.triagem),
    };
  });

  // -------------------------------------------------------------------------
  // Triagem do primeiro acesso (spec 10)
  //
  // Com a lista de perguntas VAZIA, TODAS as rotas abaixo respondem 404 e
  // `nextStep` nunca vale `'intake'`. A função fica desligada de ponta a ponta,
  // como manda a decisao §23 — e não existe tela em branco com botão "pular",
  // que é pior do que não ter a função.

  /** Recusa tudo quando o nutricionista ainda não escreveu as perguntas. */
  const exigirTriagemAtiva = (): void => {
    if (!app.triagem.ativa) throw notFound('Recurso não encontrado.');
  };

  app.get('/me/intake', { preHandler: requirePatient }, async (request) => {
    exigirTriagemAtiva();
    const patient = await me(request);
    const respostas = await listIntakeAnswers(app.db, patient.id);
    return {
      intro: app.triagem.intro,
      questions: app.triagem.perguntas.map((pergunta) => ({
        code: pergunta.code,
        texto: pergunta.texto,
        opcoes: pergunta.opcoes,
      })),
      answers: respostas.map((resposta) => ({
        questionCode: resposta.question_code,
        answerCode: resposta.answer_code,
      })),
      // NÃO devolve escore, faixa, cor nem rótulo: o paciente nunca lê nada
      // sobre si mesmo aqui (critério de aceite 2 da spec 10).
    };
  });

  app.post('/me/intake', { preHandler: requirePatient }, async (request) => {
    exigirTriagemAtiva();
    const body = z
      .object({
        answers: z
          .array(
            z.object({
              questionCode: z.string().trim().min(1).max(60),
              answerCode: z.string().trim().min(1).max(60),
            }),
          )
          .max(20),
      })
      .parse(request.body);

    // Pergunta inventada ou resposta fora das opções do profissional não
    // entra: o conteúdo desta tabela é o que ele vai ler como se fosse a
    // palavra do paciente.
    for (const resposta of body.answers) {
      if (!app.triagem.respostaValida(resposta.questionCode, resposta.answerCode)) {
        throw badRequest('Resposta não reconhecida.');
      }
    }

    const patient = await me(request);
    await saveIntakeAnswers(app.db, patient.id, body.answers);
    return { ok: true, saved: body.answers.length };
  });

  /**
   * O paciente apaga as próprias respostas (direito do titular).
   *
   * Apagar NÃO reverte as chaves que o nutricionista já configurou: a conduta
   * dele não é consequência automática de um dado que o titular retirou.
   */
  app.delete('/me/intake', { preHandler: requirePatient }, async (request, reply) => {
    exigirTriagemAtiva();
    const patient = await me(request);
    await deleteIntakeAnswers(app.db, patient.id);
    return reply.code(204).send();
  });

  /**
   * A tela "Hoje": o plano do dia, o que já foi cumprido, a rotina e o
   * resumo. É a tela mais aberta do app, então é uma rota só.
   */
  app.get('/me/today', { preHandler: requirePatient }, async (request) => {
    const query = z.object({ date: isoDate.default(todayUtc()) }).parse(request.query);
    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);

    const [plan, checks, meals, tasks, routineChecks, totals, weight, streak, week] =
      await Promise.all([
        // O plano COMO ELE ERA no dia pedido: ver "Dia anterior" não pode
        // mostrar uma refeição que naquele dia ainda não existia (N2).
        listDietMealsOn(app.db, patient.id, query.date),
        listMealChecks(app.db, patient.id, query.date),
        listMealLogs(app.db, patient.id, query.date, query.date),
        listRoutineTasks(app.db, patient.id),
        listRoutineChecks(app.db, patient.id, query.date),
        dayTotals(app.db, patient.id, query.date),
        lastWeight(app.db, patient.id),
        currentStreak(app.db, patient.id, query.date),
        weekSummary(app.db, patient.id, query.date, patient.kcal_goal),
      ]);

    const checkedSet = new Set(checks);
    const loggedPlanMeals = new Set(
      meals.map((meal) => meal.diet_meal_id).filter((id): id is number => id !== null),
    );
    const comments = await commentsForMeals(app.db, meals.map((meal) => meal.id));

    const response: Record<string, unknown> = {
      date: query.date,
      settings: settingsPublic(settings),
      plan: mealsOnDate(plan, query.date, weekdayOf(query.date)).map((meal) => ({
        id: meal.id,
        /**
         * O NOME da refeição passa pelo filtro também.
         *
         * Ele é texto do plano como qualquer outro, e "ALMOÇO 820 KCAL" é
         * como metade dos PDFs nomeia a refeição — o número vazava pelo
         * título, com a descrição já filtrada logo abaixo.
         */
        name: esconderNumerosSeNecessario(meal.name, settings.show_calories === 1) ?? meal.name,
        time: meal.time,
        /**
         * O TEXTO também respeita a chave, não só o campo `kcal`.
         *
         * "TOTAL DO DIA: 2450 kcal, 165 g de proteína" escrito na descrição
         * da refeição entregava, na TELA INICIAL, o número que a
         * nutricionista desligou para aquela pessoa. O filtro troca o número
         * por `—` e deixa a frase de pé; porção de comida em gramas fica.
         */
        description: esconderNumerosSeNecessario(
          meal.description,
          settings.show_calories === 1,
        ),
        substitutions: esconderNumerosSeNecessario(
          meal.substitutions,
          settings.show_calories === 1,
        ),
        // A kcal planejada respeita a chave, e o campo é OMITIDO em vez de
        // vir nulo: um campo presente é um lugar onde a tela desenha espaço
        // para caloria, e para quem o profissional decidiu poupar de números
        // esse espaço não deve existir.
        ...(settings.show_calories === 1 ? { kcal: meal.kcal } : {}),
        done: checkedSet.has(meal.id) || loggedPlanMeals.has(meal.id),
      })),
      meals: meals.map((meal) =>
        mealPublic(meal, {
          showNutrients: settings.show_calories === 1,
          comments: comments.get(meal.id),
          resumido: true,
        }),
      ),
      routine: tasks.map((task) => {
        const check = routineChecks.find((row) => row.task_id === task.id);
        return {
          id: task.id,
          kind: task.kind,
          label: esconderNumerosSeNecessario(task.label, settings.show_calories === 1) ?? task.label,
          target: task.target,
          unit: task.unit,
          done: check?.done === 1,
          value: check?.value ?? null,
        };
      }),
      streak,
      adherence: { state: week.state, rate: week.rate },
    };

    /**
     * Marcos (spec 04). Só o marco NOVO vai para a tela Hoje, e uma vez só:
     * é um reconhecimento, não um painel de troféus. Com a chave desligada,
     * o campo nem existe — nenhuma tela do paciente fala de marco.
     */
    if (settings.milestones_enabled === 1) {
      const marcos = await marcosDoPaciente(
        app.db,
        patient.id,
        settings.show_weight === 1,
        query.date,
      );
      response.milestones = { novo: marcos.novo };
    }

    if (settings.show_calories === 1) {
      response.totals = totals;
      response.goals = {
        kcal: patient.kcal_goal,
        proteinG: patient.protein_goal_g,
        carbG: patient.carb_goal_g,
        fatG: patient.fat_goal_g,
      };
    }
    if (settings.show_weight === 1) {
      response.lastWeight = weight
        ? { weightKg: weight.weight_kg, date: weight.date }
        : null;
      response.targetWeightKg = patient.target_weight_kg;
    }
    return response;
  });

  /** O plano completo, para a aba "Meu plano". */
  app.get('/me/plan', { preHandler: requirePatient }, async (request) => {
    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    const [plan, tasks] = await Promise.all([
      listDietMeals(app.db, patient.id),
      listRoutineTasks(app.db, patient.id),
    ]);
    return {
      meals: plan.map((meal) => ({
        id: meal.id,
        // O mesmo filtro do nome em "Hoje": o número escrito no título da
        // refeição é número de caloria igual.
        name: esconderNumerosSeNecessario(meal.name, settings.show_calories === 1) ?? meal.name,
        time: meal.time,
        // O mesmo filtro da tela "Hoje": o número de caloria escrito no meio
        // do texto é número de caloria igual.
        description: esconderNumerosSeNecessario(
          meal.description,
          settings.show_calories === 1,
        ),
        substitutions: esconderNumerosSeNecessario(
          meal.substitutions,
          settings.show_calories === 1,
        ),
        weekday: meal.weekday,
        ...(settings.show_calories === 1 ? { kcal: meal.kcal } : {}),
      })),
      /**
       * A rotina, campo a campo — e não a linha do banco inteira, que é como
       * saía daqui (com `patient_id`, `position` e `archived_at` junto). O
       * rótulo é texto escrito pelo profissional e passa pelo mesmo filtro.
       */
      routine: tasks.map((task) => ({
        id: task.id,
        kind: task.kind,
        label: esconderNumerosSeNecessario(task.label, settings.show_calories === 1) ?? task.label,
        target: task.target,
        unit: task.unit,
      })),
      /**
       * As VARIANTES do plano — os dias inteiros alternativos que vieram da
       * importação ("DIA A DIA OPÇÃO 1", "2 REFS (JEJUM)"…).
       *
       * Lista vazia é o estado de quem tem plano montado à mão, que é todo
       * paciente que já existia: para ele nada muda, e `meals` continua
       * sendo o plano inteiro. Com variantes, `meals` traz as refeições sem
       * variante (se houver) e cada variante traz as suas.
       */
      variantes: await variantesParaOApp(app.db, patient.id, settings.show_calories === 1),
    };
  });

  /**
   * A "Conclusão": a explicação do plano, SEPARADA das refeições.
   *
   * O dono pediu assim, e a razão se sustenta sozinha: o plano se consulta
   * todo dia com fome e pressa; a explicação se lê uma vez e se relê quando
   * bate a dúvida de por que a dieta é assim. Misturar as duas atrapalha as
   * duas leituras. Na tela, fica atrás de um botão.
   *
   * `null` quando não há — e aí o botão não aparece, em vez de abrir vazio.
   */
  app.get('/me/plan/conclusao', { preHandler: requirePatient }, async (request) => {
    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    const conclusao = await lerConclusaoDoPaciente(app.db, patient.id);
    if (!conclusao) return { conclusao: null };
    /**
     * A chave `show_calories` vale aqui também. Com ela desligada, NENHUM
     * valor de caloria ou macro sai desta API para aquele paciente — a
     * conclusão importada não é uma porta dos fundos para o número que a
     * nutricionista decidiu não mostrar.
     */
    const mostraNumeros = settings.show_calories === 1;
    /**
     * E o TEXTO também passa pelo filtro, não só os campos.
     *
     * Os macros estão escritos no corpo do documento ("Valor energético:
     * 2450 kcal"). Esconder o campo e devolver o texto inteiro entregaria
     * pela porta dos fundos o número que a nutricionista decidiu não
     * mostrar — e essa decisão costuma ter nome clínico.
     */
    const corpo = mostraNumeros
      ? { texto: conclusao.body, escondeuTrechos: false }
      : textoSemNumeros(conclusao.body);
    return {
      conclusao: {
        aguaMl: conclusao.water_ml,
        texto: corpo.texto,
        escondeuTrechos: corpo.escondeuTrechos,
        atualizadaEm: conclusao.updated_at,
        ...(mostraNumeros
          ? {
              kcal: conclusao.kcal,
              proteinaG: conclusao.protein_g,
              carboidratoG: conclusao.carb_g,
              lipidioG: conclusao.fat_g,
              fibraG: conclusao.fiber_g,
            }
          : {}),
      },
    };
  });

  /** "Fiz ✓" — o caminho mais curto do app. */
  app.post('/me/meal-check', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({
        dietMealId: z.coerce.number().int().positive(),
        date: isoDate.default(todayUtc()),
        done: z.boolean().default(true),
      })
      .parse(request.body);

    const patient = await me(request);
    // Do plano daquele DIA: marcar um dia passado continua valendo para a
    // refeição que estava no plano naquele dia, e uma refeição que já saiu
    // não pode mais ser marcada hoje.
    const plan = await listDietMealsOn(app.db, patient.id, body.date);
    // A refeição tem de ser do plano DESTE paciente.
    if (!plan.some((meal) => meal.id === body.dietMealId)) {
      throw notFound('Refeição do plano não encontrada.');
    }

    await setMealCheck(app.db, {
      patientId: patient.id,
      dietMealId: body.dietMealId,
      date: body.date,
      done: body.done,
    });
    return { ok: true, done: body.done };
  });

  app.post('/me/routine-check', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({
        taskId: z.coerce.number().int().positive(),
        date: isoDate.default(todayUtc()),
        done: z.boolean().default(true),
        value: z.coerce.number().min(0).max(100_000).nullable().optional(),
      })
      .parse(request.body);

    const patient = await me(request);
    const tasks = await listRoutineTasks(app.db, patient.id);
    if (!tasks.some((task) => task.id === body.taskId)) {
      throw notFound('Tarefa da rotina não encontrada.');
    }

    await upsertRoutineCheck(app.db, {
      patientId: patient.id,
      taskId: body.taskId,
      date: body.date,
      done: body.done,
      value: body.value ?? null,
    });
    return { ok: true };
  });

  // -------------------------------------------------------------------------
  // Diário

  /**
   * O título com que a refeição entra no diário.
   *
   * O que a pessoa digitou ganha sempre. Sem título digitado, vale o nome da
   * refeição do plano que ela escolheu ("Jantar") — antes gravava-se o
   * genérico que o app mandava, e era assim que o registro aparecia para ela
   * e para o nutricionista (achado N6).
   */
  async function tituloDaRefeicao(
    titulo: string | undefined,
    dietMealId: number | null,
    patientId: number,
    date: string,
  ): Promise<string> {
    if (titulo && titulo.length > 0) return titulo;
    if (dietMealId !== null) {
      const plano = await listDietMealsOn(app.db, patientId, date);
      const escolhida = plano.find((meal) => meal.id === dietMealId);
      if (escolhida) return escolhida.name;
    }
    return 'Refeição';
  }

  /** Registro manual, com ou sem itens da base. */
  app.post('/me/meals', { preHandler: requirePatient }, async (request, reply) => {
    const body = z
      .object({
        date: isoDate.default(todayUtc()),
        time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
        dietMealId: z.coerce.number().int().positive().nullable().optional(),
        mealSlot: z.string().trim().max(40).nullable().optional(),
        title: z.string().trim().min(1, 'Dê um nome à refeição.').max(120),
        description: z.string().trim().max(2000).nullable().optional(),
        items: z.array(itemSchema).max(30).default([]),
        /** Alternativa: itens por id da base, que o servidor converte. */
        fromBase: z
          .array(z.object({ foodId: z.coerce.number().int().positive(), grams: z.coerce.number().positive().max(5000) }))
          .max(30)
          .optional(),
        photoFile: nomeDeFoto.nullable().optional(),
        origin: z.enum(['manual', 'photo_ai', 'text_ai']).default('manual'),
        hungerBefore: z.coerce.number().int().min(1).max(5).nullable().optional(),
        hungerAfter: z.coerce.number().int().min(1).max(5).nullable().optional(),
        mood: z.string().trim().max(40).nullable().optional(),
        place: z.string().trim().max(80).nullable().optional(),
      })
      .parse(request.body);

    const patient = await me(request);
    await requireFeature(patient.id, 'diary_enabled', 'O diário está desativado na sua conta.');
    // A foto tem de ser SUA. Sem isto, gravar uma refeição com o arquivo de
    // outro paciente transferia a dona do arquivo (achado B2).
    if (body.photoFile && !(await pacientePodeUsarFoto(app.db, body.photoFile, patient.id))) {
      throw badRequest('Esta foto não é sua.');
    }
    // Uma foto por refeição (o `UNIQUE` de `meal_logs.photo_file`). Sem esta
    // pergunta, tocar "salvar" duas vezes estourava a restrição no banco e
    // virava 500 — com o nome do arquivo escrito no log do servidor.
    if (body.photoFile && (await fotoJaEmRefeicao(app.db, body.photoFile))) {
      throw badRequest('Esta foto já está em outra refeição.');
    }
    const settings = await getSettings(app.db, patient.id);

    const items: MealItem[] = [...body.items];
    for (const entry of body.fromBase ?? []) {
      const food = await findFoodById(app.db, entry.foodId);
      if (!food) throw badRequest('Um dos alimentos escolhidos não está na base.');
      items.push({ name: food.name, source: food.source, ...nutrientsFor(food, entry.grams) });
    }

    // Fome e humor só são aceitos quando a chave está ligada: é a pergunta
    // mais invasiva do app, e quem decide é o profissional.
    const hungerAllowed = settings.hunger_mood_enabled === 1;

    const meal = await createMealLog(app.db, {
      patientId: patient.id,
      date: body.date,
      time: body.time ?? null,
      dietMealId: body.dietMealId ?? null,
      mealSlot: body.mealSlot ?? null,
      title: body.title,
      description: body.description ?? null,
      items,
      photoFile: body.photoFile ?? null,
      origin: body.origin,
      hungerBefore: hungerAllowed ? body.hungerBefore ?? null : null,
      hungerAfter: hungerAllowed ? body.hungerAfter ?? null : null,
      mood: hungerAllowed ? body.mood ?? null : null,
      place: body.place ?? null,
    });

    return reply
      .code(201)
      .send({ meal: mealPublic(meal, { showNutrients: settings.show_calories === 1 }) });
  });

  app.patch('/me/meals/:id', { preHandler: requirePatient }, async (request) => {
    const params = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const body = z
      .object({
        title: z.string().trim().min(1).max(120).optional(),
        description: z.string().trim().max(2000).nullable().optional(),
        items: z.array(itemSchema).max(30).optional(),
        time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
        dietMealId: z.coerce.number().int().positive().nullable().optional(),
      })
      .parse(request.body);

    const patient = await me(request);
    const existing = await findMealLog(app.db, params.id);
    if (!existing || existing.patient_id !== patient.id) {
      throw notFound('Refeição não encontrada.');
    }

    const updated = await updateMealLog(app.db, params.id, body);
    const settings = await getSettings(app.db, patient.id);
    return { meal: mealPublic(updated!, { showNutrients: settings.show_calories === 1 }) };
  });

  /**
   * Remove uma refeição do diário — com prazo para desfazer e um recibo.
   *
   * Até a migração 11 isto era um `DELETE` imediato: o registro sumia sem
   * rastro e não havia volta. Agora a linha some de TODA leitura no mesmo
   * instante (diário, aderência, feed do profissional, marcos, resumo da
   * carteira, relatório) e, por `JANELA_DE_DESFAZER_HORAS`, quem removeu pode
   * voltar atrás. Depois disso o expurgo apaga a linha e a foto de verdade.
   *
   * A foto NÃO é apagada aqui: desfazer precisa dela. Ver
   * `src/data/remocoes.ts` para a regra inteira — é ela, e não este código,
   * que é a parte difícil.
   */
  app.delete('/me/meals/:id', { preHandler: requirePatient }, async (request) => {
    const params = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const patient = await me(request);
    const existing = await findMealLog(app.db, params.id);
    if (!existing || existing.patient_id !== patient.id) {
      throw notFound('Refeição não encontrada.');
    }
    const recibo = await removerRefeicao(app.db, {
      refeicao: existing,
      actorUserId: patient.user_id,
      actorRole: 'patient',
    });
    return { ok: true, recibo };
  });

  /**
   * Remove a pesagem de um dia, pelas mesmas regras.
   *
   * A chave é a DATA, não o id: é assim que o peso existe para o paciente
   * ("meu peso de terça"), e é assim que ele é gravado (`UNIQUE` por dia).
   */
  app.delete('/me/weights/:date', { preHandler: requirePatient }, async (request) => {
    const params = z.object({ date: isoDate }).parse(request.params);
    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    // Mesma porta do registro de peso: quem não vê peso também não o remove.
    if (settings.show_weight !== 1) {
      throw forbidden('O registro de peso está desativado na sua conta.');
    }

    const pesagem = await app.db.get<WeightLogRow>(
      `SELECT * FROM weight_logs
        WHERE patient_id = @patientId AND date = @date AND deleted_at IS NULL`,
      { patientId: patient.id, date: params.date },
    );
    if (!pesagem) throw notFound('Não há pesagem registrada nesse dia.');

    const recibo = await removerPeso(app.db, {
      pesagem,
      actorUserId: patient.user_id,
      actorRole: 'patient',
    });
    return { ok: true, recibo };
  });

  /**
   * Os recibos: o que foi removido, quando, e o que ainda dá para desfazer.
   *
   * Inclui os já fechados de propósito — o recibo existe para dizer o que foi
   * desfeito e quando, e essa resposta não pode sumir no instante em que a
   * pessoa toca "desfazer".
   */
  app.get('/me/removals', { preHandler: requirePatient }, async (request) => {
    const patient = await me(request);
    const agora = new Date();
    return {
      janelaDeDesfazerHoras: JANELA_DE_DESFAZER_HORAS,
      recibos: (await listarRecibos(app.db, patient.id)).map((linha) =>
        reciboPublico(linha, agora),
      ),
    };
  });

  /**
   * Desfaz uma remoção dentro do prazo.
   *
   * Três portas: o recibo é DESTE paciente, foi ESTA pessoa que removeu, e o
   * prazo não passou. A primeira responde 404 (quem não é dono não descobre
   * que o recibo existe); a segunda também, pelo mesmo motivo; a terceira
   * responde com a explicação, porque aí a pessoa precisa entender.
   */
  app.post('/me/removals/:id/undo', { preHandler: requirePatient }, async (request) => {
    const params = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const patient = await me(request);
    const linha = await acharRecibo(app.db, params.id);
    if (!linha || linha.patient_id !== patient.id) throw notFound('Recibo não encontrado.');
    if (linha.actor_user_id !== patient.user_id) throw notFound('Recibo não encontrado.');

    const resultado = await desfazerRemocao(app.db, linha);
    if (resultado.ok) return { ok: true, recibo: resultado.recibo };

    if (resultado.motivo === 'ja_desfeito') {
      // Não é erro: o estado final é o que a pessoa queria.
      return { ok: true, recibo: reciboPublico(linha) };
    }
    if (resultado.motivo === 'substituido') {
      throw badRequest('Você registrou outro valor nesse dia depois de remover este.');
    }
    throw badRequest(
      `O prazo para desfazer já passou (${JANELA_DE_DESFAZER_HORAS} horas). ` +
        'Você pode registrar de novo quando quiser.',
    );
  });

  /** Diário por período. */
  app.get('/me/diary', { preHandler: requirePatient }, async (request) => {
    const query = z
      .object({ from: isoDate.optional(), to: isoDate.default(todayUtc()), days: z.coerce.number().int().min(1).max(120).default(14) })
      .parse(request.query);

    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    const from = query.from ?? addDays(query.to, -(query.days - 1));

    const meals = await listMealLogs(app.db, patient.id, from, query.to);
    const comments = await commentsForMeals(app.db, meals.map((meal) => meal.id));
    const days = await adherenceForRange(app.db, patient.id, from, query.to, patient.kcal_goal);

    return {
      from,
      to: query.to,
      meals: meals.map((meal) =>
        mealPublic(meal, {
          showNutrients: settings.show_calories === 1,
          comments: comments.get(meal.id),
          resumido: true,
        }),
      ),
      // Sem calorias, o calendário mostra o estado sem os números.
      days: days.map((day) =>
        settings.show_calories === 1
          ? day
          : { date: day.date, state: day.state, plannedMeals: day.plannedMeals, doneMeals: day.doneMeals, hasAnyRecord: day.hasAnyRecord },
      ),
    };
  });

  /** O paciente comentando a própria refeição (uma observação para o nutri). */
  app.post('/me/meals/:id/comments', { preHandler: requirePatient }, async (request, reply) => {
    const params = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const body = z
      .object({
        body: z.string().trim().min(1).max(1000).nullable().optional(),
        emoji: z.string().trim().max(8).nullable().optional(),
      })
      .refine((value) => value.body || value.emoji, 'Escreva algo ou escolha um emoji.')
      .parse(request.body);

    const patient = await me(request);
    const meal = await findMealLog(app.db, params.id);
    if (!meal || meal.patient_id !== patient.id) throw notFound('Refeição não encontrada.');

    const comment = await createMealComment(app.db, {
      mealLogId: params.id,
      authorUserId: patient.user_id,
      authorRole: 'patient',
      body: body.body ?? null,
      emoji: body.emoji ?? null,
    });
    return reply.code(201).send({ comment: commentPublic(comment) });
  });

  // -------------------------------------------------------------------------
  // Análise de foto

  /**
   * Analisa a foto e devolve a REVISÃO — nada é salvo ainda.
   *
   * O paciente confere e corrige antes de gravar, porque uma estimativa de
   * gramas errada que entra no histórico sem ninguém olhar contamina tudo o
   * que o nutricionista vai ler depois.
   */
  app.post('/me/analyze-photo', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({
        imageBase64: z.string().min(1).optional(),
        mediaType: z.string().default('image/jpeg'),
        /** Para reanalisar a foto já enviada, respondendo às perguntas. */
        photoFile: nomeDeFoto.optional(),
        answers: z.string().trim().max(500).optional(),
      })
      .refine((value) => value.imageBase64 || value.photoFile, 'Envie a foto.')
      .parse(request.body);

    const patient = await me(request);
    await requireFeature(patient.id, 'diary_enabled', 'O diário está desativado na sua conta.');

    const today = todayUtc();
    if (!(await hasQuotaLeft(app.db, patient.user_id, today))) {
      throw tooManyRequests(
        `Você já analisou ${config.analysis.dailyLimit} fotos hoje. ` +
          'Registre pelo texto ou tente amanhã.',
      );
    }

    let photoFile: string;
    let imageBase64: string;
    let mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';

    // Reanálise: o arquivo nomeado pelo cliente só vale se for dele. Sem
    // esta linha, `{"photoFile":"<arquivo de outro>"}` devolvia a descrição
    // do prato alheio (achado A2, reproduzido pelo fiscal com 200).
    if (body.photoFile && !(await pacientePodeUsarFoto(app.db, body.photoFile, patient.id))) {
      throw badRequest('Não encontramos a foto desta análise. Tire a foto novamente.');
    }

    if (body.imageBase64) {
      if (!isAcceptedMediaType(body.mediaType)) {
        throw badRequest('Formato de imagem não aceito. Envie JPEG, PNG ou WebP.');
      }
      mediaType = body.mediaType;
      // Reaproveita o arquivo quando é uma reanálise da mesma foto.
      if (body.photoFile) {
        photoFile = body.photoFile;
      } else {
        photoFile = (await savePhoto(app.photos, body.imageBase64, body.mediaType)).file;
        // A dona passa a ser conhecida AQUI, no upload — não quando (e se) a
        // refeição for salva.
        await registrarUploadDeFoto(app.db, photoFile, patient.id);
      }
      imageBase64 = body.imageBase64;
    } else {
      // Só o nome do arquivo: releia a foto guardada em vez de pedir de novo.
      const stored = await readPhotoAsBase64(app.photos, body.photoFile!);
      if (!stored) {
        throw badRequest('Não encontramos a foto desta análise. Tire a foto novamente.');
      }
      photoFile = body.photoFile!;
      imageBase64 = stored.imageBase64;
      mediaType = stored.mediaType as typeof mediaType;
    }

    const result = await analyzeMealPhoto(app.db, {
      imageBase64,
      mediaType,
      extraContext: body.answers,
    });
    await registerAnalysis(app.db, patient.user_id, today);
    const settings = await getSettings(app.db, patient.id);

    const mostraNumeros = settings.show_calories === 1;
    return {
      photoFile,
      simulated: result.simulated,
      /**
       * `notes` e `questions` são TEXTO ESCRITO PELO MODELO, e vão para a
       * tela de revisão do paciente. O pedido feito a ele não manda falar de
       * caloria, mas pedir não é garantir: um "parece ter umas 600 kcal" na
       * nota entrega, pela porta da revisão, o número que a chave esconde em
       * todo o resto do app. O filtro aqui custa nada e não depende de o
       * modelo obedecer.
       */
      questions: mostraNumeros
        ? result.questions
        : result.questions.map(
            (pergunta) => esconderNumerosSeNecessario(pergunta, false) ?? pergunta,
          ),
      notes: esconderNumerosSeNecessario(result.notes, mostraNumeros),
      unmatchedCount: result.unmatchedCount,
      // Mesmo na revisão, sem a chave de calorias não mostramos números.
      items:
        mostraNumeros
          ? result.items
          : result.items.map((item) => ({ name: item.name, grams: item.grams, source: item.source })),
    };
  });

  /**
   * Registro por TEXTO LIVRE: a pessoa escreve o que comeu.
   *
   * Nada é salvo: devolve os itens para a MESMA tela de revisão da foto, onde
   * ela confere as quantidades e grava por `POST /me/meals` (origin
   * `text_ai`).
   *
   * O que esta rota garante, e a tela precisa respeitar:
   *
   *  - Toda caloria vem da tabela TACO (nutriente por 100 g × gramas). Não há
   *    número escrito por modelo nenhum.
   *  - `quantidadeInformada: false` quer dizer "estes gramas são uma porção
   *    sugerida por nós" — a tela tem de mostrar isso e deixar corrigir.
   *  - `naoReconhecidos` são os alimentos que não estão na base. Eles NÃO
   *    viram item e não entram em conta nenhuma: chutar uma caloria para eles
   *    seria o silêncio que o PRD §2.4 proíbe. Cada um traz um `motivo`:
   *    `sem_correspondencia` (nada na base casou com esse texto) ou
   *    `sobrou_do_pedaco` (casou um alimento, mas estas palavras ficaram de
   *    fora — "sanduíche de presunto" vira presunto, e "sanduíche" aparece
   *    aqui). A tela DEVE mostrar os dois, para a pessoa escolher da base ou
   *    registrar à mão.
   *  - `incerto: true` é o item que casou POR POUCO: o escore ficou perto do
   *    limiar, sobrou texto sem casar, ou a quantidade escrita passou do teto
   *    por item. `motivoDaIncerteza` traz a frase pronta e `confidence` desce
   *    para `low`. A tela DEVE perguntar antes de somar — errar o alimento é
   *    esperado numa busca por texto; errar calado não é (achado P7).
   *  - `incertos` conta esses itens, e `escore` (0 a 1) mostra o quanto o nome
   *    casou, para não haver mágica.
   *
   * Não gasta cota de IA porque não chama IA (ver `src/analysis/texto.ts`), e
   * por isso funciona também no servidor sem chave — que é o caminho que o
   * PRD manda oferecer quando a foto não é possível.
   */
  app.post('/me/analyze-text', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({ text: z.string().trim().min(2, 'Escreva o que você comeu.').max(500) })
      .parse(request.body);

    const patient = await me(request);
    await requireFeature(patient.id, 'diary_enabled', 'O diário está desativado na sua conta.');
    const settings = await getSettings(app.db, patient.id);

    const resultado = await analisarTexto(app.db, body.text);
    return {
      ...resultado,
      // Sem a chave de calorias, o item vem só com nome e quantidade — a
      // mesma regra da análise de foto.
      items:
        settings.show_calories === 1
          ? resultado.items
          : resultado.items.map((item) => ({
              name: item.name,
              nomeNaBase: item.nomeNaBase,
              texto: item.texto,
              grams: item.grams,
              source: item.source,
              quantidadeInformada: item.quantidadeInformada,
              // A incerteza sobre o ALIMENTO não é número: ela vale mesmo com
              // as calorias desligadas, porque a pergunta continua sendo "é
              // esse alimento mesmo?".
              incerto: item.incerto,
              motivoDaIncerteza: item.motivoDaIncerteza,
            })),
    };
  });

  /**
   * Confirma a análise: grava a refeição e guarda a correção.
   *
   * O par estimado/corrigido é o que permite medir o erro da IA com dados
   * reais do consultório (npm run eval). A imagem não entra nisso.
   */
  app.post('/me/meals/from-analysis', { preHandler: requirePatient }, async (request, reply) => {
    const body = z
      .object({
        date: isoDate.default(todayUtc()),
        time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
        dietMealId: z.coerce.number().int().positive().nullable().optional(),
        // Opcional: sem título, vale o nome da refeição do plano escolhida.
        title: z.string().trim().min(1).max(120).optional(),
        description: z.string().trim().max(2000).nullable().optional(),
        photoFile: nomeDeFoto.nullable().optional(),
        estimatedItems: z.array(itemSchema).max(30),
        items: z.array(itemSchema).max(30),
      })
      .parse(request.body);

    const patient = await me(request);
    await requireFeature(patient.id, 'diary_enabled', 'O diário está desativado na sua conta.');
    if (body.photoFile && !(await pacientePodeUsarFoto(app.db, body.photoFile, patient.id))) {
      throw badRequest('Esta foto não é sua.');
    }
    if (body.photoFile && (await fotoJaEmRefeicao(app.db, body.photoFile))) {
      throw badRequest('Esta foto já está em outra refeição.');
    }

    const meal = await createMealLog(app.db, {
      patientId: patient.id,
      date: body.date,
      time: body.time ?? null,
      dietMealId: body.dietMealId ?? null,
      // Escolher "Jantar" na revisão da foto e ver "Refeição" no diário, dos
      // dois lados, era o achado N6. O nome da refeição do plano é o melhor
      // título que existe aqui, e o paciente já o escolheu.
      title: await tituloDaRefeicao(body.title, body.dietMealId ?? null, patient.id, body.date),
      description: body.description ?? null,
      items: body.items,
      photoFile: body.photoFile ?? null,
      origin: 'photo_ai',
    });

    // Só guardamos a correção quando ela existe de fato.
    if (JSON.stringify(body.estimatedItems) !== JSON.stringify(body.items)) {
      await recordFeedback(app.db, {
        patientId: patient.id,
        mealLogId: meal.id,
        estimated: body.estimatedItems,
        corrected: body.items,
        correctedByRole: 'patient',
      });
    }

    const settings = await getSettings(app.db, patient.id);
    return reply
      .code(201)
      .send({ meal: mealPublic(meal, { showNutrients: settings.show_calories === 1 }) });
  });

  // -------------------------------------------------------------------------
  // Peso, medidas e progresso

  app.post('/me/weight', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({
        date: isoDate.default(todayUtc()),
        weightKg: z.coerce.number().min(20, 'Confira o peso.').max(400, 'Confira o peso.'),
      })
      .parse(request.body);

    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    // Com a chave de peso desligada, o paciente não registra nem vê peso —
    // é o caso de quem não deve se pesar durante o acompanhamento.
    if (settings.show_weight !== 1) {
      throw forbidden('O registro de peso está desativado na sua conta.');
    }

    const row = await upsertWeight(app.db, {
      patientId: patient.id,
      date: body.date,
      weightKg: body.weightKg,
    });
    return { weight: { date: row.date, weightKg: row.weight_kg } };
  });

  app.post('/me/measurements', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({
        date: isoDate.default(todayUtc()),
        waistCm: z.coerce.number().min(20).max(300).nullable().optional(),
        hipCm: z.coerce.number().min(20).max(300).nullable().optional(),
        armCm: z.coerce.number().min(10).max(150).nullable().optional(),
        thighCm: z.coerce.number().min(10).max(200).nullable().optional(),
        chestCm: z.coerce.number().min(30).max(300).nullable().optional(),
        bodyFatPct: z.coerce.number().min(2).max(70).nullable().optional(),
        notes: z.string().trim().max(500).nullable().optional(),
      })
      .parse(request.body);

    const patient = await me(request);
    await requireFeature(
      patient.id,
      'measurements_enabled',
      'O registro de medidas está desativado na sua conta.',
    );
    const row = await upsertMeasurement(app.db, { patientId: patient.id, ...body });
    return { measurement: row };
  });

  app.get('/me/progress', { preHandler: requirePatient }, async (request) => {
    const query = z
      .object({ days: z.coerce.number().int().min(7).max(365).default(30), to: isoDate.default(todayUtc()) })
      .parse(request.query);

    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    const from = addDays(query.to, -(query.days - 1));

    const response: Record<string, unknown> = {
      from,
      to: query.to,
      /**
       * Os dias seguidos saíram da tela Hoje e viraram informação secundária
       * aqui (spec 04): continuam úteis, mas não são mais o primeiro número
       * que o paciente vê, e a tela não os pinta de alerta quando a contagem
       * é interrompida.
       */
      streak: await currentStreak(app.db, patient.id, query.to),
      adherence: (
        await adherenceForRange(app.db, patient.id, from, query.to, patient.kcal_goal)
      ).map((day) => dayAdherencePublic(day, settings.show_calories === 1)),
    };
    if (settings.show_weight === 1) {
      /**
       * A tendência é calculada sobre uma janela MAIOR que a pedida: a média
       * móvel de hoje depende do que veio antes, e cortar a série no primeiro
       * dia do gráfico faria a linha "recomeçar" a cada abertura da tela.
       * Depois do cálculo, devolvemos só o período pedido.
       */
      const inicioDoCalculo = addDays(from, -90);
      const serie = serieComTendencia(
        (await listWeights(app.db, patient.id, inicioDoCalculo, query.to)).map((row) => ({
          date: row.date,
          weightKg: row.weight_kg,
        })),
      );
      response.weights = serie.filter((ponto) => ponto.date >= from);
      response.targetWeightKg = patient.target_weight_kg;
    }
    if (settings.measurements_enabled === 1) {
      response.measurements = await listMeasurements(app.db, patient.id);
    }
    /**
     * A faixa de marcos: o que já foi conquistado e, no máximo, UM próximo.
     * Nunca uma lista de pendências — isso viraria dívida com o app.
     */
    if (settings.milestones_enabled === 1) {
      const marcos = await marcosDoPaciente(
        app.db,
        patient.id,
        settings.show_weight === 1,
        query.to,
      );
      response.milestones = {
        conquistados: marcos.conquistados,
        proximo: marcos.proximo,
      };
    }
    return response;
  });

  /**
   * "Obrigado": o paciente dispensou o cartão do marco.
   *
   * O visto é gravado no SERVIDOR de propósito — reinstalar o app não faz o
   * mesmo parabéns voltar.
   */
  app.post('/me/milestones/:code/seen', { preHandler: requirePatient }, async (request) => {
    const { code } = z
      .object({ code: z.string().trim().min(1).max(40).regex(/^[a-z0-9_]+$/) })
      .parse(request.params);
    const patient = await me(request);
    /**
     * Com a chave desligada, esta rota responde 404 como o resto da função
     * (ressalva R5 do fiscal). Antes gravava `seen_at` de um marco que não
     * existe para aquele paciente, e devolvia 200 — nada vazava, mas uma rota
     * que trabalha num recurso desligado é um buraco esperando virar defeito:
     * religar a chave encontraria marcos "já vistos" que ninguém viu.
     */
    const settings = await getSettings(app.db, patient.id);
    if (settings.milestones_enabled !== 1) throw notFound('Recurso não encontrado.');

    const marcado = await marcarMarcoVisto(app.db, patient.id, code);
    return { ok: marcado };
  });

  // -------------------------------------------------------------------------
  // Lista de compras

  /**
   * A lista da semana, montada a partir do plano e agrupada por setor do
   * mercado.
   *
   * Três coisas que ela faz de propósito e que a tela precisa respeitar:
   *
   *  - **Quantidade só quando o plano disse.** Item sem quantidade vem com
   *    `quantidades: []` e `semQuantidade: true`. Não inventamos grama: uma
   *    lista que chuta manda comprar o que o nutricionista não pediu.
   *  - **Unidades não se misturam.** "300 g" e "2 unidades" vêm lado a lado,
   *    porque somá-las exigiria uma conversão que ninguém escreveu.
   *  - **`foraDoPlano`**: o que a pessoa marcou e saiu do plano no meio da
   *    semana. Some da lista, mas aparece aqui — sumir calado faria ela achar
   *    que esqueceu de marcar, e ela já comprou.
   *
   * As substituições NÃO entram: são alternativas, e comprar as duas é o erro
   * que a substituição existe para evitar.
   */
  app.get('/me/shopping-list', { preHandler: requirePatient }, async (request) => {
    const query = z
      .object({ weekStart: isoDate.optional() })
      .parse(request.query ?? {});
    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    if (settings.shopping_list_enabled !== 1) {
      throw forbidden('A lista de compras está desativada na sua conta.');
    }
    // A semana começa na segunda, inclusive quando o app manda uma
    // quarta-feira: compra é semanal, e a marcação é por semana.
    const semana = segundaDaSemana(query.weekStart ?? todayUtc());
    /**
     * A chave `show_calories` vale aqui também, e este era o quarto
     * vazamento da mesma família: a lista é montada do TEXTO do plano, onde
     * o número de caloria vem escrito, e saía inteiro no nome do item.
     */
    return montarListaDeCompras(app.db, patient.id, semana, {
      mostraNumeros: settings.show_calories === 1,
    });
  });

  /** Marcar e desmarcar no corredor do mercado. */
  /**
   * Marcar e desmarcar item da lista.
   *
   * **Os tetos.** Esta é a única coisa que o paciente grava sem nenhuma
   * revisão de ninguém, e a rota aceitava chave de 120 caracteres e semana
   * qualquer — dava para encher `shopping_checks` de linhas, cada uma
   * pequena, sem fim. Então: a chave cabe no maior nome de item que o plano
   * produz (`itensDoTextoDoPlano` corta em 80), a semana tem de estar numa
   * janela em volta de hoje, e há um teto de marcações por semana. Nenhuma
   * lista de compras de verdade chega perto; quem chega está enchendo a
   * tabela de propósito.
   */
  app.post('/me/shopping-list/check', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({
        itemKey: z.string().trim().min(1).max(80),
        checked: z.boolean().default(true),
        weekStart: isoDate.optional(),
      })
      .parse(request.body);

    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    if (settings.shopping_list_enabled !== 1) {
      throw forbidden('A lista de compras está desativada na sua conta.');
    }

    const semana = segundaDaSemana(body.weekStart ?? todayUtc());
    /**
     * A janela de semanas. Para trás, o bastante para a pessoa olhar o
     * histórico de um semestre; para frente, a semana que vem e um pouco
     * mais, porque ninguém faz a compra de agosto em janeiro.
     */
    const hoje = segundaDaSemana(todayUtc());
    if (semana < addDays(hoje, -7 * 26) || semana > addDays(hoje, 7 * 8)) {
      throw badRequest('Essa semana está fora do período da lista de compras.');
    }

    /**
     * O teto só barra o que ACRESCENTA: desmarcar sempre funciona, senão
     * alguém que bateu no teto ficaria sem como limpar a própria lista.
     */
    if (body.checked) {
      const jaMarcados = await contarMarcacoes(app.db, patient.id, semana);
      if (jaMarcados >= MAX_MARCACOES_POR_SEMANA) {
        throw badRequest(
          `Você já marcou ${MAX_MARCACOES_POR_SEMANA} itens nesta semana, que é o limite. ` +
            'Desmarque algum para marcar outro.',
        );
      }
    }

    const chave = await marcarItem(app.db, {
      patientId: patient.id,
      weekStart: semana,
      itemKey: body.itemKey,
      checked: body.checked,
    });
    return { ok: true, weekStart: semana, itemKey: chave, checked: body.checked };
  });

  // -------------------------------------------------------------------------
  // Mensagens

  app.get('/me/messages', { preHandler: requirePatient }, async (request) => {
    const patient = await me(request);
    await requireFeature(
      patient.id,
      'messages_enabled',
      'As mensagens estão desativadas na sua conta.',
    );
    const settings = await getSettings(app.db, patient.id);
    const messages = await listMessages(app.db, patient.id);
    await markMessagesRead(app.db, patient.id, 'patient');
    return {
      messages: messages.map((message) => ({
        id: message.id,
        senderRole: message.sender_role,
        /**
         * A mensagem que CHEGA ao paciente passa pelo filtro; a que ele
         * mesmo escreveu, não.
         *
         * As automáticas nunca falam de caloria (`automations/textos.ts`),
         * mas a escrita à mão pode — "sua meta é 1800 kcal" numa conversa é
         * o mesmo número que a tela esconde, e a conversa é tela também. O
         * texto do próprio paciente fica intacto: devolver as palavras dele
         * com travessão no meio seria defeito, e ele não precisa ser
         * protegido do que ele mesmo digitou.
         */
        body:
          message.sender_role === 'patient'
            ? message.body
            : esconderNumerosSeNecessario(message.body, settings.show_calories === 1),
        automatic: message.automatic === 1,
        createdAt: message.created_at,
      })),
    };
  });

  app.post('/me/messages', { preHandler: requirePatient }, async (request, reply) => {
    const body = z
      .object({ body: z.string().trim().min(1, 'Escreva a mensagem.').max(2000) })
      .parse(request.body);

    const patient = await me(request);
    await requireFeature(
      patient.id,
      'messages_enabled',
      'As mensagens estão desativadas na sua conta.',
    );
    const message = await createMessage(app.db, {
      patientId: patient.id,
      senderRole: 'patient',
      senderUserId: patient.user_id,
      body: body.body,
    });
    return reply.code(201).send({
      message: { id: message.id, body: message.body, createdAt: message.created_at },
    });
  });

  /**
   * O contador do sininho.
   *
   * Passa pela MESMA chave das mensagens: era a única rota da conversa sem o
   * `requireFeature`, e com `messages_enabled` desligada ela continuava
   * contando não lidas — o paciente via a bolinha vermelha de uma tela que a
   * conta dele não abre mais.
   */
  app.get('/me/unread', { preHandler: requirePatient }, async (request) => {
    const patient = await me(request);
    await requireFeature(
      patient.id,
      'messages_enabled',
      'As mensagens estão desativadas na sua conta.',
    );
    return { unread: await countUnread(app.db, patient.id, 'patient') };
  });

  // -------------------------------------------------------------------------
  // Notificações

  /** Guarda o token do aparelho, para o push remoto quando ele existir. */
  app.post('/me/push-token', { preHandler: requirePatient }, async (request) => {
    const body = z
      .object({
        token: z.string().trim().min(10).max(300),
        platform: z.enum(['ios', 'android']).nullable().optional(),
      })
      .parse(request.body);

    await app.db.run(
      `INSERT INTO push_tokens (user_id, token, platform) VALUES (@userId, @token, @platform)
       ON CONFLICT (token) DO UPDATE SET user_id = excluded.user_id, platform = excluded.platform`,
      { userId: request.auth.sub, token: body.token, platform: body.platform ?? null },
    );
    return { ok: true };
  });

  /**
   * Os horários para o app agendar os lembretes LOCALMENTE.
   *
   * Lembrete local, não push: funciona sem servidor, sem custo e sem o
   * aparelho precisar de internet na hora. O servidor só diz quais são os
   * horários do plano.
   */
  app.get('/me/reminders', { preHandler: requirePatient }, async (request) => {
    const patient = await me(request);
    const settings = await getSettings(app.db, patient.id);
    const plan = await listDietMeals(app.db, patient.id);
    return {
      meals: plan
        .filter((meal) => meal.time !== null)
        .map((meal) => ({
          id: meal.id,
          /**
           * Filtrado como em toda rota que devolve texto do plano. O nome
           * daqui vira o TÍTULO DA NOTIFICAÇÃO na tela bloqueada do
           * aparelho: "ALMOÇO 820 KCAL" apareceria sem a pessoa nem abrir o
           * app, e sem nenhuma tela para esconder nada.
           */
          name: esconderNumerosSeNecessario(meal.name, settings.show_calories === 1) ?? meal.name,
          time: meal.time,
          weekday: meal.weekday,
        })),
    };
  });
}
