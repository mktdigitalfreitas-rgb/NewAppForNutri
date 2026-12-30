#!/usr/bin/env node
/**
 * Publica uma atualização pelo ar: `npm run publicar:atualizacao`.
 *
 * É isto que roda a cada mudança de tela, texto ou lógica em JavaScript, para
 * o dono não precisar instalar APK nenhum. O que ele faz, em ordem:
 *
 *   1. `npx expo export --platform android` dentro de `app/` → `app/dist`;
 *   2. lê `dist/metadata.json` e calcula, para o bundle e cada ativo, o
 *      SHA-256 em base64url (o campo `hash` do protocolo) e a chave md5;
 *   3. sobe cada arquivo para o Storage, pulando o que já está lá — o caminho
 *      é o próprio hash, então subir duas vezes o mesmo arquivo não duplica;
 *   4. monta o manifesto e o sobe como `manifest.json` daquele runtime;
 *   5. imprime o que publicou.
 *
 * SEGREDO: a chave de serviço vem do AMBIENTE (`SUPABASE_SERVICE_ROLE_KEY`),
 * nunca deste arquivo e nunca de arquivo versionado. Ela não entra no
 * manifesto nem em nada que o app receba.
 *
 *   SUPABASE_SERVICE_ROLE_KEY=... npm run publicar:atualizacao
 *
 * Opções:
 *   --seco              calcula e imprime o manifesto SEM subir nada
 *   --sem-export        usa o `dist/` que já existe, sem reexportar
 *   --dist <pasta>      outra pasta de export (padrão: app/dist)
 *   --runtime <versao>  outra versão de runtime (padrão: versão do app.json)
 *   --plataforma <p>    android (padrão) ou ios
 *   --balde <nome>      outro balde do Storage (padrão: atualizacoes)
 */
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// O mesmo módulo que a função do Supabase usa para responder: uma única
// implementação de hash e de caminho, publicando e servindo. Se as duas
// divergirem, o app descarta a atualização em silêncio.
const NUCLEO = join(RAIZ, 'supabase', 'functions', 'atualizacoes', 'manifesto.ts');
let nucleo;
try {
  nucleo = await import(`file://${NUCLEO}`);
} catch (e) {
  console.error(
    'Não consegui carregar supabase/functions/atualizacoes/manifesto.ts.\n' +
      'Este script precisa de Node >= 22.18 (que lê TypeScript direto).\n' +
      `Node atual: ${process.version}\n`,
    e.message,
  );
  process.exit(1);
}
const { hashDeAtivo, caminhoDoAtivo, caminhoDoManifesto } = nucleo;

// ---------------------------------------------------------------- argumentos

function opcao(nome, padrao) {
  const i = process.argv.indexOf(`--${nome}`);
  return i === -1 ? padrao : process.argv[i + 1];
}
const temFlag = (nome) => process.argv.includes(`--${nome}`);

const SECO = temFlag('seco') || temFlag('dry-run');
const SEM_EXPORT = temFlag('sem-export');
const PLATAFORMA = opcao('plataforma', 'android');
const BALDE = opcao('balde', process.env.BALDE_DE_ATUALIZACOES ?? 'atualizacoes');
const PASTA_DO_EXPORT = opcao('dist', join(RAIZ, 'app', 'dist'));

// O endereço do projeto não é segredo (já está em PUBLICAR.md e no app.json do
// APK); a chave, sim, e ela só vem do ambiente.
const URL_DO_SUPABASE = (
  process.env.SUPABASE_URL ?? 'https://hnehlfnthprertlyqrek.supabase.co'
).replace(/\/$/, '');
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

/**
 * A versão de runtime. Com `runtimeVersion: { policy: "appVersion" }` no
 * app.json, ela é a `version` do app — e tem de ser exatamente a que está
 * gravada no APK, senão o aparelho recebe 204 para sempre.
 */
function versaoDeRuntime() {
  const daLinha = opcao('runtime', null);
  if (daLinha) return daLinha;
  const appJson = JSON.parse(readFileSync(join(RAIZ, 'app', 'app.json'), 'utf8'));
  const expo = appJson.expo ?? {};
  const politica = expo.runtimeVersion?.policy ?? (typeof expo.runtimeVersion === 'string' ? null : 'appVersion');
  if (typeof expo.runtimeVersion === 'string') return expo.runtimeVersion;
  if (politica !== 'appVersion') {
    console.error(
      `app.json usa runtimeVersion.policy "${politica}", que este script não sabe calcular.\n` +
        'Passe --runtime com o valor gravado no APK.',
    );
    process.exit(1);
  }
  if (!expo.version) {
    console.error('app.json sem expo.version: passe --runtime.');
    process.exit(1);
  }
  return expo.version;
}

// ------------------------------------------------------------------ arquivos

const TIPOS = {
  '.js': 'application/javascript',
  '.hbc': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf',
};

function tipoDoArquivo(ext) {
  const comPonto = ext.startsWith('.') ? ext : `.${ext}`;
  return TIPOS[comPonto.toLowerCase()] ?? 'application/octet-stream';
}

/**
 * Descreve um arquivo do export como ativo do manifesto.
 *
 * `hash` é o SHA-256 em base64url, que o app confere depois de baixar. `key` é
 * o md5 em hexadecimal do conteúdo — é como o expo-updates referencia o ativo
 * a partir do código do app, e é também o nome que o próprio export usa em
 * `assets/<md5>`.
 */
async function descreverAtivo({ caminhoRelativo, ext, ehLaunchAsset, runtime }) {
  const caminho = join(PASTA_DO_EXPORT, caminhoRelativo);
  if (!existsSync(caminho)) {
    throw new Error(`arquivo do export não encontrado: ${caminhoRelativo}`);
  }
  const bytes = readFileSync(caminho);
  const hash = await hashDeAtivo(new Uint8Array(bytes));
  const key = createHash('md5').update(bytes).digest('hex');
  const ativo = {
    hash,
    key,
    contentType: ehLaunchAsset ? 'application/javascript' : tipoDoArquivo(ext),
    url: `${URL_DO_SUPABASE}/storage/v1/object/public/${BALDE}/${caminhoDoAtivo(runtime, PLATAFORMA, hash)}`,
  };
  // §Manifest body: o `fileExtension` do launchAsset é ignorado e DEVE ser
  // omitido; nos demais ele vai com o ponto na frente.
  if (!ehLaunchAsset && ext) ativo.fileExtension = ext.startsWith('.') ? ext : `.${ext}`;
  return { ativo, bytes, caminhoRelativo };
}

/** Lê o metadata.json do export e devolve bundle + ativos já descritos. */
export async function montarManifesto(runtime) {
  const metadataPath = join(PASTA_DO_EXPORT, 'metadata.json');
  if (!existsSync(metadataPath)) {
    throw new Error(
      `${metadataPath} não existe. Rode sem --sem-export, ou aponte --dist para a pasta certa.`,
    );
  }
  const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'));
  const doPlataforma = metadata.fileMetadata?.[PLATAFORMA];
  if (!doPlataforma?.bundle) {
    throw new Error(
      `O export em ${PASTA_DO_EXPORT} não tem bundle para "${PLATAFORMA}".\n` +
        'Um export de web (output: single) não serve: use --platform android.',
    );
  }

  const arquivos = [];
  const launch = await descreverAtivo({
    caminhoRelativo: doPlataforma.bundle,
    ext: extname(doPlataforma.bundle),
    ehLaunchAsset: true,
    runtime,
  });
  arquivos.push(launch);
  for (const ativo of doPlataforma.assets ?? []) {
    arquivos.push(
      await descreverAtivo({
        caminhoRelativo: ativo.path,
        ext: ativo.ext ? `.${String(ativo.ext).replace(/^\./, '')}` : '',
        ehLaunchAsset: false,
        runtime,
      }),
    );
  }

  const manifesto = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    runtimeVersion: runtime,
    launchAsset: launch.ativo,
    assets: arquivos.slice(1).map((a) => a.ativo),
    metadata: {},
    extra: {},
  };
  return { manifesto, arquivos };
}

// ------------------------------------------------------------------- storage

function exigirChave() {
  if (CHAVE) return;
  console.error(
    'Falta SUPABASE_SERVICE_ROLE_KEY no ambiente.\n' +
      'Ela NÃO fica em arquivo do projeto. Rode assim:\n' +
      '  SUPABASE_SERVICE_ROLE_KEY=... npm run publicar:atualizacao\n' +
      'Para só conferir o que seria publicado, use --seco.',
  );
  process.exit(1);
}

const autorizacao = () => ({ authorization: `Bearer ${CHAVE}`, apikey: CHAVE });

async function jaExiste(caminho) {
  const r = await fetch(`${URL_DO_SUPABASE}/storage/v1/object/info/${BALDE}/${caminho}`, {
    headers: autorizacao(),
  });
  return r.ok;
}

async function subir(caminho, bytes, contentType, cacheControl) {
  const r = await fetch(`${URL_DO_SUPABASE}/storage/v1/object/${BALDE}/${caminho}`, {
    method: 'POST',
    headers: {
      ...autorizacao(),
      'content-type': contentType,
      'cache-control': cacheControl,
      'x-upsert': 'true',
    },
    body: bytes,
  });
  if (!r.ok) {
    const detalhe = await r.text().catch(() => '');
    throw new Error(`Storage recusou ${caminho}: ${r.status} ${detalhe.slice(0, 300)}`);
  }
}

// ---------------------------------------------------------------------- main

async function principal() {
  const runtime = versaoDeRuntime();

  if (!SEM_EXPORT && !SECO) {
    console.log('· exportando o app (npx expo export --platform android)...');
    const r = spawnSync('npx', ['expo', 'export', '--platform', PLATAFORMA, '--clear'], {
      cwd: join(RAIZ, 'app'),
      stdio: 'inherit',
      shell: true,
    });
    if (r.status !== 0) {
      console.error('O export falhou. Nada foi publicado.');
      process.exit(1);
    }
  }

  const { manifesto, arquivos } = await montarManifesto(runtime);

  console.log(`\nruntime ${runtime} · plataforma ${PLATAFORMA} · balde ${BALDE}`);
  console.log(`bundle: ${arquivos[0].caminhoRelativo} (${arquivos[0].bytes.length} bytes)`);
  console.log(`ativos: ${manifesto.assets.length}`);

  if (SECO) {
    console.log('\n--seco: nada foi enviado. Manifesto que seria publicado:\n');
    console.log(JSON.stringify(manifesto, null, 2));
    return;
  }

  exigirChave();

  let enviados = 0;
  let pulados = 0;
  for (const { ativo, bytes } of arquivos) {
    const caminho = caminhoDoAtivo(runtime, PLATAFORMA, ativo.hash);
    if (await jaExiste(caminho)) {
      pulados += 1;
      continue;
    }
    // Ativo endereçado por conteúdo nunca muda no mesmo endereço: cache longo,
    // como o protocolo recomenda (§Asset response headers).
    await subir(caminho, bytes, ativo.contentType, 'public, max-age=31536000, immutable');
    enviados += 1;
  }

  // O manifesto, ao contrário, muda a cada publicação: cache zero, senão a
  // atualização de hoje só chega quando a CDN resolver esquecer a de ontem.
  await subir(
    caminhoDoManifesto(runtime, PLATAFORMA),
    Buffer.from(JSON.stringify(manifesto)),
    'application/json',
    'no-cache, max-age=0',
  );

  console.log(`\npublicado: ${enviados} arquivo(s) novo(s), ${pulados} já estava(m) lá`);
  console.log(`manifesto: ${caminhoDoManifesto(runtime, PLATAFORMA)} (id ${manifesto.id})`);
  console.log(
    '\nNo celular: feche o app, abra (baixa em segundo plano), feche e abra de novo.',
  );
}

// Importado pelo teste, não executa; rodado na mão, executa.
if (process.argv[1] && process.argv[1].endsWith('publicar-atualizacao.mjs')) {
  await principal();
}
