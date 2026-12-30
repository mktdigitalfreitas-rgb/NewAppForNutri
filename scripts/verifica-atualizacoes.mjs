#!/usr/bin/env node
/**
 * O teste do servidor de atualizações pelo ar — tudo que dá para provar sem
 * aparelho, sem Deno e sem rede.
 *
 * Prova três coisas que, se estiverem erradas, falham EM SILÊNCIO no celular:
 *
 *   1. O hash. É SHA-256 em base64url (RFC 4648 §5). Se a codificação estiver
 *      errada, o app baixa a atualização, compara, não bate e descarta — sem
 *      erro na tela e sem log. Conferido aqui contra outro caminho de cálculo:
 *      `createHash('sha256').digest('base64url')` do Node.
 *   2. "Nenhuma atualização" é 204, nunca 500. Um 500 põe o app a tentar de
 *      novo em laço, gastando bateria e dados do paciente.
 *   3. A forma da resposta: os cabeçalhos do protocolo e o manifesto numa
 *      parte `multipart/mixed` chamada `manifest`.
 *
 * O caminho completo é exercitado de ponta a ponta: um export sintético é
 * publicado pelo `scripts/publicar-atualizacao.mjs` (em modo --seco), o
 * manifesto que ele produz é servido pela função, e o ativo é baixado pela URL
 * que está no manifesto e tem o hash conferido. Publicador e servidor usam o
 * mesmo módulo, e é isso que este teste checa: que os dois combinam.
 */
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_DA_FUNCAO = join(RAIZ, 'supabase', 'functions', 'atualizacoes');

const { responderAtualizacao, hashDeAtivo, paraBase64Url, validarManifesto, caminhoDoAtivo } =
  await import(`file://${join(PASTA_DA_FUNCAO, 'manifesto.ts')}`);

let passou = 0;
const falhas = [];

function conferir(nome, condicao, detalhe) {
  if (condicao) {
    passou += 1;
    return;
  }
  falhas.push(`${nome}${detalhe === undefined ? '' : ` — ${detalhe}`}`);
}

function igual(nome, encontrado, esperado) {
  conferir(nome, encontrado === esperado, `esperava ${JSON.stringify(esperado)}, veio ${JSON.stringify(encontrado)}`);
}

const CABECALHOS_DO_APP = {
  'expo-protocol-version': '1',
  'expo-platform': 'android',
  'expo-runtime-version': '1.0.0',
  accept: 'application/expo+json, application/json, multipart/mixed',
};

// ---------------------------------------------------------------- 1. o hash

{
  const casos = [
    new Uint8Array(0),
    new TextEncoder().encode('ola'),
    new TextEncoder().encode('atualização com acento e emoji 🥗'),
    // Bytes escolhidos para o base64 cru cair em `+` e `/`, que são justamente
    // os dois caracteres que o base64url troca. Sem um caso assim, um hash
    // base64 comum passaria por base64url sem ninguém notar.
    new Uint8Array([0xfb, 0xff, 0xbe, 0x3e, 0x7d, 0xfa]),
    // Maior que o passo de 0x8000 da conversão em pedaços.
    new Uint8Array(100_000).map((_, i) => i % 251),
  ];
  for (const [i, bytes] of casos.entries()) {
    const nosso = await hashDeAtivo(bytes);
    const outroCaminho = createHash('sha256').update(Buffer.from(bytes)).digest('base64url');
    igual(`hash do caso ${i} bate com o base64url do node:crypto`, nosso, outroCaminho);
    conferir(`hash do caso ${i} sem +, / ou =`, !/[+/=]/.test(nosso), nosso);
  }
  // base64url vem do base64 por substituição; confirmado nos dois sentidos.
  const bytes = new Uint8Array([0xfb, 0xff, 0xbe]);
  igual(
    'paraBase64Url troca + e / e corta o =',
    paraBase64Url(bytes),
    Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  );
}

// ------------------------------------- 2. um export sintético, publicado seco

const pastaDoExport = mkdtempSync(join(tmpdir(), 'nutriapp-export-'));
const RUNTIME = '1.0.0';
const bundle = Buffer.from('var x=1;//bundle de mentira para o teste\n'.repeat(40));
// PNG mínimo de verdade, para o content-type `image/png` não ser invenção.
const imagem = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
mkdirSync(join(pastaDoExport, '_expo', 'static', 'js', 'android'), { recursive: true });
mkdirSync(join(pastaDoExport, 'assets'), { recursive: true });
const chaveDaImagem = createHash('md5').update(imagem).digest('hex');
const caminhoDoBundle = '_expo/static/js/android/entry-abc.hbc';
writeFileSync(join(pastaDoExport, caminhoDoBundle), bundle);
writeFileSync(join(pastaDoExport, 'assets', chaveDaImagem), imagem);
writeFileSync(
  join(pastaDoExport, 'metadata.json'),
  JSON.stringify({
    version: 0,
    bundler: 'metro',
    fileMetadata: {
      android: { bundle: caminhoDoBundle, assets: [{ path: `assets/${chaveDaImagem}`, ext: 'png' }] },
    },
  }),
);

// O servidor do teste faz os dois papéis do Supabase: a função e o Storage
// público. Sobe antes do publicador porque a URL dos ativos aponta para ele.
let manifestoPublicado = null;
let leitorErra = false;
const porHash = new Map();

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  // O Storage público: /storage/v1/object/public/<balde>/<runtime>/<plat>/<hash>
  const ativo = /\/storage\/v1\/object\/public\/[^/]+\/[^/]+\/[^/]+\/(.+)$/.exec(url.pathname);
  if (ativo) {
    const bytes = porHash.get(decodeURIComponent(ativo[1]));
    if (!bytes) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(bytes);
    return;
  }
  const pedido = new Request(`http://127.0.0.1${req.url}`, {
    method: req.method,
    headers: Object.entries(req.headers).map(([k, v]) => [k, String(v)]),
  });
  const resposta = await responderAtualizacao(pedido, async (runtime, plataforma) => {
    if (leitorErra) throw new Error('Storage de mentira caiu de propósito');
    if (plataforma !== 'android') return null;
    if (runtime !== RUNTIME) return null;
    return manifestoPublicado;
  }, { registrar: () => {} });
  const corpo = resposta.status === 204 ? null : Buffer.from(await resposta.arrayBuffer());
  res.writeHead(resposta.status, Object.fromEntries(resposta.headers));
  res.end(corpo ?? undefined);
});
await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
const BASE = `http://127.0.0.1:${servidor.address().port}`;

// O publicador de verdade, em modo seco: calcula hashes e monta o manifesto
// sem subir nada e sem precisar de chave nenhuma.
const publicacao = spawnSync(
  process.execPath,
  [
    join(RAIZ, 'scripts', 'publicar-atualizacao.mjs'),
    '--seco',
    '--dist',
    pastaDoExport,
    '--runtime',
    RUNTIME,
  ],
  { env: { ...process.env, SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: '' }, encoding: 'utf8' },
);
conferir(
  'publicar-atualizacao.mjs --seco roda sem chave',
  publicacao.status === 0,
  `saiu ${publicacao.status}: ${(publicacao.stderr || '').slice(0, 400)}`,
);
const marcador = (publicacao.stdout || '').indexOf('{');
let doPublicador = null;
try {
  doPublicador = JSON.parse(publicacao.stdout.slice(marcador));
} catch {
  conferir('o manifesto impresso pelo publicador é JSON', false, publicacao.stdout.slice(0, 400));
}

if (doPublicador) {
  manifestoPublicado = doPublicador;
  porHash.set(doPublicador.launchAsset.hash, bundle);
  for (const a of doPublicador.assets) porHash.set(a.hash, imagem);

  igual('runtimeVersion do manifesto', doPublicador.runtimeVersion, RUNTIME);
  conferir(
    'id é UUID',
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(doPublicador.id),
    doPublicador.id,
  );
  conferir('createdAt é ISO 8601', !Number.isNaN(Date.parse(doPublicador.createdAt)), doPublicador.createdAt);
  igual('launchAsset.contentType', doPublicador.launchAsset.contentType, 'application/javascript');
  conferir(
    'launchAsset SEM fileExtension (o protocolo manda omitir)',
    doPublicador.launchAsset.fileExtension === undefined,
    JSON.stringify(doPublicador.launchAsset.fileExtension),
  );
  igual(
    'launchAsset.hash é o SHA-256 do bundle',
    doPublicador.launchAsset.hash,
    createHash('sha256').update(bundle).digest('base64url'),
  );
  igual(
    'launchAsset.key é o md5 do bundle',
    doPublicador.launchAsset.key,
    createHash('md5').update(bundle).digest('hex'),
  );
  igual('um ativo além do bundle', doPublicador.assets.length, 1);
  const png = doPublicador.assets[0] ?? {};
  igual('ativo.contentType', png.contentType, 'image/png');
  igual('ativo.fileExtension com ponto', png.fileExtension, '.png');
  igual('ativo.key é o md5 do arquivo', png.key, chaveDaImagem);
  igual('ativo.hash é o SHA-256 do arquivo', png.hash, createHash('sha256').update(imagem).digest('base64url'));
  igual(
    'a URL do ativo usa o caminho endereçado por conteúdo',
    png.url,
    `${BASE}/storage/v1/object/public/atualizacoes/${caminhoDoAtivo(RUNTIME, 'android', png.hash)}`,
  );
  conferir('o manifesto do publicador passa na validação do servidor', validarManifesto(doPublicador) !== null);
}

// ------------------------------------------- 3. o pedido que o app de fato faz

{
  const r = await fetch(`${BASE}/atualizacoes`, { headers: CABECALHOS_DO_APP });
  igual('pedido com os três cabeçalhos: status', r.status, 200);
  igual('expo-protocol-version na resposta', r.headers.get('expo-protocol-version'), '1');
  igual('expo-sfv-version na resposta', r.headers.get('expo-sfv-version'), '0');
  igual('cache-control na resposta', r.headers.get('cache-control'), 'private, max-age=0');

  const tipo = r.headers.get('content-type') ?? '';
  conferir('content-type é multipart/mixed', tipo.startsWith('multipart/mixed'), tipo);
  const fronteira = /boundary=("?)([^";]+)\1/.exec(tipo)?.[2];
  conferir('a fronteira do multipart está no content-type', Boolean(fronteira), tipo);

  const corpo = await r.text();
  const partes = corpo
    .split(`--${fronteira}`)
    .map((p) => p.trim())
    .filter((p) => p !== '' && p !== '--');
  igual('uma parte no multipart', partes.length, 1);
  const parte = partes[0] ?? '';
  conferir(
    'a parte se chama manifest',
    /content-disposition:\s*[^;]+;\s*name="manifest"/i.test(parte),
    parte.slice(0, 200),
  );
  conferir('a parte é application/json', /content-type:\s*application\/json/i.test(parte), parte.slice(0, 200));

  const corpoDaParte = parte.slice(parte.indexOf('\r\n\r\n') + 4);
  let servido = null;
  try {
    servido = JSON.parse(corpoDaParte);
  } catch {
    conferir('o corpo da parte é JSON', false, corpoDaParte.slice(0, 200));
  }
  if (servido) {
    igual('o manifesto servido é o publicado', servido.id, doPublicador?.id);
    for (const campo of ['id', 'createdAt', 'runtimeVersion', 'launchAsset', 'assets', 'metadata', 'extra']) {
      conferir(`o manifesto servido tem ${campo}`, servido[campo] !== undefined);
    }

    // A prova que mais importa: baixar o ativo pela URL do manifesto e
    // conferir o hash. É exatamente o que o app faz antes de aceitar.
    for (const ativo of [servido.launchAsset, ...servido.assets]) {
      const baixado = await fetch(ativo.url);
      igual(`ativo ${ativo.key} baixa pela URL do manifesto`, baixado.status, 200);
      const bytes = new Uint8Array(await baixado.arrayBuffer());
      igual(`SHA-256 do ativo ${ativo.key} bate com o campo hash`, await hashDeAtivo(bytes), ativo.hash);
    }
  }
}

// ---------------------------------------- 4. tudo que NÃO pode virar 500/laço

async function conferir204(nome, pedido) {
  const r = await fetch(`${BASE}/atualizacoes`, pedido);
  igual(`${nome}: 204`, r.status, 204);
  igual(`${nome}: sem corpo`, (await r.text()).length, 0);
  igual(`${nome}: mantém expo-protocol-version`, r.headers.get('expo-protocol-version'), '1');
  igual(`${nome}: mantém expo-sfv-version`, r.headers.get('expo-sfv-version'), '0');
  igual(`${nome}: mantém cache-control`, r.headers.get('cache-control'), 'private, max-age=0');
}

await conferir204('versão de runtime inventada', {
  headers: { ...CABECALHOS_DO_APP, 'expo-runtime-version': '42.0.0-nao-existe' },
});
await conferir204('plataforma sem publicação (ios)', {
  headers: { ...CABECALHOS_DO_APP, 'expo-platform': 'ios' },
});

{
  // Storage fora do ar: 204, porque 500 faria o app insistir agora mesmo.
  leitorErra = true;
  await conferir204('Storage inacessível', { headers: CABECALHOS_DO_APP });
  leitorErra = false;
}

{
  // Manifesto publicado pela metade (sem hash no ativo): 204, não um pacote
  // que o app baixa e descarta.
  const bom = manifestoPublicado;
  manifestoPublicado = { ...bom, assets: [{ ...bom.assets[0], hash: undefined }] };
  await conferir204('manifesto sem hash no ativo', { headers: CABECALHOS_DO_APP });
  manifestoPublicado = { ...bom, metadata: { canal: 7 } };
  await conferir204('metadata com valor que não é texto', { headers: CABECALHOS_DO_APP });
  manifestoPublicado = { ...bom, runtimeVersion: '9.9.9' };
  await conferir204('manifesto de outro runtime', { headers: CABECALHOS_DO_APP });
  manifestoPublicado = bom;
}

// ------------------------------------------------ 5. pedido malformado é 4xx

{
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, 'expo-protocol-version': '2' },
  });
  igual('versão 2 do protocolo: 406', r.status, 406);
}
{
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, 'expo-platform': 'windows' },
  });
  igual('plataforma desconhecida: 400', r.status, 400);
}
{
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, 'expo-runtime-version': '' },
  });
  igual('sem expo-runtime-version: 400', r.status, 400);
}
{
  const r = await fetch(`${BASE}/atualizacoes`, { method: 'POST', headers: CABECALHOS_DO_APP });
  igual('POST: 405', r.status, 405);
  igual('POST: diz o que aceita', r.headers.get('allow'), 'GET, HEAD');
}
{
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, accept: 'text/html' },
  });
  igual('accept que não serve: 406', r.status, 406);
}
{
  // Cliente que só aceita JSON recebe o manifesto cru, sem multipart.
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, accept: 'application/expo+json' },
  });
  igual('accept só JSON: 200', r.status, 200);
  igual('accept só JSON: content-type', r.headers.get('content-type'), 'application/expo+json');
  const corpo = await r.json();
  igual('accept só JSON: corpo é o manifesto', corpo.id, doPublicador?.id);
}

// --- 5.1 travessia de caminho pelo cabeçalho (achado do guardiao-seguranca) --
//
// `expo-runtime-version` vira CAMINHO da URL que o index.ts busca no Storage
// com a CHAVE DE SERVIÇO. Antes da trava, `../../../../rest/v1/pacientes?a=`
// fazia a função pedir /rest/v1/pacientes autenticada como service_role, a
// pedido de qualquer pessoa sem login. Cada valor abaixo tem de morrer em 400,
// antes de qualquer busca.
{
  const hostis = [
    '../../../../rest/v1/pacientes?select=*&a=',
    '../../../../auth/v1/admin/users?a=',
    '../fotos/paciente-123/foto.jpg?x=',
    '..',
    '1.0.0/../../outro',
    'a?b=c',
    'a#b',
    'a%2f..%2fb',
    'a b',
    '1.0.0\n',
    'x'.repeat(65),
  ];
  for (const valor of hostis) {
    const r = await fetch(`${BASE}/atualizacoes`, {
      headers: { ...CABECALHOS_DO_APP, 'expo-runtime-version': encodeURI(valor).replace(/\n/g, '') },
    }).catch(() => null);
    conferir(`runtime hostil recusado: ${JSON.stringify(valor)}`, r === null || r.status === 400, r && `status ${r.status}`);
  }
  // Segunda tranca: nem chamando as funções de caminho na mão sai um caminho
  // com `/` ou `?` no meio.
  for (const valor of ['../x', 'a/b', 'a?b', '']) {
    let lancou = false;
    try {
      caminhoDoAtivo(valor, 'android', 'abc');
    } catch {
      lancou = true;
    }
    conferir(`caminhoDoAtivo recusa runtime ${JSON.stringify(valor)}`, lancou);
  }
  let lancouHash = false;
  try {
    caminhoDoAtivo('1.0.0', 'android', '../manifest.json');
  } catch {
    lancouHash = true;
  }
  conferir('caminhoDoAtivo recusa hash fora do base64url', lancouHash);
  // E a versão de verdade continua passando.
  igual('caminho normal intacto', caminhoDoAtivo('1.0.0', 'android', 'aB-_09'), '1.0.0/android/aB-_09');
}

// ------------------------------------------------- 6. nenhum segredo no git

{
  const versionados = [
    join(PASTA_DA_FUNCAO, 'index.ts'),
    join(PASTA_DA_FUNCAO, 'manifesto.ts'),
    join(RAIZ, 'scripts', 'publicar-atualizacao.mjs'),
  ];
  for (const arquivo of versionados) {
    const fonte = readFileSync(arquivo, 'utf8');
    conferir(`sem JWT embutido em ${arquivo.replace(RAIZ + '/', '')}`, !/eyJ[A-Za-z0-9_-]{20,}/.test(fonte));
    conferir(
      `sem chave de serviço embutida em ${arquivo.replace(RAIZ + '/', '')}`,
      !/(service_role|anon)[^\n]{0,20}key\s*[:=]\s*['"][A-Za-z0-9._-]{20,}/i.test(fonte),
    );
    conferir(
      `sem sb_secret/sb_publishable embutido em ${arquivo.replace(RAIZ + '/', '')}`,
      !/sb_(secret|publishable)_[A-Za-z0-9_-]{10,}/.test(fonte),
    );
  }
}

// ---------------------------------------------------------------------- fim

servidor.close();
rmSync(pastaDoExport, { recursive: true, force: true });

if (falhas.length > 0) {
  console.error(`servidor de atualizações: ${falhas.length} conferência(s) falharam\n`);
  for (const f of falhas) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`servidor de atualizações: ${passou} conferências, todas passaram.`);
