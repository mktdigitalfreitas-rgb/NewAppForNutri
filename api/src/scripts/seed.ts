/**
 * Dados de demonstração.
 *
 *   npm run seed
 *
 * Cria uma nutricionista e três pacientes com 30 dias de histórico, para o
 * app abrir com tela cheia em vez de vazia. Os três existem para mostrar
 * situações diferentes, que é o que o profissional de fato vê:
 *
 *   Mariana  segue bem, registra quase todo dia
 *   Rafael   registra pouco, tem dias em branco
 *   Beatriz  sumiu há mais de uma semana (dispara o alerta de inatividade)
 *
 * NÃO use em produção: as senhas estão escritas aqui. O script recusa rodar
 * quando NODE_ENV é production.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { criarImportacao } from '../data/plano-importado.js';
import { conferirCabecalho, lerCabecalho } from '../plano-importado/cabecalho.js';
import { lerPdf } from '../plano-importado/pdf/index.js';
import { transcreverPlano } from '../plano-importado/transcrever.js';
import { upsertFoods } from '../data/foods.js';
import { createMealComment, createMealLog, upsertMeasurement, upsertWeight } from '../data/logs.js';
import { saveIntakeAnswers } from '../data/intake.js';
import { createMessage, ensureQuickReplies } from '../data/messages.js';
import { createPatient, ensureInviteCode, updateSettings } from '../data/patients.js';
import { replaceDietPlan, replaceRoutine, setMealCheck, upsertRoutineCheck } from '../data/plan.js';
import type { MealItem } from '../data/types.js';
import { createUser, findUserByEmail } from '../data/users.js';
import { openDatabase, runMigrations, type Db } from '../db/index.js';
import { addDays, ageFromBirthDate, todayUtc } from '../lib/dates.js';
import { hashPassword } from '../lib/password.js';

const SENHA = 'demo1234';

/** Um gerador pseudoaleatório com semente, para o seed sair igual toda vez. */
function geradorDe(semente: number): () => number {
  let estado = semente;
  return () => {
    estado = (estado * 1_103_515_245 + 12_345) % 2_147_483_648;
    return estado / 2_147_483_648;
  };
}

const item = (name: string, grams: number, kcal: number, p: number, c: number, g: number): MealItem => ({
  name,
  grams,
  kcal,
  protein_g: p,
  carb_g: c,
  fat_g: g,
  fiber_g: null,
  source: 'taco',
  food_id: null,
  confidence: null,
});

/**
 * As refeições de demonstração.
 *
 * As porções foram escolhidas para que um dia COMPLETO some perto de 1700
 * kcal, que é a meta da Mariana. Isso não é capricho: a aderência julga o dia
 * pela distância até a meta, então porções simbólicas faziam a paciente que
 * registra todos os dias aparecer como quem não cumpriu nada.
 */
const CAFES = [
  [item('Pão francês', 100, 300, 8, 58.6, 3.1), item('Ovo cozido', 50, 73, 6.7, 0.3, 4.8)],
  [item('Tapioca', 100, 344, 0, 85.4, 0.2), item('Queijo minas frescal', 30, 79, 5.2, 1, 6.1)],
  [item('Aveia em flocos', 50, 197, 7, 33.3, 4.3), item('Banana prata', 100, 98, 1.3, 26, 0.1), item('Leite integral', 200, 120, 6.4, 9.4, 6.6)],
];
const ALMOCOS = [
  [item('Arroz, tipo 1, cozido', 200, 256, 5, 56.2, 0.4), item('Feijão, carioca, cozido', 150, 114, 7.2, 20.4, 0.8), item('Frango, peito, grelhado', 150, 239, 48, 0, 3.8), item('Salada de alface e tomate', 80, 10, 1, 1.9, 0.2), item('Azeite de oliva', 5, 44, 0, 0, 5)],
  [item('Arroz, tipo 1, cozido', 180, 230, 4.5, 50.6, 0.4), item('Carne bovina, patinho, grelhado', 150, 329, 53.9, 0, 11), item('Salada de alface e tomate', 80, 10, 1, 1.9, 0.2), item('Azeite de oliva', 10, 88, 0, 0, 10)],
  [item('Macarrão, cozido', 250, 255, 8.3, 49.8, 2.8), item('Carne moída cozida', 150, 318, 40.1, 0, 16.4), item('Azeite de oliva', 10, 88, 0, 0, 10)],
];
const TARDES = [
  [item('Maçã', 130, 73, 0.4, 19.8, 0), item('Castanha-de-caju torrada', 20, 114, 3.7, 5.8, 9.3)],
];
const JANTARES = [
  [item('Tilápia grelhada', 180, 166, 36, 0, 1.6), item('Batata-doce, cozida', 250, 193, 1.5, 46, 0.3), item('Azeite de oliva', 10, 88, 0, 0, 10)],
  [item('Omelete de 2 ovos', 120, 288, 18.7, 1.4, 22.3), item('Brócolis cozido', 150, 38, 3.2, 6.6, 0.8), item('Pão integral', 50, 127, 4.7, 25, 1.9)],
  [item('Sopa de legumes', 500, 300, 11.7, 46.7, 6.7), item('Pão integral', 60, 152, 5.6, 29.9, 2.2)],
];

interface Perfil {
  name: string;
  email: string;
  chanceDeRegistrar: number;
  diasSumido: number;
  dados: Record<string, unknown>;
  chaves?: Record<string, boolean>;
  /**
   * Respostas do primeiro acesso (spec 10). Na demonstração elas existem para
   * o profissional ver o bloco "Respostas do primeiro acesso" com conteúdo —
   * e, no caso da Beatriz, para a sugestão de esconder os números aparecer
   * junto das chaves que já estão desligadas.
   */
  triagem?: { questionCode: string; answerCode: string }[];
}

const PERFIS: Perfil[] = [
  {
    name: 'Mariana Lopes',
    email: 'mariana@exemplo.com',
    chanceDeRegistrar: 0.9,
    diasSumido: 0,
    dados: {
      birthDate: '1992-03-14', heightCm: 165, startWeightKg: 74, targetWeightKg: 66,
      goal: 'Reduzir 8 kg com mais saciedade nas refeições', kcalGoal: 1700, proteinGoalG: 110,
      sex: 'female', activityLevel: 'moderate', energyFormula: 'mifflin',
      privateNotes: 'Boa adesão. Relata fome à tarde; aumentamos a proteína do almoço.',
    },
    triagem: [
      { questionCode: 'calorias_na_tela', answerCode: 'ajuda' },
      { questionCode: 'peso_na_tela', answerCode: 'ver_numero' },
      { questionCode: 'comeco_com_menos_numeros', answerCode: 'nao' },
      { questionCode: 'como_falar', answerCode: 'com_numeros' },
    ],
  },
  {
    name: 'Rafael Nunes',
    email: 'rafael@exemplo.com',
    chanceDeRegistrar: 0.45,
    diasSumido: 1,
    dados: {
      birthDate: '1985-11-02', heightCm: 178, startWeightKg: 96, targetWeightKg: 84,
      goal: 'Perder peso e melhorar exames', kcalGoal: 2200, proteinGoalG: 150,
      sex: 'male', activityLevel: 'light', energyFormula: 'mifflin',
      privateNotes: 'Registra pouco. Combinamos usar só o "Fiz ✓" nos dias de trabalho.',
    },
    triagem: [
      { questionCode: 'calorias_na_tela', answerCode: 'tanto_faz' },
      { questionCode: 'peso_na_tela', answerCode: 'so_tendencia' },
      { questionCode: 'comeco_com_menos_numeros', answerCode: 'nao' },
      { questionCode: 'como_falar', answerCode: 'deixo_com_ela' },
    ],
  },
  {
    name: 'Beatriz Alves',
    email: 'beatriz@exemplo.com',
    chanceDeRegistrar: 0.6,
    diasSumido: 9,
    dados: {
      birthDate: '1998-07-21', heightCm: 170, startWeightKg: 62, targetWeightKg: 62,
      goal: 'Recuperar relação tranquila com a comida', kcalGoal: 2000,
      sex: 'female', activityLevel: 'active', energyFormula: 'mifflin',
      privateNotes:
        'Acompanhamento com a psicóloga. Exibição de calorias e de peso DESLIGADA, a pedido dela.',
    },
    // O caso que a decisão 5 do PRD existe para atender: a paciente usa o app
    // inteiro, sem ver número nenhum.
    chaves: { showCalories: false, showWeight: false },
    triagem: [
      { questionCode: 'calorias_na_tela', answerCode: 'atrapalha' },
      { questionCode: 'peso_na_tela', answerCode: 'nao_ver' },
      { questionCode: 'comeco_com_menos_numeros', answerCode: 'sim' },
      { questionCode: 'como_falar', answerCode: 'sem_numeros' },
    ],
  },
];

async function semearPaciente(
  db: Db,
  nutricionistaId: number,
  perfil: Perfil,
  hoje: string,
): Promise<number | null> {
  const existente = await findUserByEmail(db, perfil.email);
  if (existente) {
    console.log(`  ${perfil.name} já existe, pulando`);
    return null;
  }

  const user = await createUser(db, {
    role: 'patient',
    name: perfil.name,
    email: perfil.email,
    passwordHash: await hashPassword(SENHA),
  });
  const patient = await createPatient(db, {
    userId: user.id,
    nutritionistId: nutricionistaId,
    status: 'active',
    ...perfil.dados,
  });
  if (perfil.chaves) await updateSettings(db, patient.id, perfil.chaves);
  if (perfil.triagem) await saveIntakeAnswers(db, patient.id, perfil.triagem);

  const plano = await replaceDietPlan(
    db,
    patient.id,
    [
      /**
       * As descrições trazem QUANTIDADE de propósito: é delas que sai a lista
       * de compras da semana (`GET /me/shopping-list`), que lê o texto do
       * plano. Com "Opção com proteína", como estava antes, a lista de
       * demonstração nasceria vazia e a tela pareceria quebrada.
       */
      {
        name: 'Café da manhã',
        time: '07:30',
        kcal: 400,
        description: '2 fatias de pão integral, 2 ovos cozidos e 1 banana',
      },
      {
        name: 'Almoço',
        time: '12:30',
        kcal: 700,
        description: '150 g de arroz integral, 100 g de feijão carioca, 120 g de frango grelhado e salada à vontade',
        substitutions: 'Trocar o arroz por quinoa ou batata-doce',
      },
      {
        name: 'Café da tarde',
        time: '16:00',
        kcal: 200,
        description: '1 maçã e 30 g de castanha-de-caju',
      },
      {
        name: 'Jantar',
        time: '19:30',
        kcal: 500,
        description: '120 g de filé de tilápia, 200 g de abobrinha e 100 g de arroz integral',
      },
    ],
    // O plano de demonstração acompanha o paciente desde o começo do
    // histórico: sem isto as refeições valeriam só a partir de hoje e os 30
    // dias semeados apareceriam como "sem plano".
    { novasDesdeSempre: true },
  );
  await replaceRoutine(db, patient.id, [
    { kind: 'water', label: 'Beber 2 L de água', target: 2000, unit: 'ml' },
    { kind: 'exercise', label: 'Caminhar 30 minutos', target: 30, unit: 'min' },
  ]);

  const sorteio = geradorDe(perfil.email.length * 7919);
  const pesoInicial = (perfil.dados.startWeightKg as number) ?? 70;
  const alvo = (perfil.dados.targetWeightKg as number) ?? pesoInicial;
  let refeicoesCriadas = 0;

  for (let atras = 29; atras >= perfil.diasSumido; atras -= 1) {
    const dia = addDays(hoje, -atras);
    if (sorteio() > perfil.chanceDeRegistrar) continue; // dia em branco

    // Metade dos dias com registro de verdade, metade só com "Fiz ✓" — é como
    // o app é usado: o caminho curto existe para ser usado.
    const soMarcando = sorteio() < 0.4;
    const escolha = Math.floor(sorteio() * 3);

    for (const [indice, refeicao] of plano.entries()) {
      if (sorteio() > 0.85) continue; // uma refeição esquecida aqui e ali
      if (soMarcando) {
        await setMealCheck(db, { patientId: patient.id, dietMealId: refeicao.id, date: dia, done: true });
        continue;
      }
      const itens =
        indice === 0 ? CAFES[escolha]!
        : indice === 1 ? ALMOCOS[escolha]!
        : indice === 2 ? TARDES[0]!
        : JANTARES[escolha]!;
      await createMealLog(db, {
        patientId: patient.id,
        date: dia,
        time: refeicao.time,
        dietMealId: refeicao.id,
        title: refeicao.name,
        items: itens,
        origin: 'manual',
      });
      refeicoesCriadas += 1;
    }

    // Peso a cada ~4 dias, caindo aos poucos rumo ao alvo.
    if (atras % 4 === 0) {
      const progresso = (29 - atras) / 29;
      const peso = pesoInicial + (alvo - pesoInicial) * progresso * 0.6 + (sorteio() - 0.5) * 0.6;
      await upsertWeight(db, { patientId: patient.id, date: dia, weightKg: Math.round(peso * 10) / 10 });
    }
    await upsertRoutineCheck(db, {
      patientId: patient.id,
      taskId: (await db.get<{ id: number }>(
        'SELECT id FROM routine_tasks WHERE patient_id = @id ORDER BY position LIMIT 1',
        { id: patient.id },
      ))!.id,
      date: dia,
      done: true,
      value: Math.round(1200 + sorteio() * 1000),
    });
  }

  await upsertMeasurement(db, {
    patientId: patient.id,
    date: addDays(hoje, -28),
    waistCm: 92, hipCm: 104, armCm: 31, notes: 'Primeira avaliação',
  });
  await upsertMeasurement(db, {
    patientId: patient.id,
    date: addDays(hoje, -7),
    waistCm: 88, hipCm: 101, armCm: 31.5, notes: 'Cintura reduziu 4 cm',
  });

  await createMessage(db, {
    patientId: patient.id,
    senderRole: 'patient',
    senderUserId: user.id,
    body: 'Oi! Posso trocar o arroz do almoço por batata-doce?',
  });
  await createMessage(db, {
    patientId: patient.id,
    senderRole: 'nutritionist',
    senderUserId: nutricionistaId,
    body: 'Pode sim, na mesma quantidade. Qualquer dúvida me chame.',
  });

  // Um comentário do profissional numa refeição, para a tela não nascer muda.
  const ultima = await db.get<{ id: number }>(
    'SELECT id FROM meal_logs WHERE patient_id = @id ORDER BY date DESC, id DESC LIMIT 1',
    { id: patient.id },
  );
  if (ultima) {
    await createMealComment(db, {
      mealLogId: ultima.id,
      authorUserId: nutricionistaId,
      authorRole: 'nutritionist',
      body: 'Ótima combinação, continue assim!',
      emoji: '👏',
    });
  }

  console.log(
    `  ${perfil.name}: plano de 4 refeições, ${refeicoesCriadas} refeições registradas` +
      (perfil.diasSumido > 0
        ? `, ${perfil.diasSumido} ${perfil.diasSumido === 1 ? 'dia' : 'dias'} sem registro`
        : '') +
      (perfil.chaves ? ', com calorias e peso ocultos' : ''),
  );
  return patient.id;
}

async function main(): Promise<void> {
  if (config.isProduction) {
    throw new Error('O seed não roda em produção: as senhas dele são públicas.');
  }

  const db = await openDatabase();
  try {
    await runMigrations(db);

    const email = 'nutricionista@exemplo.com';
    let nutri = await findUserByEmail(db, email);
    if (!nutri) {
      nutri = await createUser(db, {
        role: 'nutritionist',
        name: 'Dra. Ana Souza',
        email,
        passwordHash: await hashPassword(SENHA),
      });
    }
    await ensureQuickReplies(db, nutri.id);
    const convite = await ensureInviteCode(db, nutri.id);

    // Alguns alimentos, para a busca funcionar mesmo sem importar a TACO.
    await upsertFoods(db, [
      { source: 'taco', name: 'Arroz, tipo 1, cozido', kcal: 128, proteinG: 2.5, carbG: 28.1, fatG: 0.2, fiberG: 1.6, synonyms: ['arroz', 'arroz branco'] },
      { source: 'taco', name: 'Feijão, carioca, cozido', kcal: 76, proteinG: 4.8, carbG: 13.6, fatG: 0.5, fiberG: 8.5, synonyms: ['feijão', 'feijão carioca'] },
      { source: 'taco', name: 'Frango, peito, sem pele, grelhado', kcal: 159, proteinG: 32, carbG: 0, fatG: 2.5, fiberG: null, synonyms: ['frango', 'peito de frango'] },
    ]);

    const hoje = todayUtc();
    console.log('Criando pacientes de demonstração:');
    const criados: number[] = [];
    for (const perfil of PERFIS) {
      const id = await semearPaciente(db, nutri.id, perfil, hoje);
      if (id !== null) criados.push(id);
    }

    /**
     * Duas importações, de dois consultórios diferentes, porque as duas
     * mostram coisas diferentes na tela de revisão: a primeira tem as quatro
     * variantes e nada a corrigir; a segunda tem menos variantes e um trecho
     * que o app NÃO entendeu — que é justamente o pedaço da tela que ninguém
     * consegue desenhar sem um exemplo.
     */
    const exemplos = [
      { arquivo: 'plano-consultorio-a.pdf', indice: 0 },
      { arquivo: 'plano-consultorio-b.pdf', indice: 1 },
    ];
    for (const exemplo of exemplos) {
      const id = criados[exemplo.indice];
      const perfil = PERFIS[exemplo.indice];
      if (id === undefined || !perfil) continue;
      await semearImportacaoDePlano(db, nutri.id, id, exemplo.arquivo, {
        nome: perfil.name,
        nascimento: (perfil.dados.birthDate as string | undefined) ?? null,
      });
    }

    /**
     * O QUE REALMENTE ACONTECEU, antes da lista de senhas.
     *
     * Rodar o seed duas vezes não é erro — cada perfil que já existe é
     * pulado —, mas até agora a saída era idêntica nos dois casos: "Pronto",
     * a lista de senhas, e nenhuma pista de que nada foi escrito. Quem
     * rodasse depois de mexer nos perfis juraria que o dado novo entrou.
     */
    if (criados.length === 0) {
      console.log(
        `\nNada foi semeado: os ${PERFIS.length} pacientes de demonstração já existiam.`,
      );
      console.log(
        '  Para começar do zero, apague o banco local (a pasta .banco-local) e rode de novo.',
      );
    } else if (criados.length < PERFIS.length) {
      console.log(
        `\nSemeados ${criados.length} de ${PERFIS.length} pacientes; o resto já existia.`,
      );
    }

    console.log('\nPronto. Para entrar no app:');
    console.log(`  nutricionista  ${email}       senha ${SENHA}`);
    for (const perfil of PERFIS) {
      console.log(`  paciente       ${perfil.email}${' '.repeat(Math.max(0, 22 - perfil.email.length))} senha ${SENHA}`);
    }
    console.log(`\n  Código do Profissional: ${convite.code}   PIN: ${convite.pin}`);
    console.log('\nTroque essas senhas antes de pôr qualquer dado real aqui.');
  } finally {
    await db.close();
  }
}

/**
 * Um plano importado de PDF, parado em RASCUNHO.
 *
 * Fica em rascunho de propósito, e não aprovado: o estado interessante para
 * quem vai construir ou conferir a tela é justamente o do meio — a revisão,
 * com o bloco "este PDF diz ser de…", os equivalentes e a lista do que não
 * foi entendido. Aprovado, vira plano comum e a tela de revisão some.
 *
 * O PDF é o de exemplo ANONIMIZADO, gerado por
 * `scripts/gerar-pdfs-de-exemplo.mjs`. Nenhum arquivo de paciente real entra
 * aqui nem no repositório.
 */
async function semearImportacaoDePlano(
  db: Db,
  nutritionistId: number,
  patientId: number,
  arquivo: string,
  ficha: { nome: string; nascimento: string | null },
): Promise<void> {
  const caminho = join(dirname(fileURLToPath(import.meta.url)), '../../test/pdfs', arquivo);
  if (!existsSync(caminho)) {
    console.log(
      '  (sem importação de exemplo: rode `node scripts/gerar-pdfs-de-exemplo.mjs` antes)',
    );
    return;
  }
  const bytes = readFileSync(caminho);
  const lido = await lerPdf(new Uint8Array(bytes));
  if (!lido.temTexto) return;
  const cabecalho = lerCabecalho(lido.linhas.filter((l) => l.pagina === 1).slice(0, 40));
  const rascunho = transcreverPlano(lido.linhas);
  await criarImportacao(db, {
    patientId,
    nutritionistId,
    kind: 'plano',
    fileName: arquivo,
    bytes,
    pages: lido.paginas.length,
    cabecalho,
    /**
     * O nome do PDF é de outra pessoa de propósito: é o aviso que mais
     * importa na tela, e sem um exemplo ninguém o vê funcionando.
     *
     * A IDADE, porém, vem da ficha — era um `33` escrito à mão, que fazia a
     * demonstração acusar "o PDF diz 34 anos e o cadastro diz 33" enquanto a
     * ficha ao lado mostrava 41. Numa demonstração isso parece defeito do
     * produto, e é o tipo de detalhe que derruba a confiança na tela
     * inteira. (Os avisos são recalculados na leitura de qualquer forma;
     * aqui é para a semente não nascer mentindo.)
     */
    avisos: conferirCabecalho(cabecalho, {
      nome: ficha.nome,
      idade: ficha.nascimento ? ageFromBirthDate(ficha.nascimento) : null,
    }),
    rascunho,
    naoEntendido: rascunho.naoEntendido,
    conclusao: null,
    readMs: lido.ms,
  });
  console.log(
    `  ${ficha.nome}: plano importado em RASCUNHO de ${arquivo} ` +
      `(${rascunho.variantes.length} variantes, ${rascunho.naoEntendido.length} ` +
      `${rascunho.naoEntendido.length === 1 ? 'trecho' : 'trechos'} a revisar)`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
