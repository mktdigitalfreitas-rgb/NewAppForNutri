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
 * tempo de cada etapa. A etapa que vale é `primeiro-conteudo`: o quadro em
 * que a tela tem o que a pessoa veio ver (o nome dela, os números do dia).
 * `primeira-tela` é OUTRA coisa — é a moldura, que pode ser "Abrindo…" ou
 * esqueleto com roda girando. Confundir as duas já rendeu número errado no
 * relatório do dono, e por isso o script também LÊ O TEXTO DA TELA a cada
 * 40 ms: se a marca e o texto discordarem, o relatório mostra a discordância
 * em vez de escondê-la.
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
/** `--sem-rede` derruba a API depois de plantada a sessão: é o modo avião. */
const SEM_REDE = argumentos.includes('--sem-rede');
/**
 * O texto que prova que o conteúdo chegou (e não só a moldura). É "Seu dia"
 * na tela do paciente; na tela de entrada, o conteúdo é o formulário.
 */
const PROVA_PADRAO = opcao('prova', 'Seu dia');
let PROVA_DE_CONTEUDO = PROVA_PADRAO;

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

/**
 * O dia do paciente: é o que a tela "Hoje" pede em `/me/today`, e é o que faz
 * a diferença entre moldura e conteúdo. Sem isto, a régua só podia medir o
 * esqueleto — que é exatamente o erro que ela cometeu na rodada passada.
 */
const HOJE = {
  date: new Date().toISOString().slice(0, 10),
  settings: USUARIO.patient.settings,
  plan: [
    { id: 1, name: 'Café da manhã', time: '07:30', description: 'Ovos e fruta', substitutions: null, kcal: 350, done: true },
    { id: 2, name: 'Almoço', time: '12:30', description: 'Arroz, feijão, frango', substitutions: null, kcal: 650, done: false },
    { id: 3, name: 'Jantar', time: '19:30', description: 'Sopa de legumes', substitutions: null, kcal: 500, done: false },
  ],
  meals: [],
  routine: [],
  streak: 3,
  adherence: { state: 'partial', rate: 0.7 },
  totals: { kcal: 1297, protein_g: 70, carb_g: 120, fat_g: 40, meals: 2 },
  goals: { kcal: 1700, proteinG: 110, carbG: 180, fatG: 55 },
  lastWeight: { weightKg: 72.4, date: new Date().toISOString().slice(0, 10) },
  targetWeightKg: 68,
  milestones: { novo: null },
};

/**
 * A sonda, injetada na página servida: lê o TEXTO da tela a cada 40 ms.
 *
 * É ela que impede a régua de mentir: se a marca do app disser que há
 * conteúdo e a tela ainda estiver dizendo "Abrindo…", os dois números saem
 * lado a lado no relatório e a diferença fica visível.
 *
 * Com `recarregando` ligado, a sonda faz ainda uma segunda coisa: assim que o
 * conteúdo aparece, ela RECARREGA a página. A primeira passagem serve só para
 * encher o aparelho (sessão, plano do dia, lembretes) e a segunda é a medida
 * — que é a abertura real do dono, que já usou o app antes. Tem de ser no
 * mesmo Chrome: encerrado o navegador, o que o app guardou nem sempre chega
 * ao disco, e a régua acabaria medindo a rede achando que media o disco.
 */
function sonda(recarregando) {
  const recarga = recarregando
    ? "if(fase===1){sessionStorage.setItem('nutriapp.fase','2');setTimeout(function(){location.reload();},800);}"
    : '';
  return `<script>(function(){
    var alvo=${JSON.stringify(PROVA_DE_CONTEUDO)};
    var fase=sessionStorage.getItem('nutriapp.fase')?2:1;
    console.log('ABERTURA-SONDA fase='+fase+' guardado='+Object.keys(localStorage).join(','));
    var inicio=performance.now();
    var relogio=setInterval(function(){
      var texto=document.body?document.body.innerText:'';
      if(texto.indexOf(alvo)>=0){
        clearInterval(relogio);
        console.log('ABERTURA-SONDA texto-na-tela='+Math.round(performance.now())+'ms ('+alvo+')');
        ${recarga}
      } else if(performance.now()-inicio>30000){
        clearInterval(relogio);
        console.log('ABERTURA-SONDA texto-na-tela=NUNCA (30 s olhando, sem achar: '+JSON.stringify(texto.slice(0,120))+')');
        ${recarga}
      }
    },40);
  })();</script>`;
}

/** Ligada só durante a medição da segunda abertura. Ver `sonda`. */
let recarregandoNaSonda = false;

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

/** Pedidos vistos pela API de mentira na medição em curso. */
let pedidos = [];
let inicioDaMedicao = Date.now();

function servir() {
  return new Promise((resolve) => {
    const servidor = createServer((req, res) => {
      const url = new URL(req.url, `http://localhost:${PORTA}`);

      // A API de mentira, com atraso controlado. `/me/today` responde o dia
      // do paciente; o resto responde a identidade.
      if (url.pathname.startsWith('/api/')) {
        /*
          QUEM PEDIU O QUÊ, E QUANDO.

          A régua media o tempo das etapas, mas não dizia QUAIS pedidos saem
          durante a abertura — e essa é a pergunta que volta a cada rodada
          ("isto não voltou para o caminho da abertura, voltou?"). Agora a API
          de mentira anota cada pedido com o instante dele, e o relatório
          imprime a lista em ordem. Um pedido novo aparecendo antes do
          conteúdo é visível sem ninguém precisar ler o código.
        */
        pedidos.push({
          caminho: url.pathname.replace('/api', ''),
          em: Date.now() - inicioDaMedicao,
        });
        // Modo avião: a conexão cai, como cai no celular sem rede.
        if (SEM_REDE) {
          req.destroy();
          return;
        }
        const corpo =
          RESPOSTA !== 200
            ? JSON.stringify({ error: 'sessao_expirou', message: 'A sua sessão expirou.' })
            : url.pathname.startsWith('/api/me/today')
              ? JSON.stringify(HOJE)
              : url.pathname.startsWith('/api/me/reminders')
                ? JSON.stringify({ meals: [] })
                : JSON.stringify(USUARIO);
        setTimeout(() => {
          res.writeHead(RESPOSTA, { 'Content-Type': 'application/json' });
          res.end(corpo);
        }, ATRASO);
        return;
      }

      // A página que planta a sessão guardada e abre o app, como faz quem
      // abre o app já tendo entrado antes.
      if (url.pathname === '/preparar') {
        res.writeHead(200, { 'Content-Type': TIPOS['.html'] });
        res.end(
          `<!doctype html><meta charset="utf-8"><script>
            ${url.searchParams.get('manter') === 'sim' ? '/* mantém o que o aparelho já guardou: é a SEGUNDA abertura */' : 'localStorage.clear();'}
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
      const tipo = TIPOS[extname(arquivo)] ?? 'application/octet-stream';
      // `no-store`: na segunda abertura o navegador baixa o JS de novo, como
      // o celular lê o pacote do disco de novo. Sem isto a recarga partiria
      // com tudo em memória e o número sairia bonito por motivo errado.
      res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-store' });
      if (extname(arquivo) === '.html') {
        // A sonda entra na página servida: é ela que lê o texto da tela, e
        // não depende de nada que o app diga sobre si mesmo.
        res.end(readFileSync(arquivo, 'utf8').replace('<head>', `<head>${sonda(recarregandoNaSonda)}`));
        return;
      }
      res.end(readFileSync(arquivo));
    });
    servidor.listen(PORTA, () => resolve(servidor));
  });
}

function abrirNoChrome(caminho, segundos, perfil) {
  return new Promise((resolve) => {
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
    // SIGTERM e não SIGKILL: o Chrome precisa de um instante para gravar o
    // `localStorage` em disco, e é ele que faz a SEGUNDA abertura ter o que
    // ler. Com SIGKILL o cache da primeira abertura se perdia, e a régua
    // media de novo a rede, achando que media o disco. O SIGKILL fica como
    // rede de segurança, dois segundos depois.
    const fim = setTimeout(() => {
      chrome.kill('SIGTERM');
      setTimeout(() => chrome.kill('SIGKILL'), 2000);
    }, segundos * 1000);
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

/**
 * Uma medição.
 *
 * Com `aquecer`, o app é aberto UMA VEZ antes (mesmo perfil do Chrome, mesmo
 * armazenamento) e só a segunda abertura é cronometrada. É o caso real do
 * dono: ele já entrou, já usou, e abre o app de novo. A primeira abertura da
 * vida do app não tem como ter nada guardado, e continua medida à parte.
 */
async function medir(nome, caminho, { aquecer = false, prova = PROVA_PADRAO } = {}) {
  PROVA_DE_CONTEUDO = prova;
  const segundos = Math.ceil(ATRASO / 1000) + 10;
  const perfil = join(tmpdir(), `nutriapp-chrome-${Date.now()}-${Math.round(Math.random() * 1e6)}`);
  recarregandoNaSonda = aquecer;
  pedidos = [];
  inicioDaMedicao = Date.now();
  const saida = await abrirNoChrome(caminho, aquecer ? segundos * 2 : segundos, perfil);
  recarregandoNaSonda = false;
  let linhas = linhasDeAbertura(saida);
  if (aquecer) {
    // Fora a primeira passagem, que serviu só para encher o aparelho.
    const inicio = linhas.findIndex((l) => l.includes('fase=2'));
    if (inicio >= 0) linhas = linhas.slice(inicio);
  }
  console.log(`\n=== ${nome} (API respondendo em ${ATRASO} ms) ===`);
  if (linhas.length === 0) {
    console.log('  Nenhuma linha ABERTURA foi impressa.');
    console.log(saida.split('\n').slice(-15).join('\n'));
    return;
  }
  for (const linha of linhas) console.log(`  ${linha}`);
  if (!linhas.some((l) => l.includes('texto-na-tela='))) {
    console.log('  ATENÇÃO: o conteúdo não chegou a aparecer nesta abertura.');
  }
  if (pedidos.length > 0) {
    // Os tempos contam do disparo do Chrome, então valem em ORDEM e em
    // distância entre si; o zero deles não é o zero das marcas.
    console.log(
      `  pedidos à API: ${pedidos.map((p) => `${p.caminho}@${p.em}ms`).join(' → ')}`,
    );
  } else {
    console.log('  pedidos à API: nenhum.');
  }
}

const servidor = await servir();
if (!SEM_CONSTRUIR || !existsSync(SAIDA)) construir();

await medir('2ª abertura de quem já entrou (sessão E dia guardados) — É ESTE O NÚMERO', '/preparar?manter=sim', {
  aquecer: true,
});
await medir('1ª abertura de quem já entrou (sessão guardada, nada em cache)', '/preparar');
await medir('abertura de quem já entrou, sem identidade guardada', '/preparar?identidade=nao');
await medir('abertura de quem nunca entrou', '/preparar?sessao=nao', {
  prova: 'Acompanhamento nutricional',
});

servidor.close();
process.exit(0);
