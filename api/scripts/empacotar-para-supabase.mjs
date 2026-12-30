/**
 * Monta o pacote da API que a função do Supabase carrega em tempo de
 * execução, em `supabase/functions/nutriapp/index.ts`.
 *
 * Por que existe um pacote em vez do código normal: a função é implantada
 * colando o conteúdo dos arquivos numa chamada de API, e os 30 e poucos
 * arquivos de `src/` não cabem lá. Então tudo vira um módulo só, e esse
 * módulo é guardado no Storage do projeto, de onde a função o busca.
 *
 * Duas coisas acontecem aqui que não são óbvias:
 *
 *  1. As migrações são substituídas por um esboço vazio. O esquema já está
 *     aplicado no banco e `RUN_MIGRATIONS` fica desligado lá, então os 16 KB
 *     de SQL embutido não têm por que viajar junto.
 *
 *  2. Cada biblioteca ganha o endereço completo (`npm:fastify@5.12.8` em vez
 *     de `fastify`). O módulo é carregado por uma URL `data:`, e uma URL
 *     dessas não tem mapa de importações: um nome nu não resolve. A primeira
 *     versão deste script só trocava `from"x"` e `import("x")`, e um único
 *     `import"@fastify/jwt"` de efeito colateral, esquecido, derrubava a
 *     função inteira na partida.
 *
 * Uso:  node scripts/empacotar-para-supabase.mjs
 * Saída: dist-supabase/api-bundle.mjs
 */
import { build } from 'esbuild';
import { mkdir, readFile, writeFile, cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TRABALHO = path.join(RAIZ, '.pacote-supabase');
const SAIDA = path.join(RAIZ, 'dist-supabase', 'api-bundle.mjs');

/** Versões lidas do package.json: o endereço precisa casar com o instalado. */
async function versoes() {
  const pacote = JSON.parse(await readFile(path.join(RAIZ, 'package.json'), 'utf8'));
  return { ...pacote.dependencies, '@electric-sql/pglite': pacote.devDependencies['@electric-sql/pglite'] };
}

/**
 * O esboço que substitui o SQL — mas NUNCA os números das versões.
 *
 * Foi exatamente isto que mentiu em produção: o esboço antigo deixava
 * `MIGRATIONS = []` e nada mais, e `conferirEsquema()` pedia a lista de
 * versões a `loadMigrations()`, que com a lista vazia LANÇA. O `/health`
 * respondia `{"ok":false,"database":"erro"}` com o banco são e todas as
 * outras rotas atendendo normalmente, porque nenhuma outra rota chama
 * `conferirEsquema()`. Ver `test/pacote-da-funcao.test.ts`, que agora carrega
 * o pacote de verdade e exige um `/health` verde dele.
 *
 * Então o SQL fica para trás (16 KB que não servem a nada lá, com
 * `RUN_MIGRATIONS=false`) e os NÚMEROS vão junto, lidos do arquivo de
 * verdade.
 */
function migracoesSemSql(versoes) {
  return `// Gerado por scripts/empacotar-para-supabase.mjs.
// O esquema já está no banco e RUN_MIGRATIONS fica desligado na função, então
// o SQL não precisa viajar dentro do pacote. Os NÚMEROS das versões vão —
// sem eles o /health não sabe dizer se o banco serve este código, e foi assim
// que ele passou a responder "database: erro" com o banco perfeitamente são.
export const MIGRATIONS = [];
export const VERSOES_EXIGIDAS = ${JSON.stringify(versoes)};
export function loadMigrations() {
  throw new Error('As migrações não acompanham o pacote publicado.');
}
`;
}

/** Os números das versões, lidos do arquivo de verdade sem executá-lo. */
async function versoesDasMigracoes() {
  const fonte = await readFile(path.join(RAIZ, 'src', 'db', 'migrations.ts'), 'utf8');
  const versoes = [...fonte.matchAll(/^\s{4}version:\s*(\d+),/gm)].map((m) => Number(m[1]));
  if (versoes.length === 0) {
    throw new Error('não achei nenhuma `version:` em src/db/migrations.ts — o esboço mentiria');
  }
  return [...new Set(versoes)].sort((a, b) => a - b);
}

await rm(TRABALHO, { recursive: true, force: true });
await cp(path.join(RAIZ, 'src'), path.join(TRABALHO, 'src'), { recursive: true });
const versoesExigidas = await versoesDasMigracoes();
await writeFile(
  path.join(TRABALHO, 'src', 'db', 'migrations.ts'),
  migracoesSemSql(versoesExigidas),
);

await mkdir(path.dirname(SAIDA), { recursive: true });
await build({
  entryPoints: [path.join(TRABALHO, 'src', 'app.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  minify: true,
  packages: 'external',
  outfile: SAIDA,
  /**
   * `Buffer` NÃO é global no runtime da função (o Deno expõe `process`, mas
   * não `Buffer`), e o pacote inteiro vira um módulo só carregado por uma URL
   * `data:` — ou seja, "código próprio", sem os globais que o Deno injeta em
   * pacote npm. Sem esta linha, toda leitura e escrita de foto morria com
   * `Buffer is not defined`: `GET /photos/:arquivo` respondia 500 justamente
   * quando a foto EXISTIA no balde, e o envio de foto também quebrava.
   *
   * Como o pacote é um módulo ESM único, um `import` no topo dá a TODO o
   * código de dentro o mesmo `Buffer` — inclusive aos arquivos que o usam
   * como global.
   */
  banner: { js: "import { Buffer } from 'node:buffer';" },
});

const lista = await versoes();
let codigo = await readFile(SAIDA, 'utf8');
let trocas = 0;
// As três formas que o esbuild emite: `from"x"`, `import"x"` (efeito
// colateral) e `import("x")`.
codigo = codigo.replace(/\b(from|import)(\(?)"([^"]+)"/g, (todo, palavra, paren, nome) => {
  const versao = lista[nome];
  if (!versao) return todo;
  trocas += 1;
  return `${palavra}${paren}"npm:${nome}@${versao.replace(/^[^\d]*/, '')}"`;
});
await writeFile(SAIDA, codigo);

const nus = [...codigo.matchAll(/\b(?:from|import)\(?"([^"]+)"/g)]
  .map((m) => m[1])
  .filter((nome) => !nome.startsWith('npm:') && !nome.startsWith('node:'));
if (nus.length > 0) {
  throw new Error(`sobraram nomes sem endereço, a função não vai subir: ${[...new Set(nus)].join(', ')}`);
}

await rm(TRABALHO, { recursive: true, force: true });
console.log(
  `${SAIDA} pronto — ${trocas} endereços escritos, nenhum nome nu, ` +
    `esquema exigido até a ${versoesExigidas[versoesExigidas.length - 1]}`,
);
