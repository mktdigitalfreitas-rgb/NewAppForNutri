#!/usr/bin/env node
/**
 * As mensagens automáticas, sob a mesma régua dos lembretes.
 *
 * Por que: hoje elas chegam na caixa de mensagens do app. Amanhã, quando
 * houver envio por push (falta a conta Expo), o mesmo texto aparece na TELA
 * DE BLOQUEIO, onde quem estiver perto lê. E o dono pediu, com todas as
 * letras: conteúdo neutro, nunca caloria, nunca peso.
 *
 * Então a regra vale desde já, antes de o push existir — depois seria tarde,
 * porque ninguém revisa texto antigo ao ligar um canal novo.
 *
 * Vale também a regra de tom: automação que cobra chega no pior dia da
 * pessoa. Ver `api/src/automations/textos.ts`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARQUIVO = join(RAIZ, 'api', 'src', 'automations', 'textos.ts');

const fonte = readFileSync(ARQUIVO, 'utf8');

// Os comentários saem primeiro: eles explicam a regra e, naturalmente, citam
// o que a regra proíbe ("nunca caloria", "automatic = 1"). Sem tirá-los, o
// script reprovaria a própria documentação dele.
const semComentarios = fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// Dois formatos, e os DOIS importam. A primeira versão deste script lia só
// aspas simples, deu "13 textos conferidos" e deixou passar um `300 kcal`
// colado de propósito num template — porque os textos que interessam são
// justamente os que interpolam, e esses usam crase. Pego na própria
// verificação do script; fica registrado para ninguém reduzir a regra de novo.
const aspas = [...semComentarios.matchAll(/'([^'\n\\]{12,})'/g)].map((m) => m[1]);
const crases = [...semComentarios.matchAll(/`([^`]{12,})`/g)]
  .map((m) => m[1])
  // O miolo de `${...}` é código, não texto: o valor interpolado é conferido
  // pela própria função que o produz (`semanaEmPalavras`, que está em aspas).
  .map((texto) => texto.replace(/\$\{[^}]*\}/g, ' '));
const textos = [...aspas, ...crases];

if (textos.length < 5) {
  console.error(
    `Achei só ${textos.length} texto(s) em api/src/automations/textos.ts.\n` +
      'Ou o arquivo mudou de forma, ou a verificação parou de ver o que devia.\n' +
      'Atualize este script — não apague a verificação.',
  );
  process.exit(1);
}

const PROIBIDOS = [
  { nome: 'número seguido de kcal', regex: /\d\s*kcal/i },
  { nome: 'número seguido de kg', regex: /\d\s*kg/i },
  { nome: 'grama de macro', regex: /\d\s*g\b/i },
  { nome: 'a palavra caloria', regex: /caloria/i },
  { nome: 'a palavra peso/quilo', regex: /\bpeso\b|\bquilo/i },
  { nome: 'qualquer dígito', regex: /\d/ },
  {
    nome: 'tom de cobrança',
    regex: /você não registrou|voce nao registrou|está atrasad|esta atrasad|faltam |você precisa|voce precisa|não esqueça|nao esqueca/i,
  },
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
  console.error(`${problemas.length} problema(s) nos textos das automações:`);
  for (const problema of problemas) console.error(problema);
  console.error(
    '\nEstes textos vão para a caixa de mensagens hoje e para a tela de bloqueio\n' +
      'amanhã. Número e cobrança não entram em nenhuma das duas.',
  );
  process.exit(1);
}

console.log(`${textos.length} texto(s) de automação conferido(s): sem número e sem cobrança.`);
