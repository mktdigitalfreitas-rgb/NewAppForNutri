/**
 * Teste de fumaça da FUNÇÃO DE BORDA (`supabase/functions/nutriapp/index.ts`).
 *
 * Por que em `node:test` e fora do vitest: este arquivo não é da API, é o
 * invólucro que roda no Supabase. Ele não é importável como está — fala
 * `npm:pacote@versao` e `Deno` —, então aqui ele é transpilado, tem os
 * especificadores reescritos para os pacotes do `node_modules` e roda contra
 * dublês: um `fetch` que responde pela configuração e pelo pacote da API, e
 * um "Fastify" de mentira que só anota o que recebeu.
 *
 * O que está sendo defendido, e por que vale o trabalho: é NESTE arquivo que
 * os cinco cabeçalhos de endereço são apagados (achado M3 de
 * docs/SEGURANCA.md) e que o `x-correlacao` é escrito DEPOIS do laço (achado
 * B3). Os dois falham em silêncio: um erro de digitação devolve ao atacante a
 * escolha do balde de limite de taxa e nada quebra. Até aqui nenhuma régua
 * olhava para este arquivo — o defeito do `Buffer` só apareceu em produção.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FONTE = path.join(RAIZ, 'supabase', 'functions', 'nutriapp', 'index.ts');
/**
 * A pasta fica DENTRO de `api/` de propósito: o módulo importa pacotes pelo
 * nome e a busca do Node sobe até `api/node_modules`. Numa pasta temporária
 * do sistema, nada resolveria.
 */
const PASTA = path.join(RAIZ, '.fumaca-da-borda');
const MODULO = path.join(PASTA, 'funcao.mjs');

/** O "pacote da API" que o dublê do Storage entrega. */
const PACOTE_FALSO = `
export async function buildApp() {
  return {
    addHook() {},
    ready: async () => {},
    db: { get: async () => ({ ok: 1 }) },
    inject: async (opcoes) => {
      globalThis.__injetado = opcoes;
      return { statusCode: 200, headers: { 'content-type': 'application/json' } };
    },
  };
}
`;

const CONFIGURACAO = [
  { key: 'jwt_secret', value: 'segredo-de-mentira' },
  { key: 'database_url', value: 'postgres://ninguem@exemplo/nada' },
  { key: 'cors_origin', value: 'https://exemplo.invalido' },
  { key: 'medir_partida', value: 'senha-da-medicao' },
];

let atender;
const fetchOriginal = globalThis.fetch;

before(async () => {
  const { outputFiles } = await build({
    entryPoints: [FONTE],
    bundle: false,
    format: 'esm',
    target: 'esnext',
    write: false,
    outfile: MODULO,
  });
  // `npm:fastify@5.12.8` → `fastify`: no Node quem resolve é o node_modules.
  const codigo = outputFiles[0].text.replace(/(["'])npm:(@?[^"'@]+(?:\/[^"'@]+)?)@[^"']+\1/g, '$1$2$1');
  await mkdir(PASTA, { recursive: true });
  await writeFile(MODULO, codigo);

  globalThis.Deno = {
    env: {
      get: (chave) =>
        ({
          SUPABASE_URL: 'https://exemplo.supabase.co',
          SUPABASE_SERVICE_ROLE_KEY: 'chave-de-mentira',
        })[chave],
    },
    serve: (manipulador) => {
      atender = manipulador;
    },
  };

  globalThis.fetch = async (entrada, opcoes) => {
    const endereco = new URL(typeof entrada === 'string' ? entrada : entrada.url);
    if (endereco.pathname.includes('/rest/v1/app_config')) {
      return new Response(JSON.stringify(CONFIGURACAO), {
        headers: { 'content-type': 'application/json' },
      });
    }
    if (endereco.pathname.includes('/storage/v1/object')) {
      return new Response(PACOTE_FALSO, { headers: { 'content-type': 'text/javascript' } });
    }
    throw new Error(`o teste não esperava esta chamada: ${endereco.href} ${opcoes?.method ?? ''}`);
  };

  await import(path.join('file://', MODULO));
  assert.ok(atender, 'a função não registrou o atendimento em Deno.serve');
});

after(async () => {
  globalThis.fetch = fetchOriginal;
  delete globalThis.Deno;
  await rm(PASTA, { recursive: true, force: true });
});

/** Um pedido com TODOS os cabeçalhos que um atacante tentaria plantar. */
function pedido(cabecalhosExtras = {}) {
  return new Request('https://exemplo.supabase.co/functions/v1/nutriapp/api/health', {
    headers: {
      'x-real-ip': '1.2.3.4',
      'cf-connecting-ip': '1.2.3.4',
      'true-client-ip': '1.2.3.4',
      'fastly-client-ip': '1.2.3.4',
      forwarded: 'for=1.2.3.4',
      'x-forwarded-for': '9.9.9.9',
      'x-correlacao': 'id-escolhido-pelo-cliente',
      ...cabecalhosExtras,
    },
  });
}

test('os cinco cabeçalhos de endereço não chegam à API (M3)', async () => {
  await atender(pedido());
  const recebidos = globalThis.__injetado.headers;
  for (const nome of ['x-real-ip', 'cf-connecting-ip', 'true-client-ip', 'fastly-client-ip', 'forwarded']) {
    assert.equal(recebidos[nome], undefined, `${nome} passou — o cliente escolheria o próprio IP`);
  }
});

test('o x-forwarded-for CONTINUA passando: é dele que sai o IP verdadeiro', async () => {
  await atender(pedido());
  assert.equal(globalThis.__injetado.headers['x-forwarded-for'], '9.9.9.9');
});

test('o x-correlacao é o nosso, não o que o cliente mandou (B3)', async () => {
  await atender(pedido());
  const id = globalThis.__injetado.headers['x-correlacao'];
  assert.notEqual(id, 'id-escolhido-pelo-cliente');
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});

test('content-length e transfer-encoding não são repassados', async () => {
  await atender(pedido({ 'content-length': '999', 'transfer-encoding': 'chunked' }));
  assert.equal(globalThis.__injetado.headers['content-length'], undefined);
  assert.equal(globalThis.__injetado.headers['transfer-encoding'], undefined);
});

test('o relatório de partida não sai para quem não trouxe a senha', async () => {
  const semSenha = await atender(pedido());
  assert.equal(semSenha.headers.get('x-partida'), null);
  const errada = await atender(pedido({ 'x-medir': 'chute-do-mesmo-tamanho' }));
  assert.equal(errada.headers.get('x-partida'), null);
});

test('com a senha certa, o relatório sai — e só com tempo de PARTIDA', async () => {
  const resposta = await atender(pedido({ 'x-medir': 'senha-da-medicao' }));
  const relatorio = resposta.headers.get('x-partida');
  assert.ok(relatorio, 'a medição não saiu nem com a senha certa');
  for (const rotulo of ['total=', 'runtime+npm=', 'config+codigo=', 'importar=', 'buildApp=', 'ready+banco=']) {
    assert.ok(relatorio.includes(rotulo), `faltou ${rotulo} em "${relatorio}"`);
  }
  // Constante dentro da instância: é o tempo da PARTIDA, não o do pedido.
  const outra = await atender(pedido({ 'x-medir': 'senha-da-medicao' }));
  assert.equal(outra.headers.get('x-partida'), relatorio);
});

test('a senha de medição não é repassada à API', async () => {
  await atender(pedido({ 'x-medir': 'senha-da-medicao' }));
  assert.equal(globalThis.__injetado.headers['x-medir'], undefined);
});
