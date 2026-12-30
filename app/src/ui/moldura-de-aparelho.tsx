import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ALTURA_MAXIMA_DO_APARELHO,
  BORDA_DO_APARELHO,
  LARGURA_DE_TELEFONE,
  RAIO_DO_APARELHO,
  espaco,
  sombraDoTema,
  useCores,
} from '@/tema';
import { Aurora } from './aurora';

/**
 * A moldura de aparelho do modo telefone.
 *
 * **O que fica no resto da tela** era a pergunta aberta: vazio, fundo ou
 * moldura. O dono escolheu moldura, e ela veio com três regras para não virar
 * brinquedo:
 *
 *  1. **Nada de falso.** Sem botão de volume desenhado, sem entalhe de câmera,
 *     sem reflexo, sem sombra de vidro, sem "status bar" inventada com horário
 *     e bateria. É uma borda arredondada, e só. O que parece aparelho sem SER
 *     aparelho convida a tocar no que não funciona.
 *  2. **Não rouba contraste.** O bisel é um cinza-esverdeado de baixíssimo
 *     contraste com o fundo da página (≈1,3:1 no claro), bem abaixo de
 *     qualquer coisa que o olho leia como conteúdo. Quem tem de ganhar o olho
 *     é o app lá dentro.
 *  3. **O conteúdo dentro é a tela de celular inteira.** A faixa do topo, com
 *     o botão que liga este modo, fica FORA da moldura — se ela ficasse
 *     dentro, a pré-visualização mostraria um vão que nenhum celular tem, e
 *     aí seria uma pré-visualização mentirosa.
 *
 * Fora do modo telefone este componente não desenha NADA além dos filhos: nem
 * uma `View` a mais na árvore de quem está no celular.
 */
export function MolduraDeAparelho({ ativa, children }: { ativa: boolean; children: ReactNode }) {
  const cores = useCores();

  if (!ativa) return <>{children}</>;

  return (
    <View style={{ flex: 1, backgroundColor: cores.fundo, alignItems: 'center' }}>
      {/* O resto da janela: a mesma lavagem de aurora do app, sem esticar nada. */}
      <Aurora />
      <View
        style={[
          {
            flex: 1,
            width: LARGURA_DE_TELEFONE + BORDA_DO_APARELHO * 2,
            maxHeight: ALTURA_MAXIMA_DO_APARELHO,
            marginVertical: espaco.xl,
            padding: BORDA_DO_APARELHO,
            borderRadius: RAIO_DO_APARELHO,
            backgroundColor: cores.aparelho,
            borderWidth: StyleSheet.hairlineWidth * 2,
            borderColor: cores.borda,
          },
          sombraDoTema(cores, true),
        ]}
      >
        <View
          style={{
            flex: 1,
            borderRadius: RAIO_DO_APARELHO - BORDA_DO_APARELHO,
            // É o recorte que faz a pílula flutuante e a aurora pararem na
            // curva do aparelho em vez de vazarem para o bisel.
            overflow: 'hidden',
            backgroundColor: cores.fundo,
          }}
        >
          {children}
        </View>
      </View>
    </View>
  );
}
