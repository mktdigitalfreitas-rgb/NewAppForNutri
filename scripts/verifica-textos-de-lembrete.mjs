#!/usr/bin/env node
/**
 * Critério de aceite 6 da spec 01, como teste automatizado:
 *
 *   "Nenhum texto de notificação do app contém dígito seguido de 'kcal',
 *    'g' de macro ou 'kg' (teste automatizado sobre o catálogo de textos)."
 *
 * Por que isto é um script e não um teste de unidade: o pacote `app/` não tem
 * runner de teste (o projeto testa a API com vitest, e instalar um segundo
 * runner só para três asserções de texto seria dependência nova sem ganho).
 * O script entra no `npm run check`, que é a régua de todo mundo.
 *
 * Por que a regra importa: a notificação aparece na tela de bloqueio, onde
 * outras pessoas veem. Vale para TODO paciente, não só para quem tem a chave
 * `show_calories` desligada.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGO = join(RAIZ, 'app', 'src', 'i18n', 'pt-BR.ts');

const fonte = readFileSync(CATALOGO, 'utf8');

/** O bloco `notificacao: { ... }` dentro de `lembretes`. */
const bloco = /notificacao:\s*\{([\s\S]*?)\n    \},/.exec(fonte);
if (!bloco) {
  console.error(
    'Não achei o bloco `lembretes.notificacao` em app/src/i18n/pt-BR.ts.\n' +
      'Se ele foi renomeado, atualize este script — não apague a verificação.',
  );
  process.exit(1);
}

const textos = [...bloco[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]);

if (textos.length === 0) {
  console.error('O bloco `lembretes.notificacao` está vazio: nada a verificar é suspeito.');
  process.exit(1);
}

const PROIBIDOS = [
  { nome: 'número seguido de kcal', regex: /\d\s*kcal/i },
  { nome: 'número seguido de kg', regex: /\d\s*kg/i },
  { nome: 'grama de macro', regex: /\d\s*g\b/i },
  { nome: 'qualquer dígito', regex: /\d/ },
  { nome: 'tom de cobrança', regex: /você não registrou|está atrasad|faltam |voce nao registrou/i },
];

const problemas = [];
for (const texto of textos) {
  for (const proibido of PROIBIDOS) {
    if (proibido.regex.test(texto)) {
      problemas.push(`  ${proibido.nome}: ${JSON.stringify(texto)}`);
    }
  }
}

if (problemas.length > 0) {
  console.error('Texto de notificação fora da regra da spec 01:');
  console.error(problemas.join('\n'));
  console.error(
    '\nNotificação aparece na tela de bloqueio. Sem número de kcal, macro ou peso,\n' +
      'e sem tom de cobrança — para todo paciente, não só para quem desligou a chave.',
  );
  process.exit(1);
}

console.log(`ok: ${textos.length} textos de notificação dentro da regra da spec 01`);
