/**
 * Importa a base de alimentos.
 *
 *   npm run import:foods                       # usa data/foods/taco-subset.json
 *   npm run import:foods -- /caminho/taco.json # usa a tabela oficial baixada
 *
 * Aceita dois formatos: `{ "alimentos": [...] }` (o nosso) ou um array direto.
 * Cada alimento é identificado por (source, name), então rodar duas vezes
 * atualiza em vez de duplicar — é seguro repetir depois de corrigir um valor.
 *
 * A validação aqui não é zelo excessivo: um valor errado na base vira um
 * número errado na tela de um paciente, e ninguém vai desconfiar dele.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { upsertFoods, type FoodInput } from '../data/foods.js';
import { openDatabase, runMigrations } from '../db/index.js';

const DEFAULT_FILE = path.resolve(process.cwd(), 'data/foods/taco-subset.json');

interface RawFood {
  source?: string;
  sourceCode?: string | null;
  name?: string;
  groupName?: string | null;
  kcal?: number;
  proteinG?: number;
  carbG?: number;
  fatG?: number;
  fiberG?: number | null;
  synonyms?: string[];
}

function parseFile(file: string): RawFood[] {
  const content = readFileSync(file, 'utf8');
  const parsed: unknown = JSON.parse(content);
  if (Array.isArray(parsed)) return parsed as RawFood[];
  if (parsed && typeof parsed === 'object') {
    const list = (parsed as { alimentos?: unknown; foods?: unknown }).alimentos
      ?? (parsed as { foods?: unknown }).foods;
    if (Array.isArray(list)) return list as RawFood[];
  }
  throw new Error(
    'Formato não reconhecido. Esperava { "alimentos": [...] } ou um array de alimentos.',
  );
}

function validate(raw: RawFood, index: number): FoodInput {
  const where = `alimento #${index + 1}${raw.name ? ` ("${raw.name}")` : ''}`;
  const num = (value: unknown, field: string, max: number): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
      throw new Error(`${where}: ${field} precisa ser um número entre 0 e ${max}.`);
    }
    return value;
  };

  if (typeof raw.name !== 'string' || raw.name.trim().length < 2) {
    throw new Error(`${where}: nome ausente ou muito curto.`);
  }
  const source = raw.source ?? 'taco';
  if (source !== 'taco' && source !== 'tbca') {
    throw new Error(`${where}: fonte precisa ser "taco" ou "tbca".`);
  }

  const kcal = num(raw.kcal, 'kcal', 950);
  const proteinG = num(raw.proteinG, 'proteinG', 100);
  const carbG = num(raw.carbG, 'carbG', 100);
  const fatG = num(raw.fatG, 'fatG', 100);

  /**
   * Conferência cruzada: 4 kcal por grama de proteína e carboidrato, 9 por
   * grama de gordura. Divergir não é erro por si — a TACO conta a fibra
   * dentro do carboidrato (fibra rende ~2 kcal/g, não 4), e bebida alcoólica
   * tem álcool, que não entra em nenhum dos três. Então isto AVISA, não
   * recusa: um dígito trocado aparece aqui, e quem importou decide.
   */
  const estimated = proteinG * 4 + carbG * 4 + fatG * 9;
  if (kcal > 0 && Math.abs(estimated - kcal) / kcal > 0.3) {
    console.warn(
      `  aviso: ${raw.name} declara ${kcal} kcal, mas os macros somam ~${Math.round(estimated)}. ` +
        'Confira (fibra e álcool explicam parte da diferença).',
    );
  }

  return {
    source,
    sourceCode: raw.sourceCode ?? null,
    name: raw.name.trim(),
    groupName: raw.groupName ?? null,
    kcal,
    proteinG,
    carbG,
    fatG,
    fiberG: raw.fiberG ?? null,
    synonyms: Array.isArray(raw.synonyms) ? raw.synonyms.filter((s) => typeof s === 'string') : [],
  };
}

async function main(): Promise<void> {
  const file = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_FILE;
  console.log(`Lendo ${file}`);

  const raw = parseFile(file);
  const foods = raw.map(validate);
  const names = new Set<string>();
  for (const food of foods) {
    const key = `${food.source}|${food.name.toLowerCase()}`;
    if (names.has(key)) throw new Error(`Alimento repetido no arquivo: ${food.name}`);
    names.add(key);
  }

  const db = await openDatabase();
  try {
    await runMigrations(db);
    const written = await upsertFoods(db, foods);
    const total = await db.get<{ total: number }>('SELECT COUNT(*)::int AS total FROM foods');
    console.log(`${written} alimentos gravados. A base tem agora ${total?.total ?? 0}.`);
    if (file === DEFAULT_FILE) {
      console.log(
        '\nAtenção: este é o subconjunto de partida, não a TACO completa.\n' +
          'Antes de usar com pacientes, baixe a tabela oficial em\n' +
          'https://www.nepa.unicamp.br/taco/ e rode:\n' +
          '  npm run import:foods -- caminho/do/arquivo.json',
      );
    }
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
