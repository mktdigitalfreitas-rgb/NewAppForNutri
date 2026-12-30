#!/usr/bin/env node
/**
 * Quanto tempo o app leva para abrir — medido, não estimado.
 *
 * O dono diz que "o app demora a abrir", e duas otimizações anteriores (a
 * partida a frio da API e o peso do pacote) não mudaram o que ele sente. Este
 * script existe para que a próxima resposta seja um número e não um palpite.
 *
 * COMO ELE MEDE. Exporta o app para a web, serve o resultado junto de uma API
 * de mentira com atraso controlado, abre tudo no Chrome sem janela e lê as
 * linhas `ABERTURA …` que `src/estado/abertura.ts` imprime. O que sai é o
 * tempo de cada etapa e, principalmente, `primeiro-conteudo` — o primeiro
 * pixel de conteúdo, que é o que a pessoa chama de "abriu".
 *
 * O QUE ELE NÃO MEDE. O aparelho de verdade. A web não tem a partida da
 * máquina de JavaScript do Hermes nem a splash nativa, então o número
 * absoluto é menor do que o do celular. O que vale aqui é a COMPARAÇÃO entre
 * antes e depois na mesma régua, e o formato das etapas — que no celular é o
 * mesmo, porque o código é o mesmo.
 *
 * Uso:
 *   node scripts/medir-abertura.mjs                 constrói e mede
 *   node scripts/medir-abertura.mjs --sem-construir  reaproveita a última construção
 *   node scripts/medir-abertura.mjs --atraso 3000    API respondendo em 3 s
 *   node scripts/medir-abertura.mjs --rotulo depois  nome da medição no relatório
 */
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const argumentos = process.argv.slice(2);
function opcao(nome, padrao) {
  const i = argumentos.indexOf(`--${nome}`);
  return i === -1 ? padrao : argumentos[i + 1];
}
const SEM_CONSTRUIR = argumentos.includes('--sem-construir');
const ATRASO = Number(opcao('atraso', '1500'));
const ROTULO = opcao('rotulo', 'medicao');
const PORTA = Number(opcao('porta', '4599'));
const SAIDA = opcao('saida', join(tmpdir(), `nutriapp-abertura-${ROTULO}`));
/** `--resposta 401` finge sessão revogada: serve para ver a tela cair fora. */
const RESPOSTA = Number(opcao('resposta', '200'));

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
};

/** Um token que parece de verdade; a API de mentira aceita qualquer um. */
const TOKEN = 'medicao.de.abertura';

const USUARIO = {
  user: {
    id: 1,
    name: 'Paciente de Medição',
    email: 'medicao@exemplo.com',
    role: 'patient',
    mustChangePassword: false,
  },
  patient: {
    id: 1,
    name: 'Paciente de Medição',
    email: 'medicao@exemplo.com',
    status: 'active',
    birthDate: null,
    heightCm: null,
    goal: null,
    settings: {
      showCalories: true,
      showWeight: true,
      diaryEnabled: true,
      messagesEnabled: true,
      measurementsEnabled: true,
      hungerMoodEnabled: true,
      shoppingListEnabled: true,
      milestonesEnabled: true,
    },
  },
  nextStep: 'home',
};

function construir() {
  console.log('› construindo a versão web (isto demora)…');
  const r = spawnSync(
    'npx',
    ['expo', 'export', '--platform', 'web', '--output-dir', SAIDA, '--clear'],
    {
      cwd: join(RAIZ, 'app'),
      stdio: 'inherit',
      env: {
        ...process.env,
        EXPO_PUBLIC_MEDIR_ABERTURA: '1',
        EXPO_PUBLIC_API_URL: `http://localhost:${PORTA}/api`,
      },
    },
  );
  if (r.status !== 0) {
    console.error('A construção falhou.');
    process.exit(1);
  }
}

function servir() {
  return new Promise((resolve) => {
    const servidor = createServer((req, res) => {
      const url = new URL(req.url, `http://localhost:${PORTA}`);

      // A API de mentira: responde o que `/auth/me` responde, com atraso.
      if (url.pathname.startsWith('/api/')) {
        setTimeout(() => {
          res.writeHead(RESPOSTA, { 'Content-Type': 'application/json' });
          res.end(
            RESPOSTA === 200
              ? JSON.stringify(USUARIO)
              : JSON.stringify({ error: 'sessao_expirou', message: 'A sua sessão expirou.' }),
          );
        }, ATRASO);
        return;
      }

      // A página que planta a sessão guardada e abre o app, como faz quem
      // abre o app já tendo entrado antes.
      if (url.pathname === '/preparar') {
        res.writeHead(200, { 'Content-Type': TIPOS['.html'] });
        res.end(
          `<!doctype html><meta charset="utf-8"><script>
            localStorage.clear();
            ${url.searchParams.get('sessao') === 'nao' ? '' : `localStorage.setItem('nutriapp.token', ${JSON.stringify(TOKEN)});`}
            ${url.searchParams.get('identidade') === 'nao' ? '' : `localStorage.setItem('nutriapp.guardado.sessao.identidade', ${JSON.stringify(JSON.stringify(USUARIO))});`}
            location.replace('/');
          </script>`,
        );
        return;
      }

      const caminho = normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
      let arquivo = join(SAIDA, caminho);
      if (!existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(SAIDA, 'index.html');
      res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
      res.end(readFileSync(arquivo));
    });
    servidor.listen(PORTA, () => resolve(servidor));
  });
}

function abrirNoChrome(caminho, segundos) {
  return new Promise((resolve) => {
    const perfil = join(tmpdir(), `nutriapp-chrome-${Date.now()}`);
    const chrome = spawn(
      'google-chrome',
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--no-first-run',
        '--disable-extensions',
        `--user-data-dir=${perfil}`,
        '--enable-logging=stderr',
        '--v=0',
        '--window-size=390,844',
        `http://localhost:${PORTA}${caminho}`,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    let saida = '';
    chrome.stderr.on('data', (p) => {
      saida += p.toString();
    });
    const fim = setTimeout(() => chrome.kill('SIGKILL'), segundos * 1000);
    chrome.on('exit', () => {
      clearTimeout(fim);
      resolve(saida);
    });
  });
}

function linhasDeAbertura(saida) {
  return saida
    .split('\n')
    .map((linha) => /"(ABERTURA[^"]*)"/.exec(linha)?.[1])
    .filter(Boolean);
}

async function medir(nome, caminho) {
  const segundos = Math.ceil(ATRASO / 1000) + 10;
  const saida = await abrirNoChrome(caminho, segundos);
  const linhas = linhasDeAbertura(saida);
  const resumo = linhas.find((l) => l.startsWith('ABERTURA-RESUMO'));
  console.log(`\n=== ${nome} (API respondendo em ${ATRASO} ms) ===`);
  if (!resumo) {
    console.log('  Nenhuma linha ABERTURA foi impressa. Etapas vistas:');
    linhas.forEach((l) => console.log(`  ${l}`));
    if (linhas.length === 0) console.log(saida.split('\n').slice(-15).join('\n'));
    return;
  }
  for (const linha of linhas) console.log(`  ${linha}`);
}

const servidor = await servir();
if (!SEM_CONSTRUIR || !existsSync(SAIDA)) construir();

await medir('abertura de quem já entrou (sessão guardada)', '/preparar');
await medir('abertura de quem já entrou, sem identidade guardada', '/preparar?identidade=nao');
await medir('abertura de quem nunca entrou', '/preparar?sessao=nao');

servidor.close();
process.exit(0);
