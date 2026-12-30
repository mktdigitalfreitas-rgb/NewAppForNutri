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

const MIGRACOES_VAZIAS = `// Gerado por scripts/empacotar-para-supabase.mjs.
// O esquema já está no banco e RUN_MIGRATIONS fica desligado na função, então
// o SQL não precisa viajar dentro do pacote.
export const MIGRATIONS = [];
export function loadMigrations() {
  throw new Error('As migrações não acompanham o pacote publicado.');
}
`;

await rm(TRABALHO, { recursive: true, force: true });
await cp(path.join(RAIZ, 'src'), path.join(TRABALHO, 'src'), { recursive: true });
await writeFile(path.join(TRABALHO, 'src', 'db', 'migrations.ts'), MIGRACOES_VAZIAS);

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
console.log(`${SAIDA} pronto — ${trocas} endereços escritos, nenhum nome nu`);
