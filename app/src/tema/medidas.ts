import { Platform, useWindowDimensions } from 'react-native';
import { escalaCombinada } from './acessibilidade';
import { temas } from './cores';
import { useAcessibilidade } from './provedor-de-acessibilidade';
import { deveEmpilhar } from './tipografia';

/**
 * Espaço, raio e elevação.
 *
 * Os nomes antigos (`xs`…`xxl`, `sm`…`cheio`) continuam existindo: as 31 telas
 * os importam. Os VALORES de `raio` mudaram — é por eles que a direção visual
 * nova ("cantos muito arredondados") chega nas telas sem editar nenhuma.
 */

export const espaco = {
  /**
   * 2 px. Não é um valor novo no app: é o `gap: 2` que já aparecia 49 vezes nas
   * telas, colado entre um número e sua unidade. Aqui ele ganha nome.
   */
  hair: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  enorme: 64,
} as const;

export const raio = {
  sm: 10,
  md: 16,
  lg: 22,
  /** Vidro e folhas. */
  xl: 28,
  /** Cartão herói. */
  xxl: 36,
  cheio: 999,
} as const;

/** Alvo de toque. 48 é o piso; 44 é o mínimo absoluto (WCAG 2.5.8 / HIG). */
export const toque = { minimo: 44, confortavel: 48, grande: 56 } as const;

/** Largura máxima do conteúdo em tela ampla: o build web não vira painel largo. */
export const larguraMaxima = 720;

export type TextoAmpliado = {
  /** Escala de fonte do aparelho. 1 é o padrão; 2 é "texto a 200%". */
  escala: number;
  /**
   * Com o texto grande, leiaute lado a lado vira leiaute empilhado.
   *
   * HIG, *Typography*: "When font size increases in a horizontally constrained
   * context, inline items (like glyphs and timestamps) and container boundaries
   * can crowd text and cause truncation or overlapping. To improve readability,
   * consider using a stacked layout where text appears above secondary items."
   *
   * Quem usa: `PlanMealRow` (nome + horário + calorias na mesma linha). O
   * limiar está em `tipografia.ts`.
   */
  empilhar: boolean;
};

/**
 * Quanto o aparelho está ampliando o texto, e o que o leiaute faz com isso.
 *
 * `fontScale` vem do sistema (Ajustes → Acessibilidade → Tamanho do texto, ou
 * o equivalente do Android). Na web o React Native devolve 1.
 */
export function useTextoAmpliado(): TextoAmpliado {
  const { fontScale } = useWindowDimensions();
  const doAparelho = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const { texto } = useAcessibilidade();
  /*
    A escala COMBINADA, e não a do aparelho (Rodada 9).

    Desde que o app tem chave própria de tamanho de letra, quem decide se o
    leiaute empilha é o resultado das duas — senão a pessoa que escolheu "Letra
    grande" dentro do app receberia texto maior e leiaute de texto pequeno, que
    é exatamente a combinação que trunca. A conta (piso do app, teto combinado
    de 2,0) está em `acessibilidade.ts`, com teste.
  */
  const escala = escalaCombinada({ escalaDoSistema: doAparelho, escolha: texto });
  return { escala, empilhar: deveEmpilhar(escala) };
}

type Elevacao = object;

function nivel(
  cor: string,
  opacidade: number,
  raioDaSombra: number,
  y: number,
  elevation: number,
): Elevacao {
  return (
    Platform.select({
      ios: {
        shadowColor: cor,
        shadowOpacity: opacidade,
        shadowRadius: raioDaSombra,
        shadowOffset: { width: 0, height: y },
      },
      android: { elevation, shadowColor: cor },
      // O RN web ignora `elevation` e lê `shadow*` como `boxShadow`.
      default: {
        shadowColor: cor,
        shadowOpacity: opacidade,
        shadowRadius: raioDaSombra,
        shadowOffset: { width: 0, height: y },
      },
    }) ?? {}
  );
}

/** Nível 1 — cartão em lista, campo. Mantido com o mesmo nome de antes. */
export const sombra: Elevacao = nivel('#000000', 0.06, 10, 2, 2);

/** Nível 2 — cartão de destaque, toast, folha. Verde-escuro em vez de preto. */
export const sombraMedia: Elevacao = nivel('#0B2418', 0.08, 20, 6, 6);

/**
 * Nível 3 — realce de ação primária e de meta atingida.
 * Recebe a cor por parâmetro porque depende do tema.
 */
export function brilho(corPrincipal: string, escuro = false): Elevacao {
  return nivel(corPrincipal, escuro ? 0.22 : 0.14, escuro ? 28 : 24, 0, 0);
}

/** Versão escura do nível 1/2, para quando o tema escuro estiver ativo. */
export const sombraEscura: Elevacao = nivel('#000000', 0.4, 10, 2, 2);
export const sombraMediaEscura: Elevacao = nivel('#000000', 0.5, 20, 6, 6);

/**
 * A sombra certa para o tema em uso. As telas antigas seguem usando `sombra`
 * direto, o que continua correto: no escuro a profundidade vem sobretudo da
 * diferença de luminância entre `fundo` e `cartao`.
 */
export function sombraDoTema(cores: { fundo: string }, media = false): Elevacao {
  const noEscuro = cores.fundo === temas.escuro.fundo;
  if (media) return noEscuro ? sombraMediaEscura : sombraMedia;
  return noEscuro ? sombraEscura : sombra;
}

// O respiro de `Screen` mora em `respiro.ts`, que não importa `react-native` —
// é o que permite testá-lo no runner de nó.
export {
  respiroDaTela,
  larguraDaPilula,
  ALTURA_DA_BARRA_DE_ABAS,
  FOLGA_ACIMA_DA_BARRA,
  ALTURA_DA_PILULA,
  ALTURA_DA_PILULA_ENCOLHIDA,
  LARGURA_DA_PILULA_ENCOLHIDA,
  LARGURA_MAXIMA_DA_PILULA,
  ALVO_MINIMO_DE_TOQUE,
  larguraEncolhidaDaPilula,
  MARGEM_LATERAL_DA_PILULA,
  RESPIRO_DA_PILULA,
  FOLGA_ABAIXO_DA_PILULA,
  type Respiro,
} from './respiro';
