/**
 * Mini-avaliação da análise de foto (PRD §2.4 e §8, item 9).
 *
 *   npm run eval                 # roda o conjunto de api/eval/casos.json
 *   npm run eval -- --json       # a mesma medição em JSON, para gravar
 *   npm run eval -- outro.json   # outro conjunto de casos
 *
 * POR QUE ISTO EXISTE. O app promete caloria. Sem uma medição repetível,
 * ninguém sabe se mexer no prompt, trocar o modelo ou reimportar a tabela
 * melhorou ou piorou o número que aparece na tela de um paciente. Este script
 * é a régua: imprime erro de kcal, erro de gramas e acerto de alimento, e
 * devolve código de saída 1 quando passa dos limites escritos em casos.json.
 *
 * AS DUAS ETAPAS, E O QUE CADA MODO MEDE.
 *   etapa 1 — a IA olha a foto e diz o que é e quantos GRAMAS.
 *   etapa 2 — o servidor casa cada item com a TACO e calcula os nutrientes.
 *
 *   Caso COM foto e com ANTHROPIC_API_KEY: mede as duas etapas. É a medição
 *   que o PRD pede, e a única que mede o erro de gramas.
 *
 *   Caso SEM foto (o estado de hoje: o dono do projeto ainda não forneceu as
 *   fotos com peso conhecido): o script injeta na etapa 2 os termos de busca
 *   e os gramas da referência, como se a IA tivesse acertado a porção. O erro
 *   de gramas então é zero por construção, e o script DIZ isso em vez de
 *   fingir precisão. O que fica medido é a etapa 2 — casamento com a tabela e
 *   aritmética —, que é metade do caminho e regride calada: basta a busca
 *   passar a devolver "Arroz, integral, cru" para "arroz branco" e a caloria
 *   do prato triplica sem ninguém perceber.
 *
 * COMO ACRESCENTAR UMA FOTO: pese cada alimento numa balança de cozinha antes
 * de comer, fotografe o prato, salve em `api/eval/photos/<id>.jpg` e preencha
 * `"foto"` no caso correspondente de `api/eval/casos.json`.
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { countFoods, findFoodById, upsertFoods } from '../data/foods.js';
import type { MealItem } from '../data/types.js';
import { openDatabase, type Db } from '../db/index.js';
import { similarity } from '../lib/text.js';
import { itemsFromVision } from '../analysis/index.js';
import { analyzeImage, isAiConfigured, type VisionItem, type VisionResult } from '../analysis/vision.js';
import { ARQUIVOS_PADRAO, parseFile, validate } from './import-foods.js';

const PASTA_EVAL = path.resolve(process.cwd(), 'eval');

interface ItemDeReferencia {
  nome: string;
  termos: string[];
  gramas: number;
  alimentoEsperado: string;
  kcalEsperado: number;
}

interface Caso {
  id: string;
  descricao: string;
  foto: string | null;
  contexto: string | null;
  referencia: { kcal: number; itens: ItemDeReferencia[] };
}

interface Limites {
  erroKcalPct: number;
  erroGramasPct: number;
  acertoDeAlimentoMin: number;
}

interface Conjunto {
  _limites?: Partial<Limites>;
  casos?: Caso[];
}

const LIMITES_PADRAO: Limites = { erroKcalPct: 5, erroGramasPct: 25, acertoDeAlimentoMin: 0.85 };

interface ResultadoDoCaso {
  id: string;
  comFoto: boolean;
  kcalEsperado: number;
  kcalMedido: number;
  erroKcalPct: number;
  /** null quando o caso não tem foto: sem etapa 1 não há erro de gramas. */
  erroGramasPct: number | null;
  itensEsperados: number;
  alimentosCertos: number;
  itensSemBase: number;
  observacoes: string[];
}

/**
 * A visão "de referência": o que a IA teria respondido se tivesse acertado a
 * porção em cheio. Usada nos casos sem foto para exercitar a etapa 2.
 */
function visaoDaReferencia(caso: Caso): VisionResult {
  return {
    items: caso.referencia.itens.map<VisionItem>((item) => ({
      name: item.nome,
      search_terms: item.termos,
      grams: item.gramas,
      preparation: null,
      confidence: 'high',
      kcal_estimate: null,
    })),
    questions: [],
    notes: null,
    simulated: true,
  };
}

function tipoDaFoto(arquivo: string): 'image/jpeg' | 'image/png' | 'image/webp' {
  const ext = path.extname(arquivo).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

/** Casa cada item da referência com o item medido de nome mais parecido. */
function parear(referencia: ItemDeReferencia[], medidos: MealItem[]): Array<[ItemDeReferencia, MealItem | undefined]> {
  const livres = [...medidos];
  return referencia.map((ref) => {
    let melhor = -1;
    let escore = 0;
    livres.forEach((item, i) => {
      const s = Math.max(similarity(ref.nome, item.name), similarity(ref.alimentoEsperado, item.name));
      if (s > escore) {
        escore = s;
        melhor = i;
      }
    });
    if (melhor < 0 || escore < 0.3) return [ref, undefined];
    return [ref, livres.splice(melhor, 1)[0]];
  });
}

async function avaliarCaso(db: Db, caso: Caso): Promise<ResultadoDoCaso> {
  const observacoes: string[] = [];
  let visao: VisionResult;
  let comFoto = false;

  const arquivo = caso.foto ? path.join(PASTA_EVAL, 'photos', caso.foto) : null;
  if (arquivo && !existsSync(arquivo)) {
    observacoes.push(`foto "${caso.foto}" não encontrada em eval/photos/`);
  }

  if (arquivo && existsSync(arquivo) && isAiConfigured()) {
    const base64 = readFileSync(arquivo).toString('base64');
    visao = await analyzeImage(base64, tipoDaFoto(arquivo), caso.contexto ?? undefined);
    comFoto = true;
  } else {
    if (arquivo && existsSync(arquivo) && !isAiConfigured()) {
      observacoes.push('ANTHROPIC_API_KEY ausente: a etapa 1 não foi medida');
    }
    visao = visaoDaReferencia(caso);
  }

  const medidos = await itemsFromVision(db, visao);
  const kcalMedido = medidos.reduce((soma, item) => soma + item.kcal, 0);
  const pares = parear(caso.referencia.itens, medidos);

  let alimentosCertos = 0;
  let somaErroGramas = 0;
  for (const [ref, item] of pares) {
    if (!item) {
      observacoes.push(`"${ref.nome}" não apareceu no resultado`);
      continue;
    }
    if (item.source === 'ia' || item.food_id === null || item.food_id === undefined) {
      observacoes.push(`"${ref.nome}" não casou com a base (ficou como estimativa)`);
    } else {
      // `item.name` é o nome que a IA deu ao alimento; quem diz COM QUAL LINHA
      // da tabela ele casou é `food_id`. Comparar pelo nome da IA daria
      // sempre certo e a medição não valeria nada.
      const casado = await findFoodById(db, item.food_id);
      if (casado && casado.name === ref.alimentoEsperado) {
        alimentosCertos += 1;
      } else {
        observacoes.push(
          `"${ref.nome}" casou com "${casado?.name ?? '?'}", esperado "${ref.alimentoEsperado}"`,
        );
      }
    }
    somaErroGramas += Math.abs(item.grams - ref.gramas) / ref.gramas;
  }

  const itensSemBase = medidos.filter((item) => item.source === 'ia').length;

  return {
    id: caso.id,
    comFoto,
    kcalEsperado: caso.referencia.kcal,
    kcalMedido,
    erroKcalPct: caso.referencia.kcal === 0
      ? 0
      : (Math.abs(kcalMedido - caso.referencia.kcal) / caso.referencia.kcal) * 100,
    erroGramasPct: comFoto ? (somaErroGramas / Math.max(1, caso.referencia.itens.length)) * 100 : null,
    itensEsperados: caso.referencia.itens.length,
    alimentosCertos,
    itensSemBase,
    observacoes,
  };
}

function media(valores: number[]): number {
  if (valores.length === 0) return 0;
  return valores.reduce((a, b) => a + b, 0) / valores.length;
}

function fmt(valor: number, casas = 1): string {
  return valor.toFixed(casas).replace('.', ',');
}

async function garantirBase(db: Db): Promise<void> {
  if ((await countFoods(db)) > 0) return;
  console.log('Base de alimentos vazia: importando os arquivos padrão de data/foods/...');
  for (const file of ARQUIVOS_PADRAO) {
    if (!existsSync(file)) continue;
    await upsertFoods(db, parseFile(file).map(validate));
  }
  console.log(`Base carregada com ${await countFoods(db)} alimentos.\n`);
}

async function main(): Promise<void> {
  const argumentos = process.argv.slice(2);
  const comoJson = argumentos.includes('--json');
  const arquivoDeCasos = path.resolve(
    argumentos.find((arg) => !arg.startsWith('--')) ?? path.join(PASTA_EVAL, 'casos.json'),
  );

  const conjunto = JSON.parse(readFileSync(arquivoDeCasos, 'utf8')) as Conjunto;
  const casos = conjunto.casos ?? [];
  if (casos.length === 0) throw new Error(`Nenhum caso em ${arquivoDeCasos}.`);
  const limites: Limites = { ...LIMITES_PADRAO, ...conjunto._limites };

  const db = await openDatabase();
  const resultados: ResultadoDoCaso[] = [];
  try {
    await garantirBase(db);
    for (const caso of casos) {
      resultados.push(await avaliarCaso(db, caso));
    }
  } finally {
    await db.close();
  }

  const comFoto = resultados.filter((r) => r.comFoto);
  const erroKcal = media(resultados.map((r) => r.erroKcalPct));
  const errosDeGramas = comFoto.map((r) => r.erroGramasPct ?? 0);
  const itensEsperados = resultados.reduce((s, r) => s + r.itensEsperados, 0);
  const acertoDeAlimento = itensEsperados === 0
    ? 0
    : resultados.reduce((s, r) => s + r.alimentosCertos, 0) / itensEsperados;

  const resumo = {
    modelo: isAiConfigured() ? config.analysis.model : 'sem chave (etapa 1 não medida)',
    casos: resultados.length,
    casosComFoto: comFoto.length,
    erroMedioKcalPct: Number(erroKcal.toFixed(2)),
    erroMedioGramasPct: comFoto.length > 0 ? Number(media(errosDeGramas).toFixed(2)) : null,
    acertoDeAlimento: Number(acertoDeAlimento.toFixed(3)),
    itensSemBase: resultados.reduce((s, r) => s + r.itensSemBase, 0),
    limites,
  };

  if (comoJson) {
    console.log(JSON.stringify({ resumo, casos: resultados }, null, 2));
  } else {
    console.log(`Conjunto: ${arquivoDeCasos}`);
    console.log(`Modelo:   ${resumo.modelo}\n`);
    console.log('caso                                   kcal esperado  kcal medido   erro   alimentos');
    for (const r of resultados) {
      const marca = r.erroKcalPct <= limites.erroKcalPct ? ' ' : '!';
      console.log(
        `${marca} ${r.id.padEnd(36)} ${String(r.kcalEsperado).padStart(7)}       ${String(r.kcalMedido).padStart(7)}   ` +
          `${fmt(r.erroKcalPct).padStart(5)}%   ${r.alimentosCertos}/${r.itensEsperados}`,
      );
      for (const obs of r.observacoes) console.log(`    · ${obs}`);
    }
    console.log('');
    console.log(`Casos:                      ${resumo.casos} (${resumo.casosComFoto} com foto)`);
    console.log(`Erro médio de kcal:         ${fmt(erroKcal, 2)}%   (limite ${limites.erroKcalPct}%)`);
    console.log(
      `Erro médio de gramas:       ${
        resumo.erroMedioGramasPct === null
          ? 'não medido — nenhum caso com foto e chave de IA'
          : `${fmt(resumo.erroMedioGramasPct, 2)}%   (limite ${limites.erroGramasPct}%)`
      }`,
    );
    console.log(
      `Acerto de alimento na base: ${fmt(acertoDeAlimento * 100, 1)}%   (mínimo ${limites.acertoDeAlimentoMin * 100}%)`,
    );
    console.log(`Itens sem correspondência:  ${resumo.itensSemBase}`);
  }

  const reprovou =
    erroKcal > limites.erroKcalPct ||
    acertoDeAlimento < limites.acertoDeAlimentoMin ||
    (resumo.erroMedioGramasPct !== null && resumo.erroMedioGramasPct > limites.erroGramasPct);

  if (reprovou) {
    console.error('\nREPROVADO: a medição passou de algum limite de eval/casos.json.');
    process.exitCode = 1;
  } else if (!comoJson) {
    console.log('\nDentro dos limites.');
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
