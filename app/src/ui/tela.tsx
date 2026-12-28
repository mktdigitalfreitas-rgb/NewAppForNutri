import type { ReactNode } from 'react';
import {
  RefreshControl,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { espaco, larguraMaxima, useCores } from '@/tema';
import { Aurora } from './aurora';

/**
 * Screen — a moldura de toda tela.
 *
 * Três coisas que ela resolve de uma vez:
 *
 *  1. Aurora opcional no fundo, atrás do conteúdo, sem capturar toque.
 *  2. Largura máxima de 720 px em tela ampla. O build web é o site publicado,
 *     e um app de saúde lido no notebook continua sendo um app de saúde — não
 *     vira painel largo.
 *  3. Área segura embaixo, somada ao respiro da barra de abas.
 *
 * "Puxar para atualizar" NÃO troca o conteúdo por esqueleto: o conteúdo antigo
 * fica na tela até o novo chegar, senão a tela pisca a cada atualização.
 */
export function Screen({
  children,
  aurora = false,
  atualizando,
  onAtualizar,
  semRolagem = false,
  style,
}: {
  children: ReactNode;
  /** Liga a lavagem de gradiente no fundo. Para telas de destaque. */
  aurora?: boolean;
  atualizando?: boolean;
  onAtualizar?: () => void;
  /** Para telas que gerenciam a própria rolagem (conversa, lista virtualizada). */
  semRolagem?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const insets = useSafeAreaInsets();

  const conteudo = (
    <View style={{ width: '100%', maxWidth: larguraMaxima, alignSelf: 'center', flex: semRolagem ? 1 : 0 }}>
      {children}
    </View>
  );

  const preenchimento: ViewStyle = {
    padding: espaco.lg,
    gap: espaco.lg,
    paddingBottom: espaco.xxl * 2 + insets.bottom,
  };

  return (
    <View style={{ flex: 1, backgroundColor: cores.fundo }}>
      {aurora ? <Aurora /> : null}
      {semRolagem ? (
        <View style={[{ flex: 1 }, preenchimento, style]}>{conteudo}</View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[preenchimento, style]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onAtualizar ? (
              <RefreshControl
                refreshing={atualizando ?? false}
                onRefresh={onAtualizar}
                tintColor={cores.principal}
                colors={[cores.principal]}
              />
            ) : undefined
          }
        >
          {conteudo}
        </ScrollView>
      )}
    </View>
  );
}
