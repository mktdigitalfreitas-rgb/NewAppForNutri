/**
 * Quais endereços de navegador podem falar com esta API.
 *
 * **O que quebrou.** `CORS_ORIGIN` aceitava UM endereço. Quando o site passou
 * a ser servido pelo GitHub Pages, o endereço antigo (Netlify) foi
 * substituído e o site que já estava no ar parou de funcionar no mesmo
 * instante — sem erro na API, sem log: o navegador recusa a resposta sozinho.
 * Toda troca de hospedagem, todo ambiente de teste e toda pré-visualização
 * custavam um apagão.
 *
 * **A regra nova.** `CORS_ORIGIN` aceita uma LISTA separada por vírgula. O
 * cabeçalho `Access-Control-Allow-Origin` devolve **a origem que bateu**,
 * nunca a lista e nunca `*` — devolver a lista inteira é inválido, e `*`
 * abriria a API para qualquer site. Origem fora da lista não recebe cabeçalho
 * nenhum, e o navegador barra. Requisição sem `Origin` (o app no celular,
 * `curl`, outro servidor) também não recebe: CORS não é para ela.
 *
 * **O segundo apagão, que o fiscal pegou antes de acontecer.** O site do dono
 * é GitHub Pages em SUBPASTA (`https://fulano.github.io/NewAppForNutri/`), e
 * era isso que o próprio `.env.example` mandava configurar. Mas **origem não
 * tem caminho**: o navegador manda `Origin: https://fulano.github.io`, e a
 * comparação de texto com `https://fulano.github.io/NewAppForNutri` nunca
 * bate. Quem seguisse o nosso README configuraria a API para um endereço que
 * navegador nenhum envia — e o site ficaria mudo, sem erro e sem registro.
 * Por isso `normalizar()` agora REDUZ cada item à origem (esquema + host +
 * porta) e o que foi consertado, ou não deu para entender, é denunciado por
 * `problemasNasOrigens()`.
 *
 * Fica em funções puras porque é regra de acesso, e regra de acesso se testa
 * (`test/cors.test.ts`).
 */

/**
 * A lista configurada, reduzida a ORIGENS.
 *
 * Tolera espaço em volta, vírgula sobrando, barra no fim, caixa trocada e
 * **caminho** — `https://x.com/app/`, `HTTPS://X.com` e `https://x.com` viram
 * todos `https://x.com`, que é a única forma que o cabeçalho `Origin` tem.
 * O que não dá para entender como endereço é descartado aqui e reclamado em
 * `problemasNasOrigens()`: uma entrada inválida não pode virar uma entrada
 * que casa com qualquer coisa.
 */
export function listaDeOrigens(bruto: string): string[] {
  const vistas = new Set<string>();
  for (const pedaco of bruto.split(',')) {
    const origem = normalizar(pedaco);
    if (origem !== null) vistas.add(origem);
  }
  return [...vistas];
}

/**
 * Um endereço reduzido à origem, ou `null` quando não é endereço.
 *
 * `URL.origin` é o próprio navegador falando: é a mesma redução que ele faz
 * para montar o cabeçalho `Origin`, incluindo a porta padrão omitida
 * (`https://x.com:443` → `https://x.com`).
 */
function normalizar(valor: string): string | null {
  const limpo = valor.trim();
  if (limpo.length === 0) return null;
  let url: URL;
  try {
    url = new URL(limpo);
  } catch {
    return null;
  }
  // `new URL('localhost:8081')` "funciona" e devolve esquema `localhost:`.
  // Só http e https são origens de navegador que nos interessam.
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.hostname === '') return null;
  return url.origin.toLowerCase();
}

/**
 * O que está errado na configuração, em português, para o log da subida e
 * para `/health`.
 *
 * **Por que isto não derruba o servidor.** A API inteira — a do paciente que
 * está registrando o almoço — sobe com a mesma configuração. Recusar a subida
 * por causa de uma vírgula no endereço do SITE trocaria "o site fica mudo"
 * por "o app inteiro para", que é estritamente pior. Então o valor é
 * consertado, e o problema é gritado onde o dono olha: o log da subida e o
 * `/health`, que é a primeira coisa que se abre depois de publicar.
 */
export function problemasNasOrigens(bruto: string): string[] {
  const problemas: string[] = [];
  let entradas = 0;
  for (const pedaco of bruto.split(',')) {
    const limpo = pedaco.trim();
    if (limpo.length === 0) continue;
    entradas += 1;
    const origem = normalizar(limpo);
    if (origem === null) {
      problemas.push(
        `CORS_ORIGIN: "${limpo}" não é um endereço de navegador. ` +
          'Use o endereço completo, com http:// ou https://.',
      );
      continue;
    }
    if (origem !== limpo.replace(/\/+$/, '').toLowerCase()) {
      problemas.push(
        `CORS_ORIGIN: "${limpo}" tem caminho ou forma diferente de uma origem. ` +
          `O navegador envia "${origem}" — é esse o valor a configurar. ` +
          'Estamos usando ele; corrija a configuração para não depender disto.',
      );
    }
  }

  /**
   * A LISTA VAZIA, que é a forma mais provável do apagão.
   *
   * Um endereço com caminho é erro de quem leu o README; `CORS_ORIGIN`
   * simplesmente esquecida é o que acontece numa troca de hospedagem, e dava
   * `corsOrigens: 0` com `corsAvisos: []` — zero aviso para o estado em que
   * NENHUM site consegue falar com a API. O sintoma é o mesmo de sempre
   * (site mudo, nada no log), então o aviso tem de existir.
   *
   * Não é um erro em si: quem só usa o aplicativo do celular não precisa de
   * CORS, e o texto diz isso. O que não pode é o silêncio.
   */
  if (listaDeOrigens(bruto).length === 0) {
    problemas.push(
      entradas === 0
        ? 'CORS_ORIGIN está vazia ou não foi configurada: nenhum site de navegador ' +
            'consegue falar com esta API. Se o painel web está no ar, configure o ' +
            'endereço dele (com https://). Se só o aplicativo do celular usa a API, ' +
            'pode ignorar este aviso.'
        : 'CORS_ORIGIN foi configurada mas nenhuma origem válida sobrou dela: ' +
            'nenhum site de navegador consegue falar com esta API.',
    );
  }

  return problemas;
}

/**
 * A origem a devolver no cabeçalho, ou `null` quando não há nenhuma.
 *
 * Devolve o texto EXATO que a lista configurada traz para aquela origem, e
 * não o que o cliente mandou: assim um `Origin` com maiúsculas ou barra no
 * fim não vira um cabeçalho estranho na resposta.
 */
export function origemPermitida(
  permitidas: string[],
  origemDoPedido: string | string[] | undefined,
): string | null {
  if (typeof origemDoPedido !== 'string') return null;
  const pedida = normalizar(origemDoPedido);
  if (pedida === null || pedida === 'null') return null;
  return permitidas.find((origem) => origem === pedida) ?? null;
}

/**
 * Acrescenta um nome ao `Vary` que já existe, sem apagar o que estava lá.
 *
 * `reply.header('Vary', 'Origin')` SOBRESCREVE. Hoje ninguém mais escreve
 * esse cabeçalho e por isso não havia defeito visível; no dia em que entrar
 * compressão (`Vary: Accept-Encoding`), apagá-lo faria um cache servir a
 * resposta comprimida a quem não a aceita — um defeito caríssimo de
 * diagnosticar. Uma linha agora é mais barata.
 */
export function varyComOrigin(atual: string | string[] | undefined): string {
  const partes = (Array.isArray(atual) ? atual.join(',') : (atual ?? ''))
    .split(',')
    .map((parte) => parte.trim())
    .filter((parte) => parte.length > 0);
  if (partes.some((parte) => parte.toLowerCase() === 'origin')) return partes.join(', ');
  if (partes.some((parte) => parte === '*')) return '*';
  return [...partes, 'Origin'].join(', ');
}
