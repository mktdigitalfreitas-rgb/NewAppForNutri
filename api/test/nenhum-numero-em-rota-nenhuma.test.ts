/**
 * A VARREDURA que morde: nenhuma rota do paciente devolve número de caloria
 * ou de macro quando `show_calories` está desligada.
 *
 * ===========================================================================
 * Por que este arquivo existe, sendo que já havia teste disso
 * ===========================================================================
 *
 * Porque o teste que havia NÃO MORDIA. Em quatro rodadas, quatro vazamentos
 * da mesma família passaram por ele — o último foi `GET /me/shopping-list`,
 * que monta a lista a partir do texto cru do plano e devolvia "Café de 400
 * kcal com 30 g de proteína" como NOME de item, com `/me/plan` e `/me/today`
 * já filtrando certo na mesma semana. O teste antigo olhava as rotas que
 * alguém se lembrou de olhar, e cada rota nova nascia descoberta.
 *
 * Um teste de "não vaza" é fácil de escrever e fácil de ser inútil: um corpo
 * vazio não contém número nenhum, e passa. Então aqui cada rota é exercitada
 * NOS DOIS ESTADOS, com o MESMO dado:
 *
 *   • chave LIGADA  → o número TEM de aparecer (prova que o campo existe,
 *                     que a rota o devolve, e que o teste está olhando para
 *                     o lugar certo);
 *   • chave DESLIGADA → o número NÃO pode aparecer.
 *
 * É isso que faz o teste morder. Apagar o filtro de qualquer um dos campos
 * abaixo deixa a segunda metade vermelha; parar de devolver o campo (ou
 * renomeá-lo, ou mandar a tela "esconder na hora de desenhar") deixa a
 * primeira metade vermelha. Não há como ficar verde sem o servidor fazer a
 * coisa certa.
 *
 * ===========================================================================
 * Como se acrescenta uma rota aqui
 * ===========================================================================
 *
 * Toda rota do paciente que devolva TEXTO vindo do plano entra em `ROTAS`,
 * com a lista dos marcadores que ela tem de carregar com a chave ligada. O
 * marcador é um número único por campo, para o teste dizer QUAL campo vazou
 * em vez de "algo vazou".
 *
 * E o contrário também é medido: `PORCOES` são as gramas de comida que
 * precisam SOBREVIVER ao filtro nos dois estados. Um filtro que apaga a
 * porção não protege ninguém — tira do prato a única informação que a pessoa
 * usa na cozinha.
 */
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

/**
 * Um marcador por campo. Números diferentes de propósito: quando o teste
 * falha, o número diz o campo.
 */
const M = {
  nomeDaRefeicao: '821',
  descricaoDaRefeicao: '2452',
  substituicoes: '143',
  rotuloDaRotina: '311',
  objetivo: '1801',
  nomeDaVariante: '1802',
  nomeDaRefeicaoDaVariante: '822',
  secaoDoItem: '331',
  textoCruDoItem: '181',
  descricaoDoEquivalente: '182',
  medidaDoEquivalente: '183',
  variacaoDoEquivalente: '184',
  conclusao: '2453',
  mensagemDaNutricionista: '1803',
} as const;

/** As porções de comida que têm de continuar inteiras nos dois estados. */
const PORCOES = ['150 g de arroz integral', '60 gramas de cuscuz'];

/**
 * Cada rota do paciente e os marcadores que ela carrega com a chave LIGADA.
 *
 * `/me/shopping-list` carrega o marcador da descrição porque a lista nasce
 * dela: o nome do item é um pedaço do texto do plano.
 *
 * **O que esta varredura NÃO alcança, e é honesto dizer:**
 * `POST /me/analyze-photo`. O texto de risco ali (`notes` e `questions`) é
 * escrito pelo MODELO, e sem chave de IA o servidor devolve uma nota fixa
 * sem número nenhum — não há como injetar o marcador sem dublar a IA. O
 * filtro está aplicado na rota e o filtro em si é testado em
 * `numeros-escondidos.test.ts`; o que falta é o laço de ponta a ponta, e
 * ele depende de um dublê de análise que hoje não existe.
 */
const ROTAS: Array<{ rota: string; marcadores: string[] }> = [
  { rota: '/me', marcadores: [M.objetivo] },
  {
    rota: '/me/today',
    marcadores: [
      M.nomeDaRefeicao,
      M.descricaoDaRefeicao,
      M.substituicoes,
      M.rotuloDaRotina,
    ],
  },
  {
    rota: '/me/plan',
    marcadores: [
      M.nomeDaRefeicao,
      M.descricaoDaRefeicao,
      M.substituicoes,
      M.rotuloDaRotina,
      M.nomeDaVariante,
      M.nomeDaRefeicaoDaVariante,
      M.secaoDoItem,
      M.textoCruDoItem,
      M.descricaoDoEquivalente,
      M.medidaDoEquivalente,
      M.variacaoDoEquivalente,
    ],
  },
  { rota: '/me/plan/conclusao', marcadores: [M.conclusao] },
  { rota: '/me/shopping-list', marcadores: [M.descricaoDaRefeicao] },
  { rota: '/me/messages', marcadores: [M.mensagemDaNutricionista] },
  { rota: '/me/reminders', marcadores: [M.nomeDaRefeicao] },
];

let h: Harness;
let nutri: Nutricionista;
let paciente: Paciente;

/**
 * Um paciente só, com TODO campo de texto do plano envenenado de número, e as
 * duas leituras feitas sobre ele. O mesmo dado nos dois estados é o que
 * torna a comparação honesta.
 */
beforeAll(async () => {
  h = await criarApp();
  nutri = await criarNutricionista(h.app, 'ana.varredura@exemplo.com');
  paciente = await criarPaciente(h.app, nutri, {
    email: 'p.varredura@exemplo.com',
    goal: `Chegar a ${M.objetivo} kcal por dia`,
  });

  const plano = await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
    token: nutri.token,
    body: {
      meals: [
        {
          name: `ALMOÇO ${M.nomeDaRefeicao} KCAL`,
          time: '12:30',
          description:
            `TOTAL DO DIA: ${M.descricaoDaRefeicao} kcal, 150 g de arroz integral`,
          substitutions: `pode trocar por 2 ovos (${M.substituicoes} g de proteína)`,
        },
      ],
    },
  });
  expect(plano.status).toBe(200);

  const rotina = await chamar(h.app, 'PUT', `/patients/${paciente.id}/routine`, {
    token: nutri.token,
    body: { tasks: [{ kind: 'other', label: `Shake de ${M.rotuloDaRotina} kcal` }] },
  });
  expect(rotina.status).toBe(200);

  const mensagem = await chamar(h.app, 'POST', `/patients/${paciente.id}/messages`, {
    token: nutri.token,
    body: { body: `Sua meta é ${M.mensagemDaNutricionista} kcal por dia.` },
  });
  expect(mensagem.status).toBe(201);

  // A "Conclusão" e o plano em VARIANTES — o que a importação de PDF produz.
  await h.db.run(
    `INSERT INTO plan_conclusions (patient_id, body, water_ml)
     VALUES (@p, @corpo, 2500)`,
    { p: paciente.id, corpo: `Valor energético: ${M.conclusao} kcal por dia.` },
  );
  const variante = await h.db.get<{ id: number }>(
    `INSERT INTO plan_variants (patient_id, name, position, is_default)
     VALUES (@p, @nome, 0, 1) RETURNING id`,
    { p: paciente.id, nome: `PLANO ${M.nomeDaVariante} KCAL` },
  );
  const refeicao = await h.db.get<{ id: number }>(
    `INSERT INTO diet_meals (patient_id, variant_id, name, time, description, "position")
     VALUES (@p, @v, @nome, '21:00', NULL, 0) RETURNING id`,
    {
      p: paciente.id,
      v: variante!.id,
      nome: `CEIA ${M.nomeDaRefeicaoDaVariante} KCAL`,
    },
  );
  const item = await h.db.get<{ id: number }>(
    `INSERT INTO diet_meal_items (meal_id, section, "position", free_amount, raw_text, parsed)
     VALUES (@m, @secao, 0, 0, @cru, 1) RETURNING id`,
    {
      m: refeicao!.id,
      secao: `LANCHE ${M.secaoDoItem} KCAL`,
      cru: `60 gramas de cuscuz (${M.textoCruDoItem} kcal)`,
    },
  );
  await h.db.run(
    `INSERT INTO diet_meal_item_options (item_id, "position", description, grams, measure, variations)
     VALUES (@i, 0, @d, 60, @medida, @variacoes)`,
    {
      i: item!.id,
      d: `60 gramas de cuscuz — ${M.descricaoDoEquivalente} kcal`,
      medida: `2 colheres (${M.medidaDoEquivalente} kcal)`,
      variacoes: `1 maçã (${M.variacaoDoEquivalente} kcal)|1 banana prata`,
    },
  );
});

afterAll(async () => {
  await h.close();
});

/** Lê todas as rotas de uma vez, com a chave no estado pedido. */
async function lerTudo(mostrarCalorias: boolean): Promise<Map<string, string>> {
  const troca = await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
    token: nutri.token,
    body: { showCalories: mostrarCalorias },
  });
  expect(troca.status).toBe(200);

  const corpos = new Map<string, string>();
  for (const { rota } of ROTAS) {
    const resposta = await chamar(h.app, 'GET', rota, { token: paciente.token });
    expect([rota, resposta.status]).toEqual([rota, 200]);
    corpos.set(rota, JSON.stringify(resposta.body));
  }
  return corpos;
}

describe('a chave LIGADA: o número aparece (sem isto, o teste não vale nada)', () => {
  it('cada rota carrega os marcadores que ela deve carregar', async () => {
    const corpos = await lerTudo(true);
    for (const { rota, marcadores } of ROTAS) {
      const corpo = corpos.get(rota)!;
      for (const marcador of marcadores) {
        /**
         * Falhar aqui quer dizer: ou a rota parou de devolver aquele campo,
         * ou ele mudou de nome, ou alguém "resolveu" o vazamento escondendo
         * o campo sempre. Nos três casos a outra metade do teste virou
         * decoração, e é por isso que esta metade existe.
         */
        expect([rota, marcador, corpo.includes(marcador)]).toEqual([rota, marcador, true]);
      }
    }
  });
});

describe('a chave DESLIGADA: o número não sai por lugar nenhum', () => {
  it('nenhuma rota do paciente devolve nenhum dos marcadores', async () => {
    const corpos = await lerTudo(false);
    const todos = Object.entries(M);
    for (const { rota } of ROTAS) {
      const corpo = corpos.get(rota)!;
      for (const [campo, marcador] of todos) {
        expect([rota, campo, corpo.includes(marcador)]).toEqual([rota, campo, false]);
      }
    }
  });

  it('e as porções de comida continuam inteiras — o filtro não come o plano', async () => {
    const corpos = await lerTudo(false);
    const plano = corpos.get('/me/plan')!;
    for (const porcao of PORCOES) {
      expect([porcao, plano.includes(porcao)]).toEqual([porcao, true]);
    }
    // A lista de compras precisa da quantidade para existir: sem ela, a lista
    // manda comprar sem dizer quanto.
    expect(corpos.get('/me/shopping-list')).toContain('arroz integral');
  });
});
