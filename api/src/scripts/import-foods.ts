/**
 * Importa a base de alimentos.
 *
 *   npm run import:foods                       # a TACO 4a edicao completa
 *   npm run import:foods -- /caminho/taco.json # um arquivo especifico
 *
 * Sem argumento, importa os dois arquivos de `data/foods/`, nesta ordem:
 *   1. `complementos.json`    — 7 alimentos do dia a dia que a 4ª edição não
 *      traz com valor utilizável (macarrão cozido, leite líquido, muçarela,
 *      tilápia, grão-de-bico cozido, tapioca). Ver docs/DECISOES.md §25.
 *   2. `taco-4a-edicao.json`  — a tabela OFICIAL inteira, gerada da planilha
 *      do NEPA/UNICAMP por `scripts/taco/converter-planilha.py`. Vem depois
 *      de propósito: onde os dois descrevem o mesmo alimento, o valor oficial
 *      prevalece.
 *
 * Fonte, conforme a licença exige (reprodução permitida desde que citada):
 *   NEPA-UNICAMP. Tabela brasileira de composição de alimentos. 4. ed. rev. e
 *   ampl. Campinas: NEPA-UNICAMP, 2011.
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
import { pathToFileURL } from 'node:url';
import { upsertFoods, type FoodInput } from '../data/foods.js';
import { openDatabase, runMigrations } from '../db/index.js';

const PASTA = path.resolve(process.cwd(), 'data/foods');
export const ARQUIVOS_PADRAO = [
  path.join(PASTA, 'complementos.json'),
  path.join(PASTA, 'taco-4a-edicao.json'),
];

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

export function parseFile(file: string): RawFood[] {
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

export function validate(raw: RawFood, index: number): FoodInput {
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
  const files = process.argv.length > 2
    ? process.argv.slice(2).map((arg) => path.resolve(arg))
    : ARQUIVOS_PADRAO;

  const db = await openDatabase();
  try {
    await runMigrations(db);
    let gravados = 0;
    for (const file of files) {
      console.log(`Lendo ${file}`);
      const foods = parseFile(file).map(validate);

      // Nome repetido DENTRO do mesmo arquivo é erro de geração: como
      // (source, name) é a chave do upsert, a segunda linha sobrescreveria a
      // primeira sem avisar, e ninguém descobriria qual valor ficou.
      const names = new Set<string>();
      for (const food of foods) {
        const key = `${food.source}|${food.name.toLowerCase()}`;
        if (names.has(key)) throw new Error(`Alimento repetido no arquivo: ${food.name}`);
        names.add(key);
      }

      gravados += await upsertFoods(db, foods);
    }

    const total = await db.get<{ total: number }>('SELECT COUNT(*)::int AS total FROM foods');
    console.log(`\n${gravados} alimentos gravados. A base tem agora ${total?.total ?? 0}.`);
    console.log(
      'Fonte: NEPA-UNICAMP. Tabela brasileira de composição de alimentos.\n' +
        '4. ed. rev. e ampl. Campinas: NEPA-UNICAMP, 2011.',
    );
  } finally {
    await db.close();
  }
}

/**
 * Só roda quando ESTE arquivo é o ponto de entrada. Sem o guarda, `npm run
 * eval` — que reaproveita a leitura e a validação daqui — dispararia uma
 * importação inteira de alimentos só por importar o módulo.
 */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
