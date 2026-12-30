/**
 * O miolo do servidor de atualizações pelo ar, sem nada de Deno dentro.
 *
 * Por que este arquivo não importa `Deno` nem `npm:`: assim ele roda igual na
 * função do Supabase e no Node, e `scripts/verifica-atualizacoes.mjs` consegue
 * exercitar a resposta de verdade — com cabeçalhos, multipart e tudo — sem
 * aparelho, sem Deno e sem rede. Todo o resto (ler o Storage, servir) fica em
 * `index.ts`.
 *
 * Protocolo: `expo-updates-1`
 * (https://docs.expo.dev/technical-specs/expo-updates-1/), cópia conferida ao
 * escrever este arquivo. Cada regra abaixo cita a seção de onde veio.
 */

export type Ativo = {
  /** SHA-256 em base64url. O cliente REJEITA o ativo se não bater (§Asset response). */
  hash?: string;
  key: string;
  contentType: string;
  /** Com o ponto na frente: `.png`. Omitido no launchAsset (§Manifest body). */
  fileExtension?: string;
  url: string;
};

export type Manifesto = {
  id: string;
  createdAt: string;
  runtimeVersion: string;
  launchAsset: Ativo;
  assets: Ativo[];
  metadata: Record<string, string>;
  extra: Record<string, unknown>;
};

/** Devolve o manifesto publicado do par (runtime, plataforma), ou `null`. */
export type LeitorDeManifesto = (
  versaoDeRuntime: string,
  plataforma: string,
) => Promise<unknown | null>;

export const PLATAFORMAS = ['android', 'ios'] as const;

/**
 * Forma aceita de `expo-runtime-version`.
 *
 * Existe por um motivo de segurança, não de estilo: este valor vem de um
 * CABEÇALHO do pedido e é concatenado no CAMINHO da URL que o `index.ts` busca
 * no Storage COM A CHAVE DE SERVIÇO. Sem esta trava, um
 * `expo-runtime-version: ../../../../rest/v1/pacientes?select=*&a=` fazia a
 * função pedir `https://<projeto>.supabase.co/rest/v1/pacientes?select=*`
 * autenticada como service_role — SSRF com a credencial mais poderosa do
 * projeto, disparada por qualquer pessoa, sem login. Achado do
 * guardiao-seguranca em 30/12/2026 (BOARD §12.1).
 *
 * Sem `/`, sem `?`, sem `#`, sem `%`, sem `..`: só o que uma versão de app é.
 */
export const RUNTIME_ACEITO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** Forma aceita de um hash de ativo: base64url e nada mais. Mesmo motivo. */
export const HASH_ACEITO = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * base64url do RFC 4648 §5: `+`→`-`, `/`→`_`, sem `=`.
 *
 * Errar isto é o erro mais caro deste trabalho: o app baixa o ativo, compara o
 * SHA-256 com o campo `hash`, não bate, e descarta a atualização EM SILÊNCIO —
 * sem erro na tela, sem log no servidor. Por isso existe um teste só para esta
 * função, conferido contra `createHash(...).digest('base64url')` do Node.
 */
export function paraBase64Url(bytes: Uint8Array): string {
  let binario = '';
  // De uma vez só (`String.fromCharCode(...bytes)`) um bundle de megabytes
  // estoura a pilha de argumentos. Daí os pedaços.
  const passo = 0x8000;
  for (let i = 0; i < bytes.length; i += passo) {
    binario += String.fromCharCode(...bytes.subarray(i, i + passo));
  }
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** SHA-256 do conteúdo, em base64url — o formato que o campo `hash` exige. */
export async function hashDeAtivo(bytes: Uint8Array): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', bytes as unknown as ArrayBuffer);
  return paraBase64Url(new Uint8Array(resumo));
}

function textoNaoVazio(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function validarAtivo(valor: unknown, exigirHash: boolean): Ativo | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const a = valor as Record<string, unknown>;
  if (!textoNaoVazio(a.key) || !textoNaoVazio(a.contentType) || !textoNaoVazio(a.url)) return null;
  if (exigirHash && !textoNaoVazio(a.hash)) return null;
  if (a.fileExtension !== undefined && !textoNaoVazio(a.fileExtension)) return null;
  const ativo: Ativo = { key: a.key, contentType: a.contentType, url: a.url };
  if (textoNaoVazio(a.hash)) ativo.hash = a.hash;
  if (textoNaoVazio(a.fileExtension)) {
    // "A extensão DEVE começar com `.`" (§Manifest body). Um cliente conforme
    // perdoa a falta do ponto; não dependemos da gentileza dele.
    ativo.fileExtension = a.fileExtension.startsWith('.') ? a.fileExtension : `.${a.fileExtension}`;
  }
  return ativo;
}

/**
 * Confere o manifesto lido do Storage antes de servi-lo.
 *
 * Validação escrita à mão, sem zod, porque este arquivo roda em dois runtimes
 * e não pode depender de `node_modules`. Não é entrada de usuário: é um arquivo
 * que o nosso próprio script de publicação escreveu. A conferência existe para
 * um manifesto truncado ou de uma versão antiga do script virar 204 (nenhuma
 * atualização) em vez de um pacote que o app baixa e descarta.
 */
export function validarManifesto(valor: unknown): Manifesto | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const m = valor as Record<string, unknown>;
  if (!textoNaoVazio(m.id) || !textoNaoVazio(m.createdAt) || !textoNaoVazio(m.runtimeVersion)) {
    return null;
  }
  if (Number.isNaN(Date.parse(m.createdAt))) return null;
  // O launchAsset pode vir sem hash pela especificação (`hash?`), mas o nosso
  // script sempre o escreve; exigir aqui pega pacote publicado pela metade.
  const launchAsset = validarAtivo(m.launchAsset, true);
  if (!launchAsset) return null;
  if (!Array.isArray(m.assets)) return null;
  const assets: Ativo[] = [];
  for (const bruto of m.assets) {
    const ativo = validarAtivo(bruto, true);
    if (!ativo) return null;
    assets.push(ativo);
  }
  const metadata: Record<string, string> = {};
  if (m.metadata !== undefined) {
    if (typeof m.metadata !== 'object' || m.metadata === null || Array.isArray(m.metadata)) {
      return null;
    }
    for (const [chave, v] of Object.entries(m.metadata)) {
      // §Manifest body: metadata é dicionário de STRINGS. Valor de outro tipo
      // quebra o filtro de `expo-manifest-filters` no cliente.
      if (typeof v !== 'string') return null;
      metadata[chave] = v;
    }
  }
  const extra =
    m.extra === undefined ? {} : (m.extra as Record<string, unknown>);
  if (typeof extra !== 'object' || extra === null || Array.isArray(extra)) return null;
  return {
    id: m.id,
    createdAt: new Date(m.createdAt).toISOString(),
    runtimeVersion: m.runtimeVersion,
    launchAsset,
    assets,
    metadata,
    extra,
  };
}

/** Os cabeçalhos comuns (§Common response headers). Vão até no 204. */
function cabecalhosComuns(): Record<string, string> {
  return {
    'expo-protocol-version': '1',
    'expo-sfv-version': '0',
    // Curto de propósito: cache longo serve manifesto velho e a atualização
    // nunca chega (§Common response headers).
    'cache-control': 'private, max-age=0',
  };
}

/**
 * "Nenhuma atualização" é 204, nunca 500.
 *
 * A especificação permite: "A multipart response with no parts MAY respond
 * with an HTTP 204 status and no content" (§Response). E 500 faria o app
 * tentar de novo em laço, gastando bateria e dados do paciente — por isso até
 * falha interna sai daqui como 204.
 */
function semAtualizacao(motivo: string): Response {
  return new Response(null, {
    status: 204,
    headers: { ...cabecalhosComuns(), 'x-atualizacoes-motivo': motivo },
  });
}

function erro(status: number, motivo: string, extras: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ erro: motivo }), {
    status,
    headers: { ...cabecalhosComuns(), 'content-type': 'application/json', ...extras },
  });
}

type ItemDeAccept = { tipo: string; q: number };

function lerAccept(bruto: string | null): ItemDeAccept[] {
  if (!bruto || bruto.trim() === '') return [];
  return bruto
    .split(',')
    .map((parte) => {
      const [tipo, ...parametros] = parte.split(';').map((p) => p.trim());
      const q = parametros
        .map((p) => /^q=([0-9.]+)$/i.exec(p))
        .find((m) => m !== null);
      return { tipo: (tipo ?? '').toLowerCase(), q: q ? Number(q[1]) : 1 };
    })
    .filter((item) => item.tipo !== '' && item.q > 0)
    .sort((a, b) => b.q - a.q);
}

const FORMATOS_JSON = ['application/expo+json', 'application/json'];

/**
 * Negociação proativa (§Common response headers / RFC 7231 §3.4.1).
 * Devolve o formato escolhido, ou `null` quando nenhum serve → 406.
 *
 * Com o `accept` que o expo-updates manda — `application/expo+json,
 * application/json, multipart/mixed`, os três com q=1 — a escolha é do
 * servidor, e aqui ela é multipart: é o único formato que aceita mais de uma
 * parte e, portanto, o único que aceita diretivas (§Response). Só um `q` maior
 * no lado do JSON faz o JSON ganhar.
 *
 * Este desempate já falhou uma vez neste trabalho: pegando simplesmente o
 * primeiro tipo da lista, o servidor respondia JSON ao app.
 */
function escolherFormato(accept: string | null): 'multipart' | string | null {
  const itens = lerAccept(accept);
  // Sem `accept`, ou `*/*`: multipart, pelo mesmo motivo.
  if (itens.length === 0 || itens.some((i) => i.tipo === '*/*')) return 'multipart';
  const multipart = itens.find((i) => i.tipo === 'multipart/mixed' || i.tipo === 'multipart/*');
  const json = itens.find((i) => FORMATOS_JSON.includes(i.tipo));
  if (multipart && (!json || multipart.q >= json.q)) return 'multipart';
  if (json) return json.tipo;
  return null;
}

/** Corpo multipart com uma única parte, de nome `manifest` (§Multipart response). */
export function corpoMultipart(manifesto: Manifesto, fronteira: string): string {
  const corpo = JSON.stringify(manifesto);
  return (
    `--${fronteira}\r\n` +
    `content-disposition: form-data; name="manifest"\r\n` +
    `content-type: application/json\r\n` +
    `\r\n` +
    `${corpo}\r\n` +
    `--${fronteira}--\r\n`
  );
}

export type OpcoesDaResposta = {
  /** Fronteira fixa, só para teste. Em produção sai do `crypto.randomUUID`. */
  fronteira?: string;
  registrar?: (mensagem: string, detalhe?: unknown) => void;
};

/**
 * Responde ao pedido de manifesto do app.
 *
 * Contrato, em uma linha: ou 200 com o manifesto, ou 204; 4xx só para pedido
 * malformado, 5xx nunca.
 */
export async function responderAtualizacao(
  pedido: Request,
  ler: LeitorDeManifesto,
  opcoes: OpcoesDaResposta = {},
): Promise<Response> {
  const registrar = opcoes.registrar ?? ((m: string, d?: unknown) => console.error(m, d ?? ''));
  const h = pedido.headers;

  if (pedido.method !== 'GET' && pedido.method !== 'HEAD') {
    // §Request: o cliente conforme faz GET. Outro método é engano, e dizer
    // isso é melhor do que fingir que não há atualização.
    return erro(405, 'use GET', { allow: 'GET, HEAD' });
  }

  const protocolo = h.get('expo-protocol-version');
  if (protocolo !== null && protocolo.trim() !== '1') {
    // §Response: servidor que não pode atender a versão pedida responde 406.
    return erro(406, 'só a versão 1 do protocolo expo-updates é servida aqui');
  }

  const plataforma = (h.get('expo-platform') ?? '').trim().toLowerCase();
  if (!PLATAFORMAS.includes(plataforma as (typeof PLATAFORMAS)[number])) {
    // §Request: "If it is not one of these platforms, the server SHOULD return
    // a 400 or a 404".
    return erro(400, 'expo-platform deve ser android ou ios');
  }

  const versaoDeRuntime = (h.get('expo-runtime-version') ?? '').trim();
  if (versaoDeRuntime === '') return erro(400, 'expo-runtime-version é obrigatório');
  // A trava contra travessia de caminho / SSRF. Veja RUNTIME_ACEITO.
  if (!RUNTIME_ACEITO.test(versaoDeRuntime)) {
    registrar('expo-runtime-version fora do formato aceito', { tamanho: versaoDeRuntime.length });
    return erro(400, 'expo-runtime-version fora do formato aceito');
  }

  const formato = escolherFormato(h.get('accept'));
  if (formato === null) return erro(406, 'formato de resposta não suportado');

  let bruto: unknown | null = null;
  try {
    bruto = await ler(versaoDeRuntime, plataforma);
  } catch (e) {
    // Storage fora do ar, chave errada, JSON quebrado: tudo vira 204. O app
    // volta a perguntar na próxima abertura; um 500 o faria insistir agora.
    registrar('falha ao ler o manifesto no Storage', e);
    return semAtualizacao('falha-ao-ler');
  }

  // Versão de runtime desconhecida (APK mais novo que a última publicação, ou
  // mais velho que a última mudança nativa): 204, e é o comportamento certo.
  if (bruto === null || bruto === undefined) return semAtualizacao('sem-publicacao');

  const manifesto = validarManifesto(bruto);
  if (!manifesto) {
    registrar('manifesto publicado é inválido', { versaoDeRuntime, plataforma });
    return semAtualizacao('manifesto-invalido');
  }

  // Publicação de outro runtime servida por engano quebraria o app com código
  // nativo incompatível. Melhor 204.
  if (manifesto.runtimeVersion !== versaoDeRuntime) {
    registrar('manifesto com runtimeVersion divergente', {
      pedido: versaoDeRuntime,
      manifesto: manifesto.runtimeVersion,
    });
    return semAtualizacao('runtime-divergente');
  }

  if (formato !== 'multipart') {
    return new Response(JSON.stringify(manifesto), {
      status: 200,
      headers: { ...cabecalhosComuns(), 'content-type': formato },
    });
  }

  const fronteira = opcoes.fronteira ?? `nutriapp-${crypto.randomUUID()}`;
  return new Response(corpoMultipart(manifesto, fronteira), {
    status: 200,
    headers: {
      ...cabecalhosComuns(),
      'content-type': `multipart/mixed; boundary=${fronteira}`,
    },
  });
}

/**
 * Segunda tranca, dentro das funções de caminho: mesmo que alguém esqueça a
 * conferência lá em cima um dia, nenhum caminho sai daqui com `/` ou `?` no
 * meio. Lançar é seguro: o `index.ts` trata exceção como 204.
 */
function exigirRuntime(valor: string): string {
  if (!RUNTIME_ACEITO.test(valor)) throw new Error('versão de runtime fora do formato aceito');
  return valor;
}

function exigirPlataforma(valor: string): string {
  if (!PLATAFORMAS.includes(valor as (typeof PLATAFORMAS)[number])) {
    throw new Error('plataforma fora do formato aceito');
  }
  return valor;
}

/** Caminho do manifesto dentro do balde. Igual no servidor e no publicador. */
export function caminhoDoManifesto(versaoDeRuntime: string, plataforma: string): string {
  return `${exigirRuntime(versaoDeRuntime)}/${exigirPlataforma(plataforma)}/manifest.json`;
}

/** Caminho do ativo: endereçado por conteúdo, então nunca serve coisa velha. */
export function caminhoDoAtivo(
  versaoDeRuntime: string,
  plataforma: string,
  hash: string,
): string {
  if (!HASH_ACEITO.test(hash)) throw new Error('hash fora do formato base64url');
  return `${exigirRuntime(versaoDeRuntime)}/${exigirPlataforma(plataforma)}/${hash}`;
}
