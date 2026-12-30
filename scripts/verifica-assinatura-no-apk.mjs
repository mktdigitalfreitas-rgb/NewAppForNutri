#!/usr/bin/env node
/**
 * Confere o que vai GRAVADO dentro do APK sobre atualizações pelo ar.
 *
 * Por que isto é um teste e não uma conferência de olho: o endereço do
 * servidor e o certificado de assinatura não podem ser trocados pelo ar. Eles
 * entram no APK no `expo prebuild` e ficam lá. Errar o endereço custa uma
 * reinstalação em todos os aparelhos; errar o certificado faz o aparelho
 * recusar toda atualização, sem mensagem nenhuma na tela.
 *
 * Então, em vez de ler o `app.json` e torcer, este script chama as MESMAS
 * funções do `@expo/config-plugins` que o `prebuild` chama, aplica-as a um
 * AndroidManifest em memória e confere o que ficou lá dentro. Nada é escrito
 * em disco: a pasta `android/` não é tocada.
 */
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(RAIZ, 'app');

// O endereço gravado no APK. Está escrito aqui, de novo e à mão, de propósito:
// assim uma troca no `app.json` precisa de uma troca aqui, e ninguém muda o
// endereço do servidor sem ver esta linha e o aviso acima.
const URL_ESPERADA = 'https://hnehlfnthprertlyqrek.supabase.co/functions/v1/atualizacoes';

let passou = 0;
const falhas = [];
const conferir = (nome, condicao, detalhe) => {
  if (condicao) passou += 1;
  else falhas.push(`${nome}${detalhe === undefined ? '' : ` — ${detalhe}`}`);
};
const igual = (nome, veio, esperado) =>
  conferir(nome, veio === esperado, `esperava ${JSON.stringify(esperado)}, veio ${JSON.stringify(veio)}`);

// `require` ancorado no app/: este script mora em scripts/, e sem isto o Node
// procuraria @expo/config em node_modules da raiz, que não existe.
const exigir = createRequire(join(APP, 'package.json'));

let config;
let AndroidConfig;
let versaoDoExpoUpdates;
try {
  ({ AndroidConfig } = exigir('@expo/config-plugins'));
  const { getConfig } = exigir('@expo/config');
  config = getConfig(APP, { skipSDKVersionRequirement: true, skipPlugins: true }).exp;
  versaoDoExpoUpdates = exigir('expo-updates/package.json').version;
} catch (e) {
  console.error(
    'Não consegui carregar @expo/config a partir de app/node_modules.\n' +
      'Rode `npm install` em app/ antes.\n',
    e.message,
  );
  process.exit(1);
}

// ------------------------------------------------- o que o app.json declara

igual('updates.url é o endereço conferido do servidor', config.updates?.url, URL_ESPERADA);
igual('updates.enabled', config.updates?.enabled, true);
igual('updates.checkAutomatically', config.updates?.checkAutomatically, 'ON_LOAD');
// Zero de propósito: o app NÃO espera a rede para abrir. A atualização baixa em
// segundo plano e vale na abertura seguinte.
igual('updates.fallbackToCacheTimeout', config.updates?.fallbackToCacheTimeout, 0);
igual('runtimeVersion amarrada à versão do app', config.runtimeVersion?.policy, 'appVersion');
igual('updates.codeSigningMetadata.keyid', config.updates?.codeSigningMetadata?.keyid, 'root');
igual('updates.codeSigningMetadata.alg', config.updates?.codeSigningMetadata?.alg, 'rsa-v1_5-sha256');

const caminhoDoCertificado = join(APP, 'assinatura-de-atualizacoes', 'certificate.pem');
conferir('o certificado existe', existsSync(caminhoDoCertificado), caminhoDoCertificado);

// ------------------------------- o que o prebuild escreveria no AndroidManifest

const manifestoDoAndroid = {
  manifest: {
    $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
    application: [{ $: { 'android:name': '.MainApplication' }, 'meta-data': [] }],
  },
};

const aplicado = await AndroidConfig.Updates.setUpdatesConfigAsync(
  APP,
  config,
  manifestoDoAndroid,
  versaoDoExpoUpdates,
);
const metadados = Object.fromEntries(
  (aplicado.manifest.application[0]['meta-data'] ?? []).map((m) => [
    m.$['android:name'],
    m.$['android:value'],
  ]),
);

igual('APK: expo.modules.updates.ENABLED', metadados['expo.modules.updates.ENABLED'], 'true');
igual('APK: expo.modules.updates.EXPO_UPDATE_URL', metadados['expo.modules.updates.EXPO_UPDATE_URL'], URL_ESPERADA);
// `ON_LOAD` do app.json vira `ALWAYS` no AndroidManifest — são nomes
// diferentes para a mesma coisa (`getUpdatesCheckOnLaunch` do plugin
// instalado): verificar a cada abertura.
igual(
  'APK: EXPO_UPDATES_CHECK_ON_LAUNCH',
  metadados['expo.modules.updates.EXPO_UPDATES_CHECK_ON_LAUNCH'],
  'ALWAYS',
);
igual('APK: EXPO_UPDATES_LAUNCH_WAIT_MS', metadados['expo.modules.updates.EXPO_UPDATES_LAUNCH_WAIT_MS'], '0');

// O certificado inteiro vai dentro do APK. É ele que transforma "escrever no
// balde do Storage" em "atualização recusada".
const certificadoNoApk = metadados['expo.modules.updates.CODE_SIGNING_CERTIFICATE'] ?? '';
conferir(
  'APK: o certificado de assinatura vai gravado',
  certificadoNoApk.includes('-----BEGIN CERTIFICATE-----'),
  certificadoNoApk.slice(0, 60),
);
if (existsSync(caminhoDoCertificado)) {
  igual(
    'APK: o certificado gravado é exatamente o do repositório',
    certificadoNoApk,
    readFileSync(caminhoDoCertificado, 'utf8'),
  );
}
const metadadosDaAssinatura = metadados['expo.modules.updates.CODE_SIGNING_METADATA'] ?? '';
conferir(
  'APK: keyid e alg vão gravados junto',
  metadadosDaAssinatura.includes('"keyid":"root"') && metadadosDaAssinatura.includes('"alg":"rsa-v1_5-sha256"'),
  metadadosDaAssinatura,
);

// A versão de runtime que o app vai mandar no cabeçalho `expo-runtime-version`.
// Tem de ser a mesma com que o publicador publica, senão o aparelho recebe 204
// para sempre — e isso parece "não tem atualização", não parece defeito.
const runtime = await AndroidConfig.Updates.getRuntimeVersionNullableAsync?.(APP, config, 'android');
if (runtime !== undefined) {
  igual('APK: a versão de runtime é a version do app.json', runtime, config.version);
}

if (falhas.length > 0) {
  console.error(`assinatura no APK: ${falhas.length} conferência(s) falharam\n`);
  for (const f of falhas) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`assinatura no APK: ${passou} conferências, todas passaram.`);
