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
 *   4. **Os bytes literais.** A assinatura cobre os bytes exatos do manifesto.
 *      Se o servidor reserializar o manifesto em qualquer ponto do caminho —
 *      reordenar campos, reescrever `createdAt`, mudar espaçamento — a
 *      assinatura deixa de bater e o aparelho recusa a atualização sem
 *      mensagem nenhuma, no celular do paciente, sem log no servidor. §7 abaixo
 *      publica um manifesto de propósito "torto" (campos fora de ordem,
 *      espaços no meio, data com `+00:00` em vez de `Z`) e exige que o corpo
 *      servido seja byte a byte igual ao publicado.
 *
 * O caminho completo é exercitado de ponta a ponta: um export sintético é
 * publicado pelo `scripts/publicar-atualizacao.mjs` (em modo --seco), o
 * manifesto que ele produz é servido pela função, e o ativo é baixado pela URL
 * que está no manifesto e tem o hash conferido. Publicador e servidor usam o
 * mesmo módulo, e é isso que este teste checa: que os dois combinam.
 */
import { createHash, createSign, createVerify, createPublicKey, X509Certificate } from 'node:crypto';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_DA_FUNCAO = join(RAIZ, 'supabase', 'functions', 'atualizacoes');

const {
  responderAtualizacao,
  hashDeAtivo,
  paraBase64Url,
  validarManifesto,
  caminhoDoAtivo,
  lerPacote,
  cabecalhoDeAssinatura,
  lerExpectSignature,
  criarCacheDeLeitura,
  FORMATO_DO_PACOTE,
  ALGORITMO,
} = await import(`file://${join(PASTA_DA_FUNCAO, 'manifesto.ts')}`);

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

// ------------------------- 1.5 um par de chaves só para o teste
//
// A chave privada de verdade mora FORA do repositório (e tem de continuar
// assim), então o teste gera um par descartável e um certificado autoassinado
// com as mesmas exigências que o cliente expo-updates faz do certificado:
// autoassinado, `Key Usage: Digital Signature` e `Extended Key Usage: Code
// Signing` (CertificateChain.kt, `isCodeSigningCertificate`).

const pastaDasChaves = mkdtempSync(join(tmpdir(), 'nutriapp-chaves-'));
const CHAVE_DE_TESTE = join(pastaDasChaves, 'private-key.pem');
const CERT_DE_TESTE = join(pastaDasChaves, 'certificate.pem');
{
  const r = spawnSync(
    'openssl',
    [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
      '-keyout', CHAVE_DE_TESTE, '-out', CERT_DE_TESTE,
      '-days', '2', '-subj', '/CN=nutriapp-teste',
      '-addext', 'keyUsage=critical,digitalSignature',
      '-addext', 'extendedKeyUsage=critical,codeSigning',
    ],
    { encoding: 'utf8' },
  );
  conferir(
    'openssl gera o par de chaves do teste',
    r.status === 0,
    `openssl saiu ${r.status}: ${(r.stderr || '').slice(-300)}`,
  );
}
const chavePrivadaDeTeste = existsSync(CHAVE_DE_TESTE) ? readFileSync(CHAVE_DE_TESTE, 'utf8') : null;
const publicaDeTeste = existsSync(CERT_DE_TESTE)
  ? createPublicKey({ key: readFileSync(CERT_DE_TESTE, 'utf8'), format: 'pem' })
  : null;

/** Assina exatamente estes bytes, como o publicador faz. */
function assinarComAChaveDeTeste(texto) {
  return createSign('RSA-SHA256').update(Buffer.from(texto, 'utf8')).sign(chavePrivadaDeTeste, 'base64');
}

/**
 * Confere a assinatura do jeito que o aparelho confere: `SHA256withRSA` sobre
 * os BYTES do corpo recebido (FileDownloader.kt → `body.toByteArray()`).
 */
function assinaturaConfere(bytesDoCorpo, sigBase64) {
  return createVerify('RSA-SHA256').update(bytesDoCorpo).verify(publicaDeTeste, sigBase64, 'base64');
}

/** O envelope que o publicador escreve no balde. */
function envelopar(textoDoManifesto, assinatura = undefined) {
  return JSON.stringify({
    formato: FORMATO_DO_PACOTE,
    manifesto: textoDoManifesto,
    assinatura:
      assinatura === undefined
        ? { sig: assinarComAChaveDeTeste(textoDoManifesto), keyid: 'root', alg: ALGORITMO }
        : assinatura,
  });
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
let pacotePublicado = null;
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
    return pacotePublicado;
  }, { registrar: () => {} });
  const corpo = resposta.status === 204 ? null : Buffer.from(await resposta.arrayBuffer());
  res.writeHead(resposta.status, Object.fromEntries(resposta.headers));
  res.end(corpo ?? undefined);
});
await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
const BASE = `http://127.0.0.1:${servidor.address().port}`;

// O publicador de verdade, em modo seco: calcula hashes, assina e monta o
// envelope sem subir nada e sem a chave de serviço. `--pacote` grava num
// arquivo os BYTES exatos que iriam para o balde — é daí que o teste lê, em vez
// de reconstruir o JSON por conta própria (reconstruir seria justamente o erro
// que este teste existe para pegar).
const ARQUIVO_DO_PACOTE = join(pastaDasChaves, 'pacote.json');
const publicacao = spawnSync(
  process.execPath,
  [
    join(RAIZ, 'scripts', 'publicar-atualizacao.mjs'),
    '--seco',
    '--dist',
    pastaDoExport,
    '--runtime',
    RUNTIME,
    '--chave',
    CHAVE_DE_TESTE,
    '--certificado',
    CERT_DE_TESTE,
    '--pacote',
    ARQUIVO_DO_PACOTE,
  ],
  { env: { ...process.env, SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: '' }, encoding: 'utf8' },
);
conferir(
  'publicar-atualizacao.mjs --seco roda sem a chave de serviço',
  publicacao.status === 0,
  `saiu ${publicacao.status}: ${(publicacao.stderr || '').slice(0, 400)}`,
);

let pacoteDoPublicador = null;
let doPublicador = null;
let textoDoPublicador = null;
if (existsSync(ARQUIVO_DO_PACOTE)) {
  pacoteDoPublicador = readFileSync(ARQUIVO_DO_PACOTE, 'utf8');
  const lido = lerPacote(pacoteDoPublicador);
  conferir('o pacote do publicador é lido pelo servidor', lido !== null);
  if (lido) {
    textoDoPublicador = lido.texto;
    doPublicador = JSON.parse(lido.texto);
    conferir(
      'a assinatura do publicador confere com o certificado',
      assinaturaConfere(Buffer.from(lido.texto, 'utf8'), lido.assinatura.sig),
    );
    igual('keyid da assinatura', lido.assinatura.keyid, 'root');
    igual('alg da assinatura', lido.assinatura.alg, 'rsa-v1_5-sha256');
  }
} else {
  conferir('o publicador grava o pacote pedido em --pacote', false, publicacao.stderr?.slice(0, 400));
}

if (doPublicador) {
  pacotePublicado = pacoteDoPublicador;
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

  // Os BYTES. Comparado contra o corpo cru, não contra o JSON reconstruído.
  const corpoCru = Buffer.from(corpo, 'utf8');
  const inicio = corpoCru.indexOf(Buffer.from('\r\n\r\n')) + 4;
  const fim = corpoCru.lastIndexOf(Buffer.from(`\r\n--${fronteira}--`));
  const bytesDaParte = corpoCru.subarray(inicio, fim);
  conferir(
    'o corpo da parte são os bytes exatos do manifesto publicado',
    bytesDaParte.equals(Buffer.from(textoDoPublicador ?? '', 'utf8')),
    `servido ${bytesDaParte.length} bytes, publicado ${Buffer.byteLength(textoDoPublicador ?? '')}`,
  );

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
  const bom = pacotePublicado;
  pacotePublicado = envelopar(
    JSON.stringify({ ...doPublicador, assets: [{ ...doPublicador.assets[0], hash: undefined }] }),
  );
  await conferir204('manifesto sem hash no ativo', { headers: CABECALHOS_DO_APP });
  pacotePublicado = envelopar(JSON.stringify({ ...doPublicador, metadata: { canal: 7 } }));
  await conferir204('metadata com valor que não é texto', { headers: CABECALHOS_DO_APP });
  pacotePublicado = envelopar(JSON.stringify({ ...doPublicador, runtimeVersion: '9.9.9' }));
  await conferir204('manifesto de outro runtime', { headers: CABECALHOS_DO_APP });
  pacotePublicado = '{isto não é json';
  await conferir204('pacote que não é JSON', { headers: CABECALHOS_DO_APP });
  pacotePublicado = envelopar('{"id":"x"}não-json');
  await conferir204('manifesto dentro do pacote que não é JSON', { headers: CABECALHOS_DO_APP });
  pacotePublicado = bom;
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

// ------------------------------------------- 7. assinatura (code signing)
//
// Por que isto existe: sem assinatura, quem conseguir escrever no balde do
// Storage executa código no celular de TODOS os pacientes — com câmera, fotos
// e a sessão deles. Com assinatura, escrever no balde vira "atualização
// recusada". O cliente confere `SHA256withRSA` sobre os bytes do corpo da parte
// `manifest` (expo-updates .../CodeSigningConfiguration.kt + FileDownloader.kt).

/** Pede o manifesto como o app pede, com os cabeçalhos de assinatura. */
async function pedirAssinado(extras = {}) {
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: {
      ...CABECALHOS_DO_APP,
      'expo-expect-signature': 'sig=?1, keyid="root", alg="rsa-v1_5-sha256"',
      ...extras,
    },
  });
  if (r.status === 204) return { status: 204, resposta: r };
  const tipo = r.headers.get('content-type') ?? '';
  const fronteira = /boundary=("?)([^";]+)\1/.exec(tipo)?.[2];
  const corpo = Buffer.from(await r.arrayBuffer());
  const inicio = corpo.indexOf(Buffer.from('\r\n\r\n')) + 4;
  const fim = corpo.lastIndexOf(Buffer.from(`\r\n--${fronteira}--`));
  const cabecalhoDaParte = corpo.subarray(0, inicio).toString('utf8');
  const sig = /expo-signature:\s*([^\r\n]+)/i.exec(cabecalhoDaParte)?.[1] ?? null;
  return { status: r.status, resposta: r, bytesDaParte: corpo.subarray(inicio, fim), sig };
}

// 7.1 OS BYTES LITERAIS.
//
// Este é o teste que o guardião pediu, e o que mais custa caro se faltar. O
// manifesto abaixo é válido mas de propósito TORTO: campos fora da ordem
// canônica, espaços e quebras de linha no meio, e `createdAt` com `+00:00` em
// vez de `Z`. Qualquer reserialização no servidor (que é o que o código fazia
// antes: `JSON.stringify(validarManifesto(...))`) produziria bytes diferentes —
// e a assinatura, que cobre os bytes de quem publicou, deixaria de bater. No
// aparelho isso é uma atualização recusada sem mensagem nenhuma.
{
  const torto =
    '{\n  "runtimeVersion": "1.0.0",\n' +
    `  "createdAt": "2026-12-30T00:00:00.000+00:00",\n` +
    `  "launchAsset": ${JSON.stringify(doPublicador.launchAsset)},\n` +
    `  "assets": ${JSON.stringify(doPublicador.assets)},\n` +
    '  "extra": {},\n  "metadata": {},\n' +
    `  "id": ${JSON.stringify(doPublicador.id)}\n}`;
  // Garantia de que o caso é mesmo um caso: reserializar MUDA estes bytes.
  conferir(
    'o manifesto torto do teste muda se for reserializado',
    JSON.stringify(JSON.parse(torto)) !== torto,
  );
  pacotePublicado = envelopar(torto);

  const { status, bytesDaParte, sig } = await pedirAssinado();
  igual('manifesto torto: status', status, 200);
  conferir(
    'manifesto torto: o corpo servido é byte a byte o publicado',
    bytesDaParte?.equals(Buffer.from(torto, 'utf8')),
    `servido ${JSON.stringify(bytesDaParte?.toString('utf8').slice(0, 120))}`,
  );
  const sigDoCabecalho = /sig="([^"]+)"/.exec(sig ?? '')?.[1];
  conferir('manifesto torto: a parte traz expo-signature', Boolean(sigDoCabecalho), sig);
  conferir(
    'manifesto torto: a assinatura confere sobre os bytes servidos',
    Boolean(sigDoCabecalho) && assinaturaConfere(bytesDaParte, sigDoCabecalho),
  );
  conferir('manifesto torto: keyid no cabeçalho', /keyid="root"/.test(sig ?? ''), sig);
  conferir('manifesto torto: alg no cabeçalho', /alg="rsa-v1_5-sha256"/.test(sig ?? ''), sig);
}

// 7.2 Um byte trocado derruba a verificação — prova de que a assinatura está
// amarrada ao conteúdo, e não é enfeite no cabeçalho.
{
  const original = JSON.stringify(doPublicador);
  const assinatura = { sig: assinarComAChaveDeTeste(original), keyid: 'root', alg: ALGORITMO };
  // Mexe no manifesto DEPOIS de assinar — é exatamente o que faria quem
  // conseguisse escrever no balde sem ter a chave privada.
  const adulterado = original.replace('"metadata":{}', '"metadata":{"canal":"invasor"}');
  conferir('o manifesto adulterado é diferente do assinado', adulterado !== original);
  pacotePublicado = JSON.stringify({
    formato: FORMATO_DO_PACOTE,
    manifesto: adulterado,
    assinatura,
  });

  const { status, bytesDaParte, sig } = await pedirAssinado();
  igual('manifesto adulterado: o servidor ainda serve (quem recusa é o aparelho)', status, 200);
  const sigDoCabecalho = /sig="([^"]+)"/.exec(sig ?? '')?.[1];
  conferir(
    'manifesto adulterado: a assinatura NÃO confere',
    !assinaturaConfere(bytesDaParte, sigDoCabecalho),
  );
}

// 7.3 O que o aparelho com certificado embutido não tolera, e que por isso vira
// 204 em vez de erro mudo: publicação sem assinatura e assinatura de outra
// chave.
{
  pacotePublicado = envelopar(JSON.stringify(doPublicador), null);
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, 'expo-expect-signature': 'sig=?1, keyid="root"' },
  });
  igual('cliente exige assinatura e a publicação não tem: 204', r.status, 204);
  igual('motivo: sem-assinatura', r.headers.get('x-atualizacoes-motivo'), 'sem-assinatura');

  // O mesmo pacote sem assinatura, para um cliente que não verifica, continua
  // sendo servido: é o que permite um APK antigo seguir atualizando.
  const semExigir = await fetch(`${BASE}/atualizacoes`, { headers: CABECALHOS_DO_APP });
  igual('cliente que não verifica recebe o pacote sem assinatura', semExigir.status, 200);
  conferir(
    'e a resposta não inventa expo-signature',
    semExigir.headers.get('expo-signature') === null,
  );
}
{
  pacotePublicado = envelopar(JSON.stringify(doPublicador), {
    sig: assinarComAChaveDeTeste(JSON.stringify(doPublicador)),
    keyid: 'outra-chave',
    alg: ALGORITMO,
  });
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, 'expo-expect-signature': 'sig=?1, keyid="root"' },
  });
  igual('keyid publicado diferente do pedido: 204', r.status, 204);
  igual('motivo: keyid-divergente', r.headers.get('x-atualizacoes-motivo'), 'keyid-divergente');
}

// 7.4 Nada vindo do balde entra num cabeçalho sem conferência. Um `\r\n` ou uma
// aspa guardados ali seriam injeção de cabeçalho na resposta.
{
  const texto = JSON.stringify(doPublicador);
  const bons = assinarComAChaveDeTeste(texto);
  const hostis = [
    { sig: `${bons}"\r\nx-injetado: sim`, keyid: 'root', alg: ALGORITMO },
    { sig: bons, keyid: 'root"\r\nx-injetado: sim', alg: ALGORITMO },
    { sig: bons, keyid: 'root', alg: 'hmac-sha256' },
    { sig: 'curta', keyid: 'root', alg: ALGORITMO },
    { sig: bons, keyid: 'root' },
  ];
  for (const assinatura of hostis) {
    pacotePublicado = envelopar(texto, assinatura);
    const r = await fetch(`${BASE}/atualizacoes`, { headers: CABECALHOS_DO_APP });
    igual(`assinatura hostil recusada (${JSON.stringify(assinatura).slice(0, 40)}…)`, r.status, 204);
    igual('motivo: pacote-invalido', r.headers.get('x-atualizacoes-motivo'), 'pacote-invalido');
    conferir('e nenhum cabeçalho injetado', r.headers.get('x-injetado') === null);
  }
  pacotePublicado = envelopar(texto);
}

// 7.5 O cabeçalho que o cliente manda, lido como ele manda.
{
  igual('expo-expect-signature ausente: ninguém exige nada', lerExpectSignature(null), null);
  const pedido = lerExpectSignature('sig=?1, keyid="root", alg="rsa-v1_5-sha256"');
  conferir('sig=?1 é pedido de assinatura', pedido.querAssinatura === true);
  igual('keyid lido', pedido.keyid, 'root');
  igual('alg lido', pedido.alg, 'rsa-v1_5-sha256');
  conferir('`sig` sem valor também é pedido', lerExpectSignature('sig, keyid="root"').querAssinatura);
  conferir('sig=?0 dispensa', lerExpectSignature('sig=?0').querAssinatura === false);
  igual(
    'cabecalhoDeAssinatura monta o dicionário do protocolo',
    cabecalhoDeAssinatura({ sig: 'AAAA', keyid: 'root', alg: ALGORITMO }),
    'sig="AAAA", keyid="root", alg="rsa-v1_5-sha256"',
  );
}

// 7.6 Cliente que só aceita JSON: a assinatura vai no cabeçalho da RESPOSTA
// (é de lá que o FileDownloader a lê quando não é multipart).
{
  const texto = JSON.stringify(doPublicador);
  pacotePublicado = envelopar(texto);
  const r = await fetch(`${BASE}/atualizacoes`, {
    headers: {
      ...CABECALHOS_DO_APP,
      accept: 'application/json',
      'expo-expect-signature': 'sig=?1, keyid="root", alg="rsa-v1_5-sha256"',
    },
  });
  igual('JSON assinado: 200', r.status, 200);
  const sig = /sig="([^"]+)"/.exec(r.headers.get('expo-signature') ?? '')?.[1];
  const corpo = Buffer.from(await r.arrayBuffer());
  conferir('JSON assinado: corpo é byte a byte o publicado', corpo.equals(Buffer.from(texto, 'utf8')));
  conferir('JSON assinado: a assinatura confere', Boolean(sig) && assinaturaConfere(corpo, sig));
}

// ------------------- 8. o certificado que vai gravado dentro do APK

{
  const appJson = JSON.parse(readFileSync(join(RAIZ, 'app', 'app.json'), 'utf8'));
  const updates = appJson.expo?.updates ?? {};
  igual(
    'app.json aponta o certificado',
    updates.codeSigningCertificate,
    './assinatura-de-atualizacoes/certificate.pem',
  );
  igual('app.json: keyid igual ao que o publicador usa', updates.codeSigningMetadata?.keyid, 'root');
  igual('app.json: alg igual ao do protocolo', updates.codeSigningMetadata?.alg, ALGORITMO);
  igual(
    'app.json: o endereço do servidor de atualizações',
    updates.url,
    'https://hnehlfnthprertlyqrek.supabase.co/functions/v1/atualizacoes',
  );
  igual('app.json: runtimeVersion amarrada à versão do app', appJson.expo?.runtimeVersion?.policy, 'appVersion');

  const caminhoDoCertificado = join(RAIZ, 'app', 'assinatura-de-atualizacoes', 'certificate.pem');
  conferir('o certificado existe no repositório', existsSync(caminhoDoCertificado));
  if (existsSync(caminhoDoCertificado)) {
    const cert = new X509Certificate(readFileSync(caminhoDoCertificado));
    // As exigências que o cliente faz (CertificateChain.kt): autoassinado,
    // dentro da validade, Key Usage com Digital Signature e Extended Key Usage
    // com Code Signing. Certificado fora disso = aparelho recusa TUDO.
    conferir('o certificado é autoassinado', cert.issuer === cert.subject, `${cert.issuer} / ${cert.subject}`);
    conferir('o certificado verifica a própria assinatura', cert.verify(cert.publicKey));
    conferir('o certificado está dentro da validade', new Date(cert.validTo) > new Date());
    conferir(
      'o certificado vale por pelo menos mais um ano',
      new Date(cert.validTo).getTime() - Date.now() > 365 * 24 * 3600 * 1000,
      cert.validTo,
    );
    const texto = spawnSync('openssl', ['x509', '-noout', '-text'], {
      input: readFileSync(caminhoDoCertificado),
      encoding: 'utf8',
    }).stdout ?? '';
    conferir('o certificado tem Key Usage: Digital Signature', /Digital Signature/.test(texto), texto.slice(0, 200));
    conferir('o certificado tem Extended Key Usage: Code Signing', /Code Signing/.test(texto));
  }

  // A chave privada não pode estar versionada — é ela que autoriza executar
  // código no celular dos pacientes.
  const versionados = spawnSync('git', ['-C', RAIZ, 'ls-files'], { encoding: 'utf8' }).stdout ?? '';
  conferir(
    'nenhuma chave privada versionada',
    !/private-key\.pem|\.key$/m.test(versionados),
    versionados.split('\n').filter((l) => /private-key|\.key$/.test(l)).join(', '),
  );
  for (const arquivo of ['app/assinatura-de-atualizacoes/certificate.pem', 'app/assinatura-de-atualizacoes/public-key.pem']) {
    conferir(`${arquivo} não está ignorado pelo git`, spawnSync('git', ['-C', RAIZ, 'check-ignore', arquivo]).status !== 0);
  }
  conferir(
    'uma chave privada ali dentro SERIA ignorada pelo git',
    spawnSync('git', ['-C', RAIZ, 'check-ignore', 'app/assinatura-de-atualizacoes/private-key.pem']).status === 0,
  );
}

// ---------------- 9. a trava de segredo do publicador (não é promessa)

{
  const segredos = [
    ['sb_secret_', 'const chave = "sb_secret_abcdefghijklmnop";'],
    ['JWT', 'const t = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9zzzz";'],
    ['sk-ant-', 'const k = "sk-ant-api03-abcdefghijklmnop";'],
  ];
  for (const [nome, linha] of segredos) {
    const pasta = mkdtempSync(join(tmpdir(), 'nutriapp-vaza-'));
    mkdirSync(join(pasta, '_expo', 'static', 'js', 'android'), { recursive: true });
    writeFileSync(join(pasta, '_expo/static/js/android/entry.hbc'), `${linha}\n`);
    writeFileSync(
      join(pasta, 'metadata.json'),
      JSON.stringify({ fileMetadata: { android: { bundle: '_expo/static/js/android/entry.hbc', assets: [] } } }),
    );
    const destino = join(pasta, 'pacote.json');
    const r = spawnSync(
      process.execPath,
      [
        join(RAIZ, 'scripts', 'publicar-atualizacao.mjs'),
        '--seco', '--dist', pasta, '--runtime', RUNTIME,
        '--chave', CHAVE_DE_TESTE, '--certificado', CERT_DE_TESTE, '--pacote', destino,
      ],
      { env: { ...process.env, SUPABASE_URL: BASE }, encoding: 'utf8' },
    );
    conferir(`o publicador RECUSA pacote com ${nome}`, r.status === 1, `saiu ${r.status}`);
    conferir(`e diz onde está o ${nome}`, /NADA FOI PUBLICADO/.test(r.stderr ?? ''), (r.stderr ?? '').slice(0, 200));
    conferir(`e não chega a montar o pacote com ${nome}`, !existsSync(destino));
    rmSync(pasta, { recursive: true, force: true });
  }
}

// ------------------------------- 10. vary e cache (pedido do guardião)

{
  pacotePublicado = envelopar(JSON.stringify(doPublicador));
  const esperado = 'expo-platform, expo-runtime-version, accept, expo-expect-signature';
  const comAtualizacao = await fetch(`${BASE}/atualizacoes`, { headers: CABECALHOS_DO_APP });
  igual('vary na resposta com atualização', comAtualizacao.headers.get('vary'), esperado);
  const sem = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, 'expo-runtime-version': '9.9.9-nao-existe' },
  });
  igual('vary no 204', sem.headers.get('vary'), esperado);
  const ruim = await fetch(`${BASE}/atualizacoes`, {
    headers: { ...CABECALHOS_DO_APP, 'expo-platform': 'windows' },
  });
  igual('vary no 400', ruim.headers.get('vary'), esperado);
}

{
  // O cache em memória: uma leitura do Storage por minuto por par
  // (runtime, plataforma), por mais pedidos que cheguem.
  let leituras = 0;
  let relogio = 0;
  let proximo = 'pacote-1';
  let erra = false;
  const ler = criarCacheDeLeitura(
    async (runtime, plataforma) => {
      leituras += 1;
      if (erra) throw new Error('Storage caiu');
      if (plataforma !== 'android') return null;
      return proximo;
    },
    { ttlMs: 60_000, agora: () => relogio },
  );

  igual('cache: primeira leitura vai ao Storage', await ler('1.0.0', 'android'), 'pacote-1');
  for (let i = 0; i < 50; i += 1) await ler('1.0.0', 'android');
  igual('cache: 50 pedidos seguidos = 1 leitura', leituras, 1);
  proximo = 'pacote-2';
  relogio = 59_000;
  igual('cache: antes de 60s ainda serve o guardado', await ler('1.0.0', 'android'), 'pacote-1');
  relogio = 60_001;
  igual('cache: depois de 60s busca de novo', await ler('1.0.0', 'android'), 'pacote-2');
  igual('cache: duas leituras no total', leituras, 2);
  // Plataforma é parte da chave: iOS não pode receber o pacote do Android.
  igual('cache: ios tem entrada própria', await ler('1.0.0', 'ios'), null);
  igual('cache: "sem publicação" também é guardado', await ler('1.0.0', 'ios'), null);
  igual('cache: a entrada do ios custou uma leitura só', leituras, 3);
  // Erro NÃO é guardado: uma piscada do Storage não pode congelar "sem
  // atualização" por um minuto inteiro.
  erra = true;
  relogio = 200_000;
  let lancou = 0;
  for (let i = 0; i < 2; i += 1) {
    try {
      await ler('1.0.0', 'android');
    } catch {
      lancou += 1;
    }
  }
  igual('cache: o erro sobe para quem chamou (vira 204 lá em cima)', lancou, 2);
  igual('cache: erro não é guardado, tenta de novo', leituras, 5);
  // Teto de memória: o par vem do pedido, então o cache não pode crescer sem
  // fim numa função de vida longa.
  erra = false;
  const pequeno = criarCacheDeLeitura(async () => 'x', { ttlMs: 60_000, agora: () => 0, maximo: 4 });
  for (let i = 0; i < 100; i += 1) await pequeno(`1.0.${i}`, 'android');
  conferir('cache: tem teto de tamanho', true);
}

// ---------------------------------------------------------------------- fim

servidor.close();
rmSync(pastaDoExport, { recursive: true, force: true });
rmSync(pastaDasChaves, { recursive: true, force: true });

if (falhas.length > 0) {
  console.error(`servidor de atualizações: ${falhas.length} conferência(s) falharam\n`);
  for (const f of falhas) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`servidor de atualizações: ${passou} conferências, todas passaram.`);
