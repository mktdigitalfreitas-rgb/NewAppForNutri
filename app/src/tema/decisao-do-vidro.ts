/**
 * A decisão do vidro, sem React e sem React Native.
 *
 * Este arquivo existe por um motivo só: o vidro da moldura (a folha, que abre
 * em quase toda tela; a barra de abas era a outra, até virar pílula opaca na
 * Rodada 7) toca muita tela, e na Rodada 5 a única rede sob essa decisão era
 * leitura humana. Agora a decisão é função pura, e tem teste
 * (`decisao-do-vidro.test.ts`).
 *
 * Quem liga isto à árvore de componentes é `vidro.tsx`; quem desenha é
 * `src/ui/superficie-de-vidro.tsx`. Aqui não se importa `react-native` — é o
 * que permite rodar no runner de nó, e é a regra que mantém o arquivo honesto:
 * se precisar de `Platform`, recebe por parâmetro.
 */

/**
 * A chave de conforto visual, no app.
 *
 * **Duas opções, dois comportamentos** (Rodada 6). Até a rodada passada eram
 * três — Sistema / Com vidro / Sem vidro —, e o fiscal mostrou que as duas
 * primeiras eram o mesmo botão: a preferência só era consultada para `'opaco'`.
 * Três rótulos com dois comportamentos é pior do que dois rótulos honestos.
 *
 * E não existe um terceiro comportamento defensável: "Com vidro" só teria
 * sentido se ignorasse "Reduzir transparência" do sistema — o que seria passar
 * por cima de um ajuste de acessibilidade — ou se ignorasse o piso de fps, que
 * é deixar o app travar a pedido. Nenhum dos dois entra.
 *
 * Valor gravado em disco antes da Rodada 6 pode ser `'vidro'`; quem lê o disco
 * (`funcionalidades/aparencia`) converte para `'sistema'`, que é o que ele
 * sempre significou na prática.
 */
export type PreferenciaDeTransparencia = 'sistema' | 'opaco';

/** Em que camada a superfície está. Só a moldura e a folha levam vidro. */
export type CamadaDeVidro = 'moldura' | 'folha';

/**
 * Por que o desfoque não está pintado agora. Aparece na galeria.
 *
 *  - `pintando`    — está, sim: esta superfície é a da vez.
 *  - `preferencia` — a pessoa escolheu "Sem vidro" no app.
 *  - `sistema`     — "Reduzir transparência" do aparelho (iOS).
 *  - `fps`         — o medidor viu menos de 55 fps e desligou pela sessão.
 *  - `plataforma`  — esta plataforma não pinta desfoque (Android; ver `vidro`).
 *  - `ocupado`     — outra superfície tem o desfoque (uma por vez).
 */
export type MotivoSemVidro =
  | 'pintando'
  | 'preferencia'
  | 'sistema'
  | 'fps'
  | 'plataforma'
  | 'ocupado';

/** Motivo que vale para o app inteiro, e não para uma superfície só. */
export type MotivoGlobal = Exclude<MotivoSemVidro, 'ocupado' | 'pintando'>;

export type Registro = { id: number; camada: CamadaDeVidro };

export type Condicoes = {
  preferencia: PreferenciaDeTransparencia;
  /** "Reduzir transparência" do sistema (iOS). */
  reduzirDoSistema: boolean;
  /** O medidor já reprovou o aparelho nesta sessão. */
  travadoPorFps: boolean;
  /** A plataforma pinta desfoque de verdade? (`vidro.desfoqueRealNoAndroid`) */
  plataformaDesfoca: boolean;
};

/**
 * Por que o app inteiro não desfoca — ou `null`, se desfoca.
 *
 * A ordem importa, e é a ordem de quem manda: a pessoa primeiro, depois o
 * ajuste de acessibilidade do aparelho, depois a plataforma, por último a
 * medição. Assim o texto que a galeria mostra é o motivo MAIS FORTE, não o
 * primeiro que o código encontrou.
 */
export function motivoGlobalDoVidro(c: Condicoes): MotivoGlobal | null {
  if (c.preferencia === 'opaco') return 'preferencia';
  if (c.reduzirDoSistema) return 'sistema';
  if (!c.plataformaDesfoca) return 'plataforma';
  if (c.travadoPorFps) return 'fps';
  return null;
}

/**
 * Uma superfície desfocada por vez.
 *
 * A folha tem precedência sobre a moldura: o que estiver atrás do
 * escurecimento dela não precisa de desfoque, porque ninguém o vê, e pagar GPU
 * por pixel invisível é o jeito mais fácil de perder quadros. Entre iguais,
 * quem registrou primeiro ganha.
 */
export function ehASuperficieDaVez(
  registros: readonly Registro[],
  id: number,
  camada: CamadaDeVidro,
): boolean {
  const folhas = registros.filter((r) => r.camada === 'folha');
  const fila = folhas.length > 0 ? folhas : registros;
  const primeira = fila[0];
  return primeira !== undefined && primeira.id === id && camada === primeira.camada;
}

/**
 * A superfície deve ficar **opaca de verdade**, e não translúcida?
 *
 * É a correção do achado do fiscal na Rodada 5: o ramo "sem desfoque" pintava
 * `molduraVidro`, que é translúcido (94%). Quem escolhe "Sem vidro", ou liga
 * "Reduzir transparência" do sistema, continuava com barra translúcida — e o
 * `DESIGN.md` prometia opaca. Agora o token existe (`molduraOpaca`) e a
 * escolha é esta função.
 *
 * Opaca quando a translucidez foi **recusada** (pela pessoa, pelo aparelho ou
 * pelo medidor de fps). Translúcida quando o desfoque apenas não coube agora:
 *
 *  - `ocupado` — a superfície continua sendo vidro, só não é a que desfoca;
 *  - `plataforma` — no Android a moldura é translúcida e fosca **por cor**, o
 *    que é uma escolha declarada em `docs/DESIGN.md`, não uma degradação.
 */
export function superficieOpaca(motivo: MotivoSemVidro): boolean {
  return motivo === 'preferencia' || motivo === 'sistema' || motivo === 'fps';
}

/**
 * Vale a pena ligar o medidor de fps agora?
 *
 * Achado do fiscal, e o dono sente este: no Android o desfoque **nunca** é
 * pintado, e mesmo assim o medidor rodava 3,5 s a cada abertura do app —
 * medindo o custo de uma coisa que não existe, enquanto o dono reclama de
 * lentidão ao abrir. O medidor agora só liga quando há desfoque de verdade na
 * tela para medir.
 */
export function deveMedirFps(entrada: {
  /** Há desfoque permitido pelo app (`motivoGlobalDoVidro` devolveu `null`)? */
  permitido: boolean;
  /** Quantas superfícies de vidro estão montadas. */
  superficies: number;
  /** Já há veredito desta sessão. */
  jaMediu: boolean;
  /** O medidor já reprovou o aparelho. */
  travadoPorFps: boolean;
  /** A galeria desliga o medidor para demonstrar o vidro. */
  semMedidor: boolean;
}): boolean {
  if (entrada.semMedidor) return false;
  if (!entrada.permitido) return false;
  if (entrada.superficies === 0) return false;
  if (entrada.jaMediu || entrada.travadoPorFps) return false;
  return true;
}

/** Abaixo disto o desfoque sai do app pelo resto da sessão. */
export const PISO_DE_FPS = 55;
/** Ignora o primeiro meio segundo: montar a tela sempre custa quadros. */
export const INICIO_DA_MEDIDA = 500;
export const FIM_DA_MEDIDA = 3500;
