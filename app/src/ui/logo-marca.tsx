import Svg, { Path } from 'react-native-svg';
import { useCores, marca } from '@/tema';

/**
 * LogoMarca — a marca, desenhada.
 *
 * É SVG e não imagem: acompanha o tema, escala sem perda e não precisa de um
 * PNG por tamanho. Original, desenhado para este projeto — nenhum traço veio
 * de marca, logo ou ilustração de terceiros.
 *
 * O desenho: uma folha formada por dois arcos, com a nervura central aberta —
 * uma forma orgânica e calma, em vez de talher, balança ou halter.
 *
 * Nome, cor e troca de marca ficam em `src/tema/marca.ts`, arquivo único.
 */
export function LogoMarca({
  tamanho = 32,
  cor,
}: {
  tamanho?: number;
  /** Por padrão herda a cor da marca do tema em uso. */
  cor?: string;
}) {
  const cores = useCores();
  const tinta = cor ?? cores.principal;

  return (
    <Svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 32 32"
      accessibilityRole="image"
      accessibilityLabel={marca.nome}
    >
      {/* Corpo da folha */}
      <Path
        d="M26 5c0 11-6.5 18-14.5 18C8 23 5.5 21.5 4.5 20 9 20 13 17.5 15.5 13.5 18.5 8.5 22 5.8 26 5Z"
        fill={tinta}
      />
      {/* Nervura, aberta de propósito: dá leveza ao sólido */}
      <Path
        d="M24 7.5C18.5 12 13.5 17.5 9 27"
        stroke={tinta}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
        opacity={0.55}
      />
    </Svg>
  );
}
