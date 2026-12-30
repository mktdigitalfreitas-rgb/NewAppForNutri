// O servidor de atualizações pelo ar do NutriApp, como função do Supabase.
//
// Fica em https://<projeto>.supabase.co/functions/v1/atualizacoes e é o
// endereço que vai GRAVADO dentro do APK (`updates.url` no app.json). Trocar
// este endereço depois custa uma instalação nova em cada aparelho, então ele
// foi conferido antes de construir o APK.
//
// Toda a lógica — negociação de formato, multipart, 204, validação — está em
// `manifesto.ts`, que não importa nada de Deno justamente para poder ser
// testada no Node por `scripts/verifica-atualizacoes.mjs`. Aqui fica só o que
// depende do ambiente: ler o Storage e servir.
//
// `verify_jwt` DESLIGADO, como na função `nutriapp`: o app pede o manifesto
// antes de qualquer login, inclusive na primeira abertura, e um 401 aqui
// significaria "nunca mais atualiza".
import { responderAtualizacao, caminhoDoManifesto, criarCacheDeLeitura } from './manifesto.ts';

const BALDE = Deno.env.get('BALDE_DE_ATUALIZACOES') ?? 'atualizacoes';
const URL_DO_SUPABASE = Deno.env.get('SUPABASE_URL') ?? '';
// Segredo só aqui, no servidor. Nunca no app, nunca no manifesto, nunca no git.
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

/**
 * Lê o manifesto publicado direto da API do Storage, com a chave de serviço.
 *
 * De propósito NÃO usa a URL pública (`/object/public/...`): ela passa pela
 * CDN, e manifesto velho em cache é exatamente a falha que o `cache-control`
 * do protocolo existe para evitar. Os ATIVOS, sim, vão pela URL pública — eles
 * são endereçados por conteúdo e nunca mudam no mesmo endereço.
 *
 * Devolve TEXTO, não objeto: a assinatura cobre os bytes exatos do manifesto,
 * e um `JSON.parse` seguido de `JSON.stringify` em algum ponto do caminho
 * reordenaria campos e derrubaria a verificação no aparelho em silêncio.
 */
async function lerDoStorage(versaoDeRuntime: string, plataforma: string): Promise<string | null> {
  const caminho = caminhoDoManifesto(versaoDeRuntime, plataforma);
  const resposta = await fetch(`${URL_DO_SUPABASE}/storage/v1/object/${BALDE}/${caminho}`, {
    headers: {
      authorization: `Bearer ${CHAVE}`,
      apikey: CHAVE,
      'cache-control': 'no-cache',
    },
  });
  // Runtime sem publicação: o objeto não existe. Não é erro, é "nada novo".
  if (resposta.status === 404 || resposta.status === 400) return null;
  if (!resposta.ok) throw new Error(`Storage respondeu ${resposta.status}`);
  return await resposta.text();
}

/**
 * O leitor que a função usa: o do Storage com um cache em memória de 60s por
 * par (runtime, plataforma). Vive fora do `Deno.serve` para durar entre
 * pedidos da mesma instância. Veja `criarCacheDeLeitura`.
 */
const lerComCache = criarCacheDeLeitura(lerDoStorage, { ttlMs: 60_000 });

Deno.serve(async (pedido: Request) => {
  if (pedido.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers':
          'accept, expo-protocol-version, expo-platform, expo-runtime-version, expo-expect-signature',
        'access-control-allow-methods': 'GET, HEAD, OPTIONS',
      },
    });
  }
  try {
    return await responderAtualizacao(pedido, lerComCache);
  } catch (e) {
    // Rede de segurança final: nem um defeito nosso pode virar 500, porque 500
    // põe o app a tentar de novo em laço na mão do paciente.
    console.error('falha inesperada ao responder atualização', e);
    return new Response(null, {
      status: 204,
      headers: {
        'expo-protocol-version': '1',
        'expo-sfv-version': '0',
        'cache-control': 'private, max-age=0',
        vary: 'expo-platform, expo-runtime-version, accept, expo-expect-signature',
        'x-atualizacoes-motivo': 'falha-inesperada',
      },
    });
  }
});
