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
import { timingSafeEqual } from 'node:crypto';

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

/**
 * Quanto já se passou quando a PRIMEIRA linha nossa roda.
 *
 * Em ESM todos os `import` acima são avaliados antes do corpo deste arquivo,
 * e `performance.now()` conta a partir do nascimento do isolado. Então este
 * número é o custo que não está nas nossas mãos: subir o runtime e carregar
 * as sete bibliotecas npm declaradas lá em cima. Ele entra no relatório de
 * partida (ver `iniciar`) para que o teto do que dá para melhorar seja
 * visível, e não suposto.
 */
const MODULO_AVALIADO = performance.now();

const BALDE_DO_CODIGO = 'codigo';
const CAMINHO_DO_CODIGO = 'api-bundle.mjs';
const CABECALHO_DE_CORRELACAO = 'x-correlacao';
/**
 * O relatório de tempos da partida a frio, e a senha para pedi-lo.
 *
 * REGRA QUE NÃO SE CRUZA: aqui só entra tempo de PARTIDA — o que custou subir
 * a instância, calculado uma vez e constante até ela morrer. Tempo POR PEDIDO
 * nunca entra neste cabeçalho, nem "só para depurar": um relógio que varia
 * com o que o pedido faz vira canal lateral sobre quem está do outro lado
 * (usuário existe ou não, senha quase certa, consulta que achou linha). Se um
 * dia alguém precisar medir pedido, que seja no log da função, atrás de
 * autenticação, e não numa resposta que o cliente lê.
 *
 * Quem lê: só quem manda `x-medir` com o valor de `app_config.medir_partida`.
 * Sem essa chave no banco, o cabeçalho não sai para ninguém — falha fechado,
 * que é o estado normal: a chave só existe enquanto alguém está medindo.
 * `x-partida` NÃO entra em `Access-Control-Expose-Headers` de propósito: JS de
 * outra origem não o lê; `curl` e o app nativo leem.
 */
const CABECALHO_DE_PARTIDA = 'x-partida';
const CABECALHO_DE_MEDICAO = 'x-medir';
const CHAVE_DA_MEDICAO = 'medir_partida';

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

/**
 * As três chaves de `app_config` numa consulta só.
 *
 * Eram três `select ... eq ... single()` em fila — três idas e voltas até o
 * PostgREST antes de a API existir, uma esperando a outra sem precisar. São
 * sempre as mesmas três chaves, então vão juntas num `in`.
 */
async function segredos(chaves: string[], obrigatorias: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  const { data, error } = await supabase.from('app_config').select('key,value').in('key', chaves);
  if (!error) {
    for (const linha of (data ?? []) as Array<{ key: string; value: unknown }>) {
      if (linha.value === null || linha.value === undefined) continue;
      mapa.set(linha.key, String(linha.value));
    }
  }
  if (!error && obrigatorias.every((chave) => mapa.has(chave))) return mapa;

  // Rede de segurança: uma chave a cada consulta, do jeito antigo — mas todas
  // ao mesmo tempo, que é o que importa aqui. Só se chega aqui quando a
  // consulta em bloco falha ou volta sem o que é OBRIGATÓRIO; chave opcional
  // ausente (`cors_origin`, `medir_partida`) é caso normal e não paga este
  // preço. O custo é o de UMA espera, e assim nenhuma surpresa do PostgREST
  // derruba a partida.
  const linhas = await Promise.all(
    chaves.map(async (chave) => {
      const r = await supabase.from('app_config').select('value').eq('key', chave).maybeSingle();
      return [chave, r.data?.value] as const;
    }),
  );
  for (const [chave, valor] of linhas) {
    if (valor === null || valor === undefined) continue;
    mapa.set(chave, String(valor));
  }
  return mapa;
}

/** Baixa o pacote da API do Storage e já o devolve como texto. */
async function baixarCodigo(): Promise<string> {
  const { data, error } = await supabase.storage.from(BALDE_DO_CODIGO).download(CAMINHO_DO_CODIGO);
  if (error || !data) throw new Error(`sem o código da API: ${error?.message}`);
  return new TextDecoder().decode(new Uint8Array(await data.arrayBuffer()));
}

/** O relatório da última partida a frio, em milissegundos. Ver `iniciar`. */
let relatorioDaPartida = '';
/** O valor que `x-medir` precisa trazer para o relatório sair. Ver acima. */
let segredoDaMedicao = '';

/**
 * Confere `x-medir` contra `app_config.medir_partida`, em tempo constante.
 *
 * Sem chave no banco, ninguém mede — é o estado normal. A comparação byte a
 * byte com `timingSafeEqual` exige mesmo tamanho, então o tamanho é conferido
 * antes; isso revela só o comprimento de um valor que, de resto, é segredo.
 */
function pediuAMedicao(valor: string | null): boolean {
  if (!segredoDaMedicao || !valor) return false;
  const a = new TextEncoder().encode(valor);
  const b = new TextEncoder().encode(segredoDaMedicao);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Mede uma etapa da partida e a acrescenta ao relatório. */
async function etapa<T>(nome: string, trabalho: () => Promise<T>): Promise<T> {
  const comeco = performance.now();
  try {
    return await trabalho();
  } finally {
    etapas.push(`${nome}=${Math.round(performance.now() - comeco)}`);
  }
}
const etapas: string[] = [];

async function iniciar(): Promise<Fastify> {
  const comeco = performance.now();
  etapas.length = 0; // uma partida que deu errado não suja a próxima

  // A configuração e o código da API não dependem um do outro: saem juntos.
  // Em fila eram quatro idas e voltas de rede antes de a API existir (três
  // consultas de segredo, uma por chave, mais o download do pacote); agora
  // são duas chamadas em paralelo, ou seja, UMA espera.
  //
  // Os segredos nasceram dentro do Postgres, com `gen_random_bytes`: ninguém
  // os digitou e ninguém os viu passar.
  const [config, codigo] = await etapa('config+codigo', () =>
    Promise.all([
      segredos(
        ['jwt_secret', 'database_url', 'cors_origin', CHAVE_DA_MEDICAO],
        ['jwt_secret'],
      ),
      baixarCodigo(),
    ]),
  );

  segredoDaMedicao = config.get(CHAVE_DA_MEDICAO) ?? '';

  const jwt = config.get('jwt_secret');
  const banco = config.get('database_url') ?? Deno.env.get('SUPABASE_DB_URL');
  if (!jwt) throw new Error('sem o segredo das sessões');
  if (!banco) throw new Error('sem a conexão do banco');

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
    CORS_ORIGIN: config.get('cors_origin') ?? '',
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

  const modulo = await etapa('importar', () => {
    const fonte = new TextEncoder().encode(prologo + codigo);
    // Um módulo só entra aqui por `data:` — `blob:` este runtime recusa.
    return import(`data:text/javascript;base64,${paraBase64(fonte)}`);
  });
  const app: Fastify = await etapa('buildApp', () => modulo.buildApp());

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

  // `app.ready()` e a primeira conexão com o Postgres, juntas.
  //
  // O `pg.Pool` não abre nada ao ser criado: quem paga o TCP, o TLS e a
  // autenticação do banco é a PRIMEIRA consulta — ou seja, o primeiro pedido
  // de verdade do usuário, depois de ele já ter esperado a partida inteira.
  // Aqui essa conexão é aberta junto com o `ready`, e fica ociosa no pool
  // (30 s) esperando o pedido que vem logo atrás. Se falhar, não é motivo
  // para derrubar a partida: o pedido real tentará de novo e aí sim o erro
  // aparece com o contexto dele.
  await etapa('ready+banco', () =>
    Promise.all([
      app.ready(),
      (async () => {
        try {
          await app.db?.get('select 1');
        } catch (erro) {
          console.error('a conexão do banco não aqueceu', erro);
        }
      })(),
    ]),
  );

  relatorioDaPartida =
    `total=${Math.round(performance.now() - comeco)} ` +
    `runtime+npm=${Math.round(MODULO_AVALIADO)} ${etapas.join(' ')}`;
  console.log('partida a frio', relatorioDaPartida);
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
    // A senha de medição é assunto desta camada; a API não tem o que fazer
    // com ela, e o que não passa não vaza em log de requisição.
    if (nome === CABECALHO_DE_MEDICAO) continue;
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

  // O relatório da partida a frio viaja na resposta — mas só para quem trouxe
  // a senha de medição. Ver o comentário de CABECALHO_DE_PARTIDA.
  if (relatorioDaPartida && pediuAMedicao(req.headers.get(CABECALHO_DE_MEDICAO))) {
    saida.set(CABECALHO_DE_PARTIDA, relatorioDaPartida);
  }

  const semCorpo = r.statusCode === 204 || r.statusCode === 304;
  // O `as` é por causa do typecheck, não do runtime: o `BodyInit` da
  // biblioteca DOM não lista `Uint8Array`, e o runtime da função aceita.
  const saidaDoCorpo = (semCorpo ? null : (colhido ?? null)) as BodyInit | null;
  return new Response(saidaDoCorpo, { status: r.statusCode, headers: saida });
});
