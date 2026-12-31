import { parseItems, type DietMealRow, type MealCommentRow, type MealLogRow, type PatientSettingsRow, type PatientWithUser, type UserRow } from '../data/types.js';
import type { Db } from '../db/index.js';
import { esconderNumerosSeNecessario } from '../lib/numeros-de-dieta.js';
import { itensDasRefeicoes, listarVariantes } from '../data/plano-importado.js';

/**
 * O que sai pela API.
 *
 * A camada de dados devolve a linha do banco inteira; é aqui que se decide o
 * que o app recebe. Dois motivos para a separação existir:
 *
 *  1. Uma coluna nova no banco não vaza para o app sem alguém decidir. Em
 *     particular `password_hash` e `private_notes` nunca passam por aqui.
 *  2. As chaves por paciente são aplicadas NO SERVIDOR. Quando
 *     `show_calories` está desligada, nenhum valor de caloria ou macro sai
 *     da API — não é a tela que esconde.
 */

export function publicUser(user: UserRow): {
  id: number;
  role: string;
  name: string;
  email: string;
  mustChangePassword: boolean;
} {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    mustChangePassword: user.must_change_password === 1,
  };
}

export function settingsPublic(settings: PatientSettingsRow): Record<string, boolean> {
  return {
    showCalories: settings.show_calories === 1,
    showWeight: settings.show_weight === 1,
    diaryEnabled: settings.diary_enabled === 1,
    messagesEnabled: settings.messages_enabled === 1,
    measurementsEnabled: settings.measurements_enabled === 1,
    hungerMoodEnabled: settings.hunger_mood_enabled === 1,
    shoppingListEnabled: settings.shopping_list_enabled === 1,
    milestonesEnabled: settings.milestones_enabled === 1,
  };
}

/**
 * A ficha como o NUTRICIONISTA a vê — com as anotações privadas, que é o
 * único lugar onde elas saem.
 */
export function patientForNutritionist(patient: PatientWithUser): Record<string, unknown> {
  return {
    id: patient.id,
    name: patient.name,
    email: patient.email,
    status: patient.status,
    birthDate: patient.birth_date,
    heightCm: patient.height_cm,
    startWeightKg: patient.start_weight_kg,
    targetWeightKg: patient.target_weight_kg,
    goal: patient.goal,
    kcalGoal: patient.kcal_goal,
    proteinGoalG: patient.protein_goal_g,
    carbGoalG: patient.carb_goal_g,
    fatGoalG: patient.fat_goal_g,
    privateNotes: patient.private_notes,
    sex: patient.sex,
    activityLevel: patient.activity_level,
    energyFormula: patient.energy_formula,
    /**
     * O nutricionista RESPONSÁVEL PELO CADASTRO: quem abriu esta ficha no
     * aplicativo. Nunca é o profissional que assina um PDF importado — esse
     * fica na importação, como autoria do documento, e não encosta no
     * cadastro.
     */
    registeredBy: patient.registered_by_name
      ? { id: patient.registered_by_user_id ?? null, name: patient.registered_by_name }
      : null,
    mustChangePassword: patient.must_change_password === 1,
    createdAt: patient.created_at,
  };
}

/**
 * A ficha como o PRÓPRIO PACIENTE a vê.
 *
 * Sem anotações privadas, nunca. E as metas de caloria e macro só saem se a
 * chave `show_calories` estiver ligada: para quem o profissional decidiu
 * poupar de números, não há número nem na resposta da API.
 */
export function patientForSelf(
  patient: PatientWithUser,
  settings: PatientSettingsRow,
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: patient.id,
    name: patient.name,
    email: patient.email,
    status: patient.status,
    birthDate: patient.birth_date,
    heightCm: patient.height_cm,
    /**
     * O OBJETIVO é texto escrito pelo profissional, e vai filtrado: "chegar
     * a 1800 kcal por dia" é um objetivo que se escreve sozinho, e ele
     * aparece no alto do perfil de quem a profissional decidiu poupar do
     * número. As metas em campo (`kcalGoal` e companhia) já ficam de fora
     * logo abaixo; faltava o texto.
     */
    goal: esconderNumerosSeNecessario(patient.goal, settings.show_calories === 1),
    /** Quem cuida de mim — o paciente também quer saber, e é o nome dele. */
    registeredBy: patient.registered_by_name ?? null,
    settings: settingsPublic(settings),
  };
  if (settings.show_weight === 1) {
    base.startWeightKg = patient.start_weight_kg;
    base.targetWeightKg = patient.target_weight_kg;
  }
  if (settings.show_calories === 1) {
    base.kcalGoal = patient.kcal_goal;
    base.proteinGoalG = patient.protein_goal_g;
    base.carbGoalG = patient.carb_goal_g;
    base.fatGoalG = patient.fat_goal_g;
  }
  return base;
}

/**
 * Um dia do calendário de aderência, como o PACIENTE o vê.
 *
 * O estado do dia pode aparecer sempre — é o que a tela colore. O que não
 * pode aparecer com `show_calories` desligada são os números: o total do dia
 * e a meta. Sem este filtro o calendário de 30 dias devolvia a meta 30 vezes
 * a quem o profissional decidiu poupar dela, e foi assim que o vazamento
 * apareceu, num campo que ninguém olhava.
 */
export function dayAdherencePublic(
  day: {
    date: string;
    state: string;
    plannedMeals: number;
    doneMeals: number;
    kcal: number;
    kcalGoal: number | null;
    hasAnyRecord: boolean;
  },
  showCalories: boolean,
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    date: day.date,
    state: day.state,
    plannedMeals: day.plannedMeals,
    doneMeals: day.doneMeals,
    hasAnyRecord: day.hasAnyRecord,
  };
  if (showCalories) {
    base.kcal = day.kcal;
    base.kcalGoal = day.kcalGoal;
  }
  return base;
}

export function commentPublic(comment: MealCommentRow): Record<string, unknown> {
  return {
    id: comment.id,
    authorRole: comment.author_role,
    body: comment.body,
    emoji: comment.emoji,
    createdAt: comment.created_at,
  };
}

/**
 * Uma refeição registrada.
 *
 * `showNutrients` falso remove caloria, macros e os números de cada item —
 * mas mantém o nome e a quantidade, porque o paciente precisa reconhecer o
 * que ele mesmo registrou.
 */
export function mealPublic(
  meal: MealLogRow,
  options: {
    showNutrients: boolean;
    comments?: MealCommentRow[];
    /**
     * Listagem (diário de 30 dias): cada item leva só o que o cartão desenha
     * — nome, quantidade, caloria e de onde veio o número. Os macros item a
     * item ficam de fora.
     *
     * Não é economia de estimação: `GET /me/diary` de 30 dias devolvia 65 KB,
     * e a maior parte eram `protein_g`, `carb_g`, `fat_g`, `fiber_g`,
     * `food_id` e `confidence` de cada item — campos que nenhuma tela lê. Em
     * 4G ruim isso é mais de meio segundo com a tela ainda vazia. Os totais da
     * refeição (`kcal`, `proteinG`, `carbG`, `fatG`) continuam vindo.
     */
    resumido?: boolean;
  },
): Record<string, unknown> {
  const items = parseItems(meal.items_json);
  const base: Record<string, unknown> = {
    id: meal.id,
    date: meal.date,
    time: meal.time,
    dietMealId: meal.diet_meal_id,
    mealSlot: meal.meal_slot,
    title: meal.title,
    description: meal.description,
    photoFile: meal.photo_file,
    origin: meal.origin,
    confidence: meal.confidence,
    hungerBefore: meal.hunger_before,
    hungerAfter: meal.hunger_after,
    mood: meal.mood,
    place: meal.place,
    createdAt: meal.created_at,
    comments: (options.comments ?? []).map(commentPublic),
  };

  if (options.showNutrients) {
    base.kcal = meal.kcal;
    base.proteinG = meal.protein_g;
    base.carbG = meal.carb_g;
    base.fatG = meal.fat_g;
    base.items = options.resumido
      ? items.map((item) => ({
          name: item.name,
          grams: item.grams,
          source: item.source,
          kcal: item.kcal,
        }))
      : items;
  } else {
    base.items = items.map((item) => ({
      name: item.name,
      grams: item.grams,
      source: item.source,
    }));
  }
  return base;
}

/**
 * O plano em VARIANTES, como o app o recebe.
 *
 * Cada variante é um dia inteiro alternativo ("DIA A DIA OPÇÃO 1", "2 REFS
 * (JEJUM)"), e dentro dela cada item traz o seu conjunto de EQUIVALENTES —
 * que é o coração do plano. Entregá-los como texto corrido perderia a
 * substituição, que é justamente o que o paciente usa na hora de comer:
 * "hoje não tem arroz, o que posso pôr no lugar?".
 *
 * `raw` é o texto como estava no PDF. Ele viaja junto para a tela poder
 * mostrar o original quando `entendido` for falso — a regra de não adivinhar
 * em silêncio vale depois da aprovação também.
 *
 * **Todo texto daqui passa pelo filtro de números quando `show_calories`
 * está desligada**, e não só os campos `kcal`. O número de caloria e de
 * macro também vem ESCRITO dentro das notas da refeição, do texto cru do
 * item e da descrição do equivalente — foi por esses três campos que ele
 * vazou para quem a nutricionista decidiu poupar. As gramas de comida ficam:
 * "60 g de cuscuz" é porção, não macro (ver `lib/numeros-de-dieta.ts`).
 */
export async function variantesParaOApp(
  db: Db,
  patientId: number,
  mostraCalorias: boolean,
): Promise<unknown[]> {
  const variantes = await listarVariantes(db, patientId);
  if (variantes.length === 0) return [];

  const refeicoes = await db.all<DietMealRow>(
    `SELECT * FROM diet_meals
      WHERE patient_id = @patientId AND variant_id IS NOT NULL AND archived_at IS NULL
      ORDER BY variant_id, "position", id`,
    { patientId },
  );
  const itens = await itensDasRefeicoes(
    db,
    refeicoes.map((refeicao) => refeicao.id),
  );

  /** Atalho: todo texto que veio do plano sai por aqui. */
  const semNumero = (texto: string | null | undefined): string | null =>
    esconderNumerosSeNecessario(texto, mostraCalorias);

  return variantes.map((variante) => ({
    id: variante.id,
    /**
     * Até o NOME da variante e o da refeição: "PLANO 1800 KCAL" e "ALMOÇO
     * 820 KCAL" são como o PDF batiza as coisas, e o número vazava pelo
     * título enquanto o corpo já saía filtrado.
     */
    nome: semNumero(variante.name) ?? variante.name,
    padrao: variante.is_default === 1,
    refeicoes: refeicoes
      .filter((refeicao) => refeicao.variant_id === variante.id)
      .map((refeicao) => ({
        id: refeicao.id,
        nome: semNumero(refeicao.name) ?? refeicao.name,
        horario: refeicao.time,
        notas: esconderNumerosSeNecessario(refeicao.description, mostraCalorias),
        ...(mostraCalorias ? { kcal: refeicao.kcal } : {}),
        itens: (itens.get(refeicao.id) ?? []).map((item) => ({
          id: item.id,
          secao: semNumero(item.section),
          semQuantidade: item.free_amount === 1,
          entendido: item.parsed === 1,
          original: semNumero(item.raw_text),
          opcoes: item.opcoes.map((opcao) => ({
            id: opcao.id,
            descricao: semNumero(opcao.description) ?? '',
            gramas: opcao.grams,
            /**
             * `medida` e `variacoes` são PEDAÇOS da descrição — foram
             * recortados dela pela transcrição. Sair sem filtro aqui
             * devolveria, campo a campo, o número que a descrição já
             * escondeu: a medida caseira de um equivalente escrito "1 pão
             * (140 kcal)" carrega o número junto.
             */
            medida: semNumero(opcao.measure),
            variacoes: (opcao.variations ? opcao.variations.split('|') : []).map(
              (variacao) => semNumero(variacao) ?? variacao,
            ),
          })),
        })),
      })),
  }));
}
