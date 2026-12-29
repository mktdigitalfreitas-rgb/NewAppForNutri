#!/usr/bin/env node
/**
 * A marca mora em `app/src/tema/marca.ts`. O `app.json` repete alguns desses
 * valores porque um JSON de configuração nativa não importa TypeScript — e
 * repetição que ninguém confere é repetição que, um dia, diverge.
 *
 * Foi o que aconteceu: o fiscal pegou `backgroundColor` em `#FFFFFF` enquanto
 * o tema claro usava `#F4F7F5`, e o app piscava branco antes da primeira
 * pintura. Este script transforma "lembre-se de mudar os dois" numa linha
 * vermelha do `npm run check`.
 *
 * Quando o nutricionista trocar a marca: edite `marca.ts`, rode
 * `python3 app/assets/marca/gerar_icones.py`, ajuste o `app.json` e rode
 * `npm run check` até esta etapa ficar verde.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Lê um literal de string do módulo de tema sem executar TypeScript. */
function literal(arquivo, campo) {
  const fonte = readFileSync(join(RAIZ, arquivo), 'utf8');
  const achado = new RegExp(`\\b${campo}:\\s*'([^']*)'`).exec(fonte);
  if (!achado) throw new Error(`Não achei ${campo} em ${arquivo}.`);
  return achado[1];
}

const marca = {
  nome: literal('app/src/tema/marca.ts', 'nome'),
  descricao: literal('app/src/tema/marca.ts', 'descricao'),
  corPrincipal: literal('app/src/tema/marca.ts', 'corPrincipal'),
};
// O fundo do tema claro é `paleta.bruma`, e é ele que o splash e o
// `backgroundColor` nativo têm de repetir: senão o app pisca branco antes da
// primeira pintura.
const fundoClaro = literal('app/src/tema/cores.ts', 'bruma');

const config = JSON.parse(readFileSync(join(RAIZ, 'app/app.json'), 'utf8')).expo;
const plugins = Object.fromEntries(
  config.plugins.filter(Array.isArray).map(([nome, opcoes]) => [nome, opcoes]),
);
const splash = plugins['expo-splash-screen'] ?? {};
const notificacoes = plugins['expo-notifications'] ?? {};

const conferencias = [
  ['expo.name', config.name, marca.nome],
  ['expo.web.description', config.web?.description, marca.descricao],
  ['expo.web.themeColor', config.web?.themeColor, marca.corPrincipal],
  ['expo.android.adaptiveIcon.backgroundColor', config.android?.adaptiveIcon?.backgroundColor, marca.corPrincipal],
  ['plugin expo-notifications.color', notificacoes.color, marca.corPrincipal],
  ['expo.backgroundColor', config.backgroundColor, fundoClaro],
  ['plugin expo-splash-screen.backgroundColor', splash.backgroundColor, fundoClaro],
  ['expo.web.splash.backgroundColor', config.web?.splash?.backgroundColor, fundoClaro],
];

const erros = conferencias
  .filter(([, encontrado, esperado]) => encontrado !== esperado)
  .map(([onde, encontrado, esperado]) => `  ${onde}: está "${encontrado}", devia ser "${esperado}"`);

if (erros.length > 0) {
  console.error('app.json fora de sincronia com app/src/tema/:');
  console.error(erros.join('\n'));
  process.exit(1);
}

console.log(`app.json em sincronia com a marca (${conferencias.length} valores conferidos).`);
