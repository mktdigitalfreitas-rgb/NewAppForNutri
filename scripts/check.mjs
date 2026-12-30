#!/usr/bin/env node
/**
 * A régua do projeto. Roda tudo que dá para rodar sem aparelho e imprime um
 * quadro objetivo. É isto que o fiscal executa em cada portão, e ninguém
 * entrega com uma linha vermelha.
 *
 * Cada etapa é independente: uma falha não interrompe as seguintes, porque
 * saber que três coisas quebraram vale mais do que descobrir uma por vez.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOMENTE = process.argv.slice(2).filter((a) => !a.startsWith('-'));

/**
 * A semente roda num banco DESCARTÁVEL.
 *
 * Com DATABASE_URL vazia a API sobe um Postgres embutido (PGlite) em
 * LOCAL_DB_DIR; apontando essa pasta para um diretório temporário, `npm run
 * seed` é exercitado de verdade — migrações, inserções, 30 dias de histórico —
 * sem encostar no `.banco-local` de quem está desenvolvendo e, muito menos, no
 * Supabase. A pasta é apagada no fim, dê certo ou dê errado.
 */
const pastaDaSemente = mkdtempSync(join(tmpdir(), 'nutriapp-semente-'));
const pastaDoEval = mkdtempSync(join(tmpdir(), 'nutriapp-eval-'));

/** Uma etapa que não derruba a corrida: `tolerante` só avisa, não reprova. */
const ETAPAS = [
  { nome: 'api:testes', pasta: 'api', cmd: 'npm', args: ['test', '--', '--run'] },
  { nome: 'api:tipos', pasta: 'api', cmd: 'npm', args: ['run', 'typecheck'] },
  // A compilação de produção usa outro tsconfig que o typecheck: é o que de
  // fato vai para a função do Supabase, e já quebrou sem o typecheck acusar.
  { nome: 'api:build', pasta: 'api', cmd: 'npm', args: ['run', 'build'] },
  /**
   * A FUNÇÃO DE BORDA (`api/supabase/functions/nutriapp/index.ts`) ficava fora
   * da régua: o `api/tsconfig.json` cobre só `src`, `test` e `eval`. E é ela
   * que apaga os cinco cabeçalhos de endereço (achado M3) e que escreve o
   * `x-correlacao` por cima do que o cliente mandou (achado B3) — defeitos que
   * não fazem nada falhar quando quebram. O `tsconfig.edge.json` declara o
   * pedaço de Deno que falta e aponta cada `npm:pacote@versao` para o
   * `node_modules`; a fumaça roda a função de verdade contra dublês.
   */
  { nome: 'borda:tipos', pasta: 'api', cmd: 'npm', args: ['run', 'typecheck:borda'] },
  { nome: 'borda:fumaca', pasta: 'api', cmd: 'npm', args: ['run', 'test:borda'] },
  {
    nome: 'api:semente',
    pasta: 'api',
    cmd: 'npm',
    args: ['run', 'seed'],
    ambiente: {
      NODE_ENV: 'development',
      DATABASE_URL: '',
      LOCAL_DB_DIR: pastaDaSemente,
    },
  },
  /**
   * A medição da análise de foto (PRD §2.4). Roda num banco descartável, como
   * a semente: o script importa a base de alimentos sozinho quando ela está
   * vazia, então mede a TACO que está versionada aqui, não a do banco de quem
   * desenvolve. Reprova quando passa dos limites de `api/eval/casos.json`.
   */
  {
    nome: 'api:eval',
    pasta: 'api',
    cmd: 'npm',
    args: ['run', 'eval'],
    ambiente: { NODE_ENV: 'development', DATABASE_URL: '', LOCAL_DB_DIR: pastaDoEval },
  },
  // Os testes do app cobrem a lógica pura (ver `app/vitest.config.ts`): as
  // regras de gramas, de troca de senha e de acesso a tela protegida — as
  // três que o testador derrubou na rodada 3.
  { nome: 'app:testes', pasta: 'app', cmd: 'npm', args: ['test'] },
  { nome: 'app:tipos', pasta: 'app', cmd: 'npx', args: ['tsc', '--noEmit'] },
  { nome: 'app:lint', pasta: 'app', cmd: 'npx', args: ['eslint', '.'] },
  // Critério de aceite 6 da spec 01: nenhum número e nenhuma cobrança no
  // texto que vai para a tela de bloqueio.
  {
    nome: 'app:textos',
    pasta: '.',
    cmd: 'node',
    args: ['scripts/verifica-textos-de-lembrete.mjs'],
  },
  // As mensagens automáticas vão para a caixa hoje e para a tela de bloqueio
  // quando houver push: nunca caloria, nunca peso, nunca cobrança.
  {
    nome: 'api:automacoes',
    pasta: '.',
    cmd: 'node',
    args: ['scripts/verifica-automacoes.mjs'],
  },
  // O white-label do PRD §5 mora em `app/src/tema/marca.ts`; o `app.json`
  // repete alguns valores porque JSON não importa TypeScript. Esta etapa
  // impede que os dois divirjam de novo.
  { nome: 'app:marca', pasta: '.', cmd: 'node', args: ['scripts/verifica-marca.mjs'] },
  // O grupo do alimento é rótulo que o paciente lê na busca de `registrar`.
  // 62% da base já saiu com "Número do" por um erro do conversor (R16).
  // `docs/API.md` sai do código. Rota nova sem documento vira linha vermelha.
  {
    nome: 'api:documento',
    pasta: '.',
    cmd: 'node',
    args: ['scripts/gerar-api-md.mjs', '--conferir'],
  },
  {
    nome: 'api:alimentos',
    pasta: '.',
    cmd: 'node',
    args: ['scripts/verifica-base-de-alimentos.mjs'],
  },
  // O servidor de atualizações pelo ar (spec `servidor-de-atualizacoes.md`).
  // O hash errado faz o app descartar a atualização EM SILÊNCIO e o 500 no
  // lugar do 204 o faz tentar de novo em laço: nenhum dos dois aparece sem
  // teste, então os dois são conferidos aqui.
  {
    nome: 'atualizacoes:testes',
    pasta: '.',
    cmd: 'node',
    args: ['scripts/verifica-atualizacoes.mjs'],
  },
  // O miolo da função (manifesto.ts) é TypeScript e roda em dois runtimes;
  // o tsc do api/ é o único instalado aqui.
  {
    nome: 'atualizacoes:tipos',
    pasta: 'api',
    cmd: 'npx',
    args: ['tsc', '-p', '../supabase'],
  },
  // O endereço do servidor e o CERTIFICADO de assinatura ficam gravados dentro
  // do APK e não podem ser trocados pelo ar: endereço errado custa uma
  // reinstalação em todos os aparelhos, certificado errado faz o aparelho
  // recusar toda atualização sem mensagem nenhuma. Esta etapa chama as mesmas
  // funções que o `expo prebuild` chama e confere o que ficaria no APK.
  {
    nome: 'atualizacoes:apk',
    pasta: '.',
    cmd: 'node',
    args: ['scripts/verifica-assinatura-no-apk.mjs'],
  },
  { nome: 'app:expo-doctor', pasta: 'app', cmd: 'npx', args: ['expo-doctor'], tolerante: true },
  { nome: 'api:auditoria', pasta: 'api', cmd: 'npm', args: ['audit', '--omit=dev'], tolerante: true },
  { nome: 'app:auditoria', pasta: 'app', cmd: 'npm', args: ['audit', '--omit=dev'], tolerante: true },
];

function rodar(etapa) {
  return new Promise((resolve) => {
    const pasta = join(RAIZ, etapa.pasta);
    if (!existsSync(pasta)) {
      resolve({ ...etapa, codigo: null, saida: 'pasta ausente', pulada: true });
      return;
    }
    const inicio = Date.now();
    const filho = spawn(etapa.cmd, etapa.args, {
      cwd: pasta,
      shell: true,
      env: { ...process.env, ...(etapa.ambiente ?? {}) },
    });
    let saida = '';
    filho.stdout.on('data', (d) => (saida += d));
    filho.stderr.on('data', (d) => (saida += d));
    filho.on('close', (codigo) => {
      resolve({ ...etapa, codigo, saida, segundos: Math.round((Date.now() - inicio) / 1000) });
    });
  });
}

const alvos = SOMENTE.length ? ETAPAS.filter((e) => SOMENTE.includes(e.nome)) : ETAPAS;
const resultados = [];

for (const etapa of alvos) {
  process.stdout.write(`· ${etapa.nome} ... `);
  const r = await rodar(etapa);
  resultados.push(r);
  if (r.pulada) process.stdout.write('pulada\n');
  else if (r.codigo === 0) process.stdout.write(`ok (${r.segundos}s)\n`);
  else process.stdout.write(`${r.tolerante ? 'AVISO' : 'FALHOU'} (${r.segundos}s)\n`);
}

rmSync(pastaDaSemente, { recursive: true, force: true });
rmSync(pastaDoEval, { recursive: true, force: true });

console.log('\n' + '='.repeat(62));
console.log('QUADRO DO npm run check');
console.log('='.repeat(62));
for (const r of resultados) {
  const marca = r.pulada ? '  —  ' : r.codigo === 0 ? '  ok ' : r.tolerante ? ' aviso' : ' FALHA';
  console.log(`${marca}  ${r.nome.padEnd(18)} ${r.pulada ? '' : r.segundos + 's'}`);
}

const falhas = resultados.filter((r) => !r.pulada && r.codigo !== 0 && !r.tolerante);
const avisos = resultados.filter((r) => !r.pulada && r.codigo !== 0 && r.tolerante);

for (const r of [...falhas, ...avisos]) {
  console.log('\n' + '-'.repeat(62));
  console.log(`${falhas.includes(r) ? 'FALHA' : 'aviso'} em ${r.nome}:`);
  console.log(r.saida.split('\n').slice(-25).join('\n').trim());
}

console.log('\n' + '='.repeat(62));
if (falhas.length === 0) {
  console.log(`VERDE${avisos.length ? ` (com ${avisos.length} aviso(s))` : ''}`);
  process.exit(0);
}
console.log(`VERMELHO: ${falhas.length} etapa(s) falharam`);
process.exit(1);
