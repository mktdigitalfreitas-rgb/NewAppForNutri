#!/usr/bin/env node
/**
 * A base TACO vai para a tela do paciente: `registrar.tsx` imprime
 * "Frango, peito, sem pele, grelhado · Carnes e derivados". O grupo é rótulo
 * que o paciente lê, não metadado de bastidor.
 *
 * O fiscal pegou 363 dos 590 alimentos (62%) com `groupName = "Número do"`:
 * o conversor leu a faixa de cabeçalho, que a planilha repete a cada página,
 * como se fosse linha de grupo. Corrigido em
 * `api/scripts/taco/converter-planilha.py`, mas o conversor só roda quando
 * alguém tem a planilha em mãos — e o que vai para o banco é o JSON.
 *
 * Esta etapa confere o JSON versionado, que é o que o `import:foods` grava:
 * conta, não amostra. Rótulo fora dos 15 grupos oficiais reprova o `check`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Os 15 grupos da 4ª edição revista e ampliada (NEPA/UNICAMP, 2011). */
const GRUPOS = new Set([
  'Cereais e derivados',
  'Verduras, hortaliças e derivados',
  'Frutas e derivados',
  'Gorduras e óleos',
  'Pescados e frutos do mar',
  'Carnes e derivados',
  'Leite e derivados',
  'Bebidas (alcoólicas e não alcoólicas)',
  'Ovos e derivados',
  'Produtos açucarados',
  'Miscelâneas',
  'Outros alimentos industrializados',
  'Alimentos preparados',
  'Leguminosas e derivados',
  'Nozes e sementes',
]);

const ARQUIVOS = ['api/data/foods/taco-4a-edicao.json', 'api/data/foods/complementos.json'];

let total = 0;
let semGrupo = 0;
const ruins = [];
const porGrupo = new Map();

for (const arquivo of ARQUIVOS) {
  const { alimentos } = JSON.parse(readFileSync(join(RAIZ, arquivo), 'utf8'));
  for (const alimento of alimentos) {
    total += 1;
    const grupo = (alimento.groupName ?? '').trim();
    // Campo vazio é aceitável: a tela omite o " · ". Rótulo errado, não.
    if (!grupo) {
      semGrupo += 1;
      continue;
    }
    porGrupo.set(grupo, (porGrupo.get(grupo) ?? 0) + 1);
    if (!GRUPOS.has(grupo)) ruins.push(`${arquivo}: ${alimento.name} → ${JSON.stringify(grupo)}`);
    // Nutriente negativo ou energia ausente viraria conselho errado na tela.
    for (const campo of ['kcal', 'proteinG', 'carbG', 'fatG']) {
      const valor = alimento[campo];
      if (typeof valor !== 'number' || Number.isNaN(valor) || valor < 0) {
        ruins.push(`${arquivo}: ${alimento.name} → ${campo} = ${JSON.stringify(valor)}`);
      }
    }
  }
}

for (const [grupo, quantos] of [...porGrupo].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(quantos).padStart(4)}  ${grupo}`);
}
console.log(`com grupo oficial: ${total - ruins.length - semGrupo}/${total}` + (semGrupo ? ` (${semGrupo} sem grupo, campo vazio)` : ''));

if (ruins.length > 0) {
  console.error(`\n${ruins.length} problema(s) na base de alimentos:`);
  for (const r of ruins.slice(0, 20)) console.error(`  - ${r}`);
  process.exit(1);
}
