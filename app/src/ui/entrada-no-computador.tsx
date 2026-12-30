import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { MEDIDA_DO_TEXTO, espaco, fonte, marca, raio, useCores, useForma } from '@/tema';
import { Aurora } from './aurora';
import { LogoMarca } from './logo-marca';

/** Largura do formulário de entrada no computador. Formulário tem largura de formulário. */
const LARGURA_DO_FORMULARIO = 400;

/**
 * A moldura da entrada no computador — a tela dividida.
 *
 * **O problema que ela resolve:** em 1440 px o formulário de entrada ocupava os
 * 1440 inteiros. O campo de e-mail tinha um metro de comprimento e o olho
 * perdia a linha. É a primeira coisa que qualquer pessoa vê, e parecia site
 * quebrado.
 *
 * **A proposta, aprovada:** à esquerda uma faixa calma com a aurora, a marca e
 * uma frase do que o app é — espaço que existe no monitor e não existe no
 * celular, usado para dizer quem somos, sem propaganda. À direita o MESMO
 * formulário de sempre, limitado a 400 px e centrado.
 *
 * **No celular este componente não desenha nada.** A faixa da esquerda
 * simplesmente não existe abaixo de 1024 px e a tela volta a ser exatamente o
 * que é hoje — nenhuma `View` a mais na árvore.
 *
 * O tom é sóbrio de propósito: se a frase virar propaganda, estraga a calma, e
 * calma é o que um app de saúde vende. Os textos entram por props porque eles
 * vivem no i18n, e `ui/` não conhece catálogo de texto.
 */
export function MolduraDeEntrada({
  children,
  titulo,
  frase,
  rodape,
}: {
  children: ReactNode;
  /** Uma linha do que o app é. Sóbria: não é chamada de venda. */
  titulo: string;
  frase: string;
  /** A linha discreta do pé da faixa, sobre privacidade. */
  rodape?: string;
}) {
  const cores = useCores();
  const { computador } = useForma();

  if (!computador) return <>{children}</>;

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: cores.fundo }}>
      <View
        // Decorativa inteira: quem chega com leitor de tela quer o formulário,
        // e o nome do app já está no título da página. A frase é lida só por
        // quem rolar até ela de propósito.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          flex: 1,
          justifyContent: 'center',
          paddingHorizontal: espaco.xxxl,
          borderRightWidth: 1,
          borderRightColor: cores.borda,
        }}
      >
        <Aurora />
        <View style={{ gap: espaco.lg, maxWidth: MEDIDA_DO_TEXTO }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaco.md,
            }}
          >
            <LogoMarca tamanho={40} />
            <Text style={{ ...fonte.secao, fontSize: 22, color: cores.texto }}>{marca.nome}</Text>
          </View>
          <Text style={{ ...fonte.titulo, lineHeight: 38, color: cores.texto }}>{titulo}</Text>
          <Text style={{ ...fonte.corpo, lineHeight: 26, color: cores.textoFraco }}>{frase}</Text>
          {rodape ? (
            <Text
              style={{
                ...fonte.legenda,
                color: cores.textoApagado,
                marginTop: espaco.lg,
              }}
            >
              {rodape}
            </Text>
          ) : null}
        </View>
      </View>

      <View
        style={{
          width: LARGURA_DO_FORMULARIO + espaco.xxl * 2,
          justifyContent: 'center',
          backgroundColor: cores.fundo,
          borderTopLeftRadius: raio.sm,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: LARGURA_DO_FORMULARIO,
            alignSelf: 'center',
          }}
        >
          {children}
        </View>
      </View>
    </View>
  );
}
