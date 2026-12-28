import { Platform } from 'react-native';
import { temas } from './cores';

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
