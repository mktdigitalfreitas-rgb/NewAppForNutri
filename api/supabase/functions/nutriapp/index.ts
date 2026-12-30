// A API do NutriApp como função do Supabase, servida em /api.
//
// Esta é a cópia versionada do que está no ar em
// https://hnehlfnthprertlyqrek.supabase.co/functions/v1/nutriapp/api
//
// O código da API mora no Storage do próprio projeto (balde `codigo`): a
// função o busca na primeira requisição e o guarda enquanto a instância
// viver. Isso não é capricho — o pacote tem 75 KB de JavaScript e a única
// via de implantação disponível aqui exige colar o conteúdo dos arquivos
// numa chamada, o que não se faz com um pacote minificado sem corrompê-lo.
//
// `verify_jwt` fica desligado de propósito: quem confere o crachá é a própria
// API, com o segredo que está em `app_config`.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { Buffer } from 'node:buffer';

// As bibliotecas da API, declaradas aqui de propósito. O pacote dela chega em
// tempo de execução e a essa altura o runtime já fechou a lista de
// dependências: o que não estiver citado num arquivo da função não é
// encontrado depois. Nenhuma é usada nesta linha; estão aqui para existirem
// quando o pacote pedir.
import 'npm:fastify@5.12.8';
import 'npm:@fastify/helmet@13.2.1';
import 'npm:@fastify/jwt@10.2.9';
import 'npm:@fastify/rate-limit@11.3.0';
import 'npm:bcryptjs@3.0.3';
import 'npm:pg@8.23.1';
import 'npm:zod@4.6.7';

/**
 * `Buffer` como global, antes de o pacote da API entrar.
 *
 * Este runtime expõe `process`, mas NÃO `Buffer` — e o pacote é carregado
 * como código próprio, por uma URL `data:`, então não ganha os globais que o
 * Deno injeta em pacote npm. Sem esta linha, toda leitura e escrita de foto
 * morria com `Buffer is not defined`: `GET /photos/:arquivo` respondia 500
 * exatamente quando a foto EXISTIA no balde. O pacote também já traz o seu
 * próprio `import` de `node:buffer` (ver scripts/empacotar-para-supabase.mjs);
 * isto aqui é o cinto, aquilo é o suspensório.
 */
// deno-lint-ignore no-explicit-any
((globalThis as any).Buffer ??= Buffer);

const BALDE_DO_CODIGO = 'codigo';
const CAMINHO_DO_CODIGO = 'api-bundle.mjs';
const CABECALHO_DE_CORRELACAO = 'x-correlacao';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

// deno-lint-ignore no-explicit-any
type Fastify = any;

let aplicacao: Promise<Fastify> | undefined;

// O corpo de cada resposta, colhido na saída do Fastify. Ver `iniciar`.
const corpos = new Map<string, Uint8Array>();

/** Base64 em pedaços: de uma vez só, um arquivo grande estoura a pilha. */
function paraBase64(bytes: Uint8Array): string {
  let texto = '';
  const passo = 0x8000;
  for (let i = 0; i < bytes.length; i += passo) {
    texto += String.fromCharCode(...bytes.subarray(i, i + passo));
  }
  return btoa(texto);
}

async function segredo(chave: string): Promise<string | undefined> {
  const { data } = await supabase.from('app_config').select('value').eq('key', chave).single();
  return data?.value as string | undefined;
}

async function iniciar(): Promise<Fastify> {
  // Os segredos nasceram dentro do Postgres, com `gen_random_bytes`: ninguém
  // os digitou e ninguém os viu passar.
  const jwt = await segredo('jwt_secret');
  const banco = (await segredo('database_url')) ?? Deno.env.get('SUPABASE_DB_URL');
  if (!jwt) throw new Error('sem o segredo das sessões');
  if (!banco) throw new Error('sem a conexão do banco');

  const { data, error } = await supabase.storage.from(BALDE_DO_CODIGO).download(CAMINHO_DO_CODIGO);
  if (error || !data) throw new Error(`sem o código da API: ${error?.message}`);
  const codigo = new TextDecoder().decode(new Uint8Array(await data.arrayBuffer()));

  const ambiente: Record<string, string> = {
    NODE_ENV: 'production',
    JWT_SECRET: jwt,
    DATABASE_URL: banco,
    // Cada instância atende pouca coisa de cada vez; uma conexão basta, e o
    // banco tem um teto que várias instâncias somadas estouram.
    DATABASE_POOL_MAX: '1',
    // O esquema já está aplicado: repeti-lo a cada partida a frio seria
    // trabalho inútil na frente de quem espera a tela.
    RUN_MIGRATIONS: 'false',
    // Sem estes a análise por foto não tem onde guardar a imagem: o disco
    // desta função é descartável.
    SUPABASE_URL: Deno.env.get('SUPABASE_URL') ?? '',
    SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    SUPABASE_STORAGE_BUCKET: 'refeicoes',
    // O app sai de outro endereço, então o navegador exige CORS.
    CORS_ORIGIN: (await segredo('cors_origin')) ?? '',
  };

  // A API lê a configuração de `process.env` no instante em que é carregada,
  // e aqui `Deno.env.set` não existe: o ambiente deste runtime é só de
  // leitura. Então os valores entram por um prólogo colado na frente do
  // código.
  //
  // Só a propriedade `env` é trocada. Uma versão anterior substituía o
  // `process` inteiro por um objeto novo e derrubava tudo com
  // "process.cwd is not a function": o resto do `process` mora no protótipo e
  // ia junto.
  const prologo =
    `{ const ambiente = ${JSON.stringify(ambiente)};\n` +
    `  try { Object.defineProperty(globalThis.process, 'env', { value: ambiente, configurable: true, writable: true }); }\n` +
    `  catch { globalThis.process = Object.create(globalThis.process, { env: { value: ambiente } }); } }\n`;

  const fonte = new TextEncoder().encode(prologo + codigo);
  // Um módulo só entra aqui por `data:` — `blob:` este runtime recusa.
  const modulo = await import(`data:text/javascript;base64,${paraBase64(fonte)}`);
  const app = await modulo.buildApp();

  // O corpo colhido na saída do Fastify, e não no fim do `inject`.
  //
  // O `inject` monta a resposta por cima dos fluxos do Node, e a imitação
  // deles neste runtime entrega `rawPayload` vazio: os cabeçalhos chegavam
  // certos e o corpo chegava com zero byte. Aqui o payload é o próprio valor
  // que a rota devolveu, antes de passar por fluxo nenhum.
  app.addHook(
    'onSend',
    // deno-lint-ignore no-explicit-any
    (pedido: any, _resposta: any, payload: any, pronto: any) => {
      const id = pedido.headers?.[CABECALHO_DE_CORRELACAO];
      if (typeof id === 'string') {
        if (typeof payload === 'string') corpos.set(id, new TextEncoder().encode(payload));
        else if (payload instanceof Uint8Array) corpos.set(id, payload);
      }
      pronto(null, payload);
    },
  );

  await app.ready();
  return app;
}

Deno.serve(async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  let caminho = url.pathname;
  for (const prefixo of ['/functions/v1/nutriapp', '/nutriapp']) {
    if (caminho === prefixo || caminho.startsWith(prefixo + '/')) {
      caminho = caminho.slice(prefixo.length) || '/';
      break;
    }
  }
  const rota = caminho.startsWith('/api') ? caminho.slice('/api'.length) || '/' : caminho;

  let app: Fastify;
  try {
    aplicacao ??= iniciar().catch((erro: unknown) => {
      aplicacao = undefined; // uma partida ruim não pode ficar guardada
      throw erro;
    });
    app = await aplicacao;
  } catch (erro) {
    console.error('a API não subiu', erro);
    return new Response(JSON.stringify({ error: 'A API não conseguiu subir.' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  /**
   * Cabeçalhos que o cliente escreve e que não podem valer aqui dentro
   * (achado M3 de docs/SEGURANCA.md).
   *
   * Qualquer um deles é lido por alguma camada como "o endereço de quem
   * está chamando". Repassados crus, o atacante escolhia o próprio
   * `request.ip` e, com ele, o balde do limite de taxa — tornando inútil
   * qualquer bloqueio por IP que viesse a ser construído.
   *
   * O `x-forwarded-for` NÃO é apagado: a infraestrutura à nossa frente
   * acrescenta nele o endereço que observou, e a API usa o ÚLTIMO valor da
   * cadeia (`enderecoDoCliente`, em src/security/limites.ts), que é o único
   * que o cliente não controla.
   */
  const CABECALHOS_DE_ENDERECO = [
    'x-real-ip',
    'cf-connecting-ip',
    'true-client-ip',
    'fastly-client-ip',
    'forwarded',
  ];

  const cabecalhos: Record<string, string> = {};
  for (const [nome, valor] of req.headers) {
    // Tamanho e codificação são recalculados na requisição interna;
    // repassá-los faz o corpo ser lido errado.
    if (nome === 'content-length' || nome === 'transfer-encoding') continue;
    if (CABECALHOS_DE_ENDERECO.includes(nome)) continue;
    cabecalhos[nome] = valor;
  }

  // O id de correlação é escrito DEPOIS do laço, de propósito (achado B3):
  // antes, um cliente que mandasse o seu próprio `x-correlacao` sobrescrevia
  // o nosso e recebia a resposta com o corpo vazio.
  const correlacao = crypto.randomUUID();
  cabecalhos[CABECALHO_DE_CORRELACAO] = correlacao;

  const temCorpo = req.method !== 'GET' && req.method !== 'HEAD';
  const corpo = temCorpo ? Buffer.from(new Uint8Array(await req.arrayBuffer())) : undefined;

  // O Fastify não abre porta aqui: `inject` entrega a requisição direto ao
  // roteador. É o mesmo caminho que os 117 testes percorrem.
  const r = await app.inject({
    method: req.method,
    url: rota + url.search,
    headers: cabecalhos,
    payload: corpo,
  });

  const colhido = corpos.get(correlacao);
  corpos.delete(correlacao);

  const saida = new Headers();
  for (const [nome, valor] of Object.entries(r.headers as Record<string, unknown>)) {
    if (valor === undefined || valor === null) continue;
    // O tamanho é recalculado na saída.
    if (nome === 'content-length' || nome === 'transfer-encoding') continue;
    if (Array.isArray(valor)) for (const v of valor) saida.append(nome, String(v));
    else saida.set(nome, String(valor));
  }

  const semCorpo = r.statusCode === 204 || r.statusCode === 304;
  return new Response(semCorpo ? null : (colhido ?? null), { status: r.statusCode, headers: saida });
});
