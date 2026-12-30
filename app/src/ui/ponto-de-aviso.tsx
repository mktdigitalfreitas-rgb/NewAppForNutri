import type { ReactNode } from 'react';
import { View } from 'react-native';
import { raio, useCores } from '@/tema';

/**
 * O ponto de "tem coisa nova", em cima de um ícone de navegação.
 *
 * **De onde ele veio.** Era o ponto do botão de Conversa do cabeçalho
 * (`IconButton aviso`). Na Rodada 8 a Conversa voltou a ser destino da barra e
 * aquele botão deixou de existir; o ponto não podia morrer com ele, senão o
 * paciente perderia a única pista de que a nutricionista respondeu. Então ele
 * mudou de casa: agora mora sobre o ícone do destino, na pílula e no trilho.
 *
 * **Por que um componente e não dois pontos copiados.** São duas navegações
 * (pílula de baixo no celular, trilho lateral no computador) que têm de dizer
 * a MESMA coisa do mesmo jeito. Copiado, um dia um dos dois muda de cor e
 * ninguém percebe.
 *
 * **O anel da cor do fundo** separa o ponto do desenho do ícone: encostados,
 * os dois viram uma mancha só. As duas superfícies que hospedam navegação —
 * a pílula e o trilho — são `cartao`/`molduraOpaca`, e é essa a cor do anel.
 *
 * **Não é número.** Um ponto diz "tem", e é o que cabe em 10 px. Quantas
 * mensagens é informação de texto, e vai no rótulo acessível do destino.
 */
export function PontoDeAviso({
  children,
  aceso,
  corDoAnel,
}: {
  /** O ícone. O ponto é desenhado por cima do canto superior direito dele. */
  children: ReactNode;
  aceso: boolean;
  /** A cor da superfície onde o ponto está pousado. Padrão: a da moldura. */
  corDoAnel?: string;
}) {
  const cores = useCores();

  return (
    <View>
      {children}
      {aceso ? (
        <View
          // Decorativo: quem diz o que o ponto significa é o rótulo acessível
          // do destino, que conta inclusive QUANTAS mensagens são.
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute',
            top: -2,
            right: -3,
            width: 10,
            height: 10,
            borderRadius: raio.cheio,
            backgroundColor: cores.alerta,
            borderWidth: 2,
            borderColor: corDoAnel ?? cores.molduraOpaca,
          }}
        />
      ) : null}
    </View>
  );
}
