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
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOMENTE = process.argv.slice(2).filter((a) => !a.startsWith('-'));

/** Uma etapa que não derruba a corrida: `tolerante` só avisa, não reprova. */
const ETAPAS = [
  { nome: 'api:testes', pasta: 'api', cmd: 'npm', args: ['test', '--', '--run'] },
  { nome: 'api:tipos', pasta: 'api', cmd: 'npm', args: ['run', 'typecheck'] },
  { nome: 'app:tipos', pasta: 'app', cmd: 'npx', args: ['tsc', '--noEmit'] },
  { nome: 'app:lint', pasta: 'app', cmd: 'npx', args: ['eslint', '.'] },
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
    const filho = spawn(etapa.cmd, etapa.args, { cwd: pasta, shell: true });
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
