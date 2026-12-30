import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { MEDIDA_DO_TEXTO, espaco, useForma, useTextoAmpliado } from '@/tema';

/**
 * Duas colunas no computador, uma pilha no celular.
 *
 * É o arranjo do quadro `pac`: no celular "Hoje" é uma pilha (o anel, o plano,
 * a água, o peso) e o progresso da semana mora noutra tela; no monitor cabem a
 * coluna da AÇÃO à esquerda (onde a pessoa marca o que comeu) e a coluna do
 * ACOMPANHAMENTO à direita (o anel do dia, a semana, o gráfico de peso). Ver a
 * causa e o efeito na mesma tela é a leitura que a tela pequena não comporta.
 *
 * **A ordem da pilha é a ordem do celular, sempre.** `principal` vem antes de
 * `lateral` na árvore, então quem usa leitor de tela e quem navega por Tab
 * encontram a mesma sequência nas duas formas. Inverter a ordem visual sem
 * inverter a do DOM é o erro clássico de leiaute de duas colunas.
 *
 * **Empilha também com fonte ampliada**, não só em tela estreita: com o texto
 * a 200% duas colunas de 360 px viram duas colunas de reticências (HIG,
 * *Typography*). O limiar é o mesmo do resto do app (`useTextoAmpliado`) — e
 * desde a Rodada 9 ele conta a escala COMBINADA, então quem escolheu letra
 * grande dentro do app recebe o leiaute empilhado junto, e não texto grande com
 * leiaute de texto pequeno.
 *
 * **Por que 1024, e não 1200 (divergência julgada na Rodada 9).** A proposta
 * falava em "uma coluna abaixo de 1200". 1200 é o limiar do RÓTULO NO TRILHO
 * (`LIMIAR_DO_ROTULO`), que é outro assunto. O que decide a segunda coluna é
 * nenhuma das duas cair abaixo de 360 px — a largura de um celular —, e a conta
 * fecha desde 1024, justamente porque ali o trilho é o estreito, de 76 px:
 *
 * | janela | trilho | conteúdo | lateral | principal |
 * | --- | --- | --- | --- | --- |
 * | 1024 | 76 | 900 | 420 | **456** |
 * | 1200 | 240 | 912 | 420 | **468** |
 * | 1440 | 240 | 1120 (palco) | 420 | **676** |
 *
 * Empilhar entre 1024 e 1199 desperdiçaria 400 px de tela por causa de um
 * limiar que fala de outra coisa. Fica em 1024, com a conta escrita.
 */
export function DuasColunas({
  principal,
  lateral,
  larguraDaLateral = 420,
  style,
}: {
  /** A coluna da ação. Primeira na árvore e primeira na pilha. */
  principal: ReactNode;
  /** A coluna do acompanhamento. */
  lateral: ReactNode;
  /**
   * 420 px é o padrão porque 676 + 24 + 420 = 1120, o palco inteiro, e nenhuma
   * das duas colunas cai abaixo de 360 — a largura de um celular.
   */
  larguraDaLateral?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { computador } = useForma();
  const { empilhar } = useTextoAmpliado();
  const lado = computador && !empilhar;

  return (
    <View
      style={[
        {
          flexDirection: lado ? 'row' : 'column',
          alignItems: lado ? 'flex-start' : 'stretch',
          gap: lado ? espaco.xl : espaco.lg,
        },
        style,
      ]}
    >
      <View style={{ flex: lado ? 1 : undefined, gap: espaco.lg, minWidth: 0 }}>{principal}</View>
      <View style={{ width: lado ? larguraDaLateral : undefined, gap: espaco.lg }}>{lateral}</View>
    </View>
  );
}

/**
 * Um bloco de texto corrido, com teto de 68 caracteres.
 *
 * Largura de palco não é largura de linha: o palco pode ter 1120 px e a
 * orientação da nutricionista continua tendo de parar em ~620 px, senão o olho
 * perde a linha ao voltar da direita para a esquerda. Serve para texto longo —
 * orientação, explicação, descrição de refeição —, não para número nem rótulo.
 */
export function TextoCorrido({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[{ maxWidth: MEDIDA_DO_TEXTO, width: '100%' }, style]}>{children}</View>;
}
