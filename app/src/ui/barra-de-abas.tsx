import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ALTURA_DA_PILULA,
  ALTURA_DA_PILULA_ENCOLHIDA,
  FOLGA_ABAIXO_DA_PILULA,
  RESPIRO_DA_PILULA,
  larguraDaPilula,
  larguraEncolhidaDaPilula,
  molaPressao,
  raio,
  sombraDoTema,
  tetoDeMoldura,
  toque,
  useCores,
  useForma,
  useMovimento,
} from '@/tema';
import type { DestinoDeAba } from './destinos';
import { PontoDeAviso } from './ponto-de-aviso';
import { useBarraParada, useRecolhimentoDaBarra } from './recolhimento';
import { tato } from './tato';

/**
 * A barra de navegação em pílula flutuante.
 *
 * **O que isto substitui, e por quê.** A barra era uma faixa de vidro de borda
 * a borda com SEIS destinos — Hoje, Plano, Diário, Progresso, Conversa,
 * Perfil. Em 390 px isso dá 65 px por aba, e a queixa do dono foi direta:
 * "está muito poluída". Nenhum truque visual conserta seis destinos, então o
 * corte veio primeiro: Diário entrou dentro de Progresso (são a mesma casa —
 * "o que eu comi" e "no que deu"), e a Conversa saiu da barra e virou um botão
 * no cabeçalho, com ponto quando há mensagem nova. Sobraram quatro.
 *
 * **A pílula.** Opaca, nunca de vidro. O MOTIVO publicado estava
 * superestimado, e o fiscal achou: os 4,14:1 que este comentário atribuía à
 * "pílula translúcida" são o contraste do verde ativo sobre a aurora CRUA, sem
 * material nenhum por cima. Com vidro de verdade (o material da moldura, a
 * 0,94 de opacidade) a medição dá 4,72:1 a 4,83:1 conforme a faixa da aurora —
 * passa no AA. A decisão de ir opaca continua certa, por três razões que não
 * dependem daquele número: opaca dá 4,67:1 garantido em QUALQUER fundo (e a
 * pílula flutua sobre conteúdo que rola, inclusive fotos); fica idêntica no
 * Android, onde não há desfoque; e é a única superfície do app sem escolha de
 * vidro a fazer, o que é uma explicação a menos. Tabela em `docs/DESIGN.md`.
 *
 * **Encolhe, não some.** Rolando para baixo, a pílula recua para
 * 194 px (mais, se houver mais destinos) e perde o rótulo, mas CONTINUA ali:
 * ninguém precisa descobrir um gesto para trazer a navegação de volta. Num app
 * de saúde, com gente mais velha e gente usando o celular com uma mão só,
 * sumir de vez era o risco que não valia os 82 px ganhos.
 *
 * **Rótulo só no ativo.** Menos texto na tela, e ainda assim "onde eu estou?"
 * respondido por palavra, e não só por cor — que é o que falha para quem não
 * distingue verde de cinza.
 *
 * **Nada se mexe com "reduzir movimento" ou com leitor de tela ligado.** Nesses
 * casos a pílula fica aberta e parada; ver `useBarraParada`.
 *
 * O componente é puro: recebe os destinos, qual está ativo e um aviso de
 * toque. Quem conhece o navegador são os dois leiautes de abas.
 */
export function BarraDeAbasEmPilula({
  destinos,
  rotaAtiva,
  onEscolher,
}: {
  destinos: readonly DestinoDeAba[];
  /** A rota do destino aceso, ou `null` numa tela de dentro. */
  rotaAtiva: string | null;
  onEscolher: (rota: string) => void;
}) {
  const cores = useCores();
  const areaSegura = useSafeAreaInsets();
  // A largura ÚTIL, e não a da janela: no modo telefone do computador a janela
  // tem 1440 px mas o app tem 412, e uma pílula dimensionada pela janela
  // sairia pelas bordas do aparelho desenhado.
  const { larguraUtil } = useForma();
  const parada = useBarraParada();

  const compartilhado = useRecolhimentoDaBarra();
  // Fora do navegador de abas (galeria, por exemplo) a pílula tem o próprio
  // valor, parado em "aberta". Hook nenhum pode ser condicional.
  const proprio = useSharedValue(0);
  const recolhida = compartilhado ?? proprio;

  const larguraAberta = larguraDaPilula(larguraUtil);
  // Encolhida cresce se houver mais destinos: nenhum alvo cai abaixo de 44.
  const larguraEncolhida = larguraEncolhidaDaPilula(destinos.length);

  /**
   * O mesmo estado, em JavaScript.
   *
   * A animação inteira roda na thread de UI, mas o LEIAUTE dos itens muda de
   * regra entre os dois estados — aberta, o item ativo tem a largura do seu
   * conteúdo e os outros dividem o resto; encolhida, os quatro são iguais,
   * para nenhum alvo cair abaixo do piso de toque. Isso é uma troca de estilo,
   * não uma interpolação, e precisa de um `useState`. É uma travessia de ponte
   * por recolhimento — não por quadro.
   */
  const [encolhida, setEncolhida] = useState(false);
  useAnimatedReaction(
    // `parada` entra aqui também, e não só no estilo: sem isto, com movimento
    // reduzido a pílula mantinha a largura aberta (certo) mas perdia o rótulo
    // (errado) — meio recolhimento, que é pior que os dois estados inteiros.
    () => !parada && recolhida.value > 0.5,
    (agora, antes) => {
      if (agora !== antes) runOnJS(setEncolhida)(agora);
    },
    [recolhida, parada],
  );

  const estiloDaPilula = useAnimatedStyle(() => {
    const r = parada ? 0 : recolhida.value;
    return {
      width: interpolate(r, [0, 1], [larguraAberta, larguraEncolhida]),
      height: interpolate(r, [0, 1], [ALTURA_DA_PILULA, ALTURA_DA_PILULA_ENCOLHIDA]),
    };
  }, [larguraAberta, larguraEncolhida, parada]);

  /**
   * Teto de largura do item ativo.
   *
   * O item ativo tem a largura do seu conteúdo (ícone + rótulo), o que o deixa
   * crescer junto com a fonte do sistema. O teto existe para que esse
   * crescimento nunca espreme os outros três abaixo do alvo mínimo de toque.
   */
  const larguraMaximaDoAtivo =
    larguraAberta - RESPIRO_DA_PILULA * 2 - (destinos.length - 1) * toque.minimo;

  return (
    <View
      // `box-none`: a faixa inteira não captura toque, só a pílula dentro dela.
      // Sem isto, a barra invisível engoliria o toque no último cartão da lista.
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: areaSegura.bottom + FOLGA_ABAIXO_DA_PILULA,
        alignItems: 'center',
      }}
    >
      <Animated.View
        accessibilityRole="tablist"
        style={[
          {
            borderRadius: raio.cheio,
            backgroundColor: cores.molduraOpaca,
            // 1.4.11 pede 3:1 no contorno de um controle: `bordaForte` dá
            // 3,51:1 sobre a moldura clara. É o que separa a pílula do
            // conteúdo que desliza por baixo dela.
            borderWidth: StyleSheet.hairlineWidth * 2,
            borderColor: cores.bordaForte,
            padding: RESPIRO_DA_PILULA,
          },
          sombraDoTema(cores, true),
          estiloDaPilula,
        ]}
      >
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: raio.cheio,
            // Enquanto a pílula encolhe, o que ainda não coube é cortado pela
            // curva dela, em vez de vazar por cima da sombra.
            overflow: 'hidden',
          }}
        >
          {destinos.map((destino) => (
            <ItemDaPilula
              key={destino.rota}
              destino={destino}
              ativo={destino.rota === rotaAtiva}
              encolhida={encolhida}
              recolhida={recolhida}
              parada={parada}
              larguraMaxima={larguraMaximaDoAtivo}
              onPress={() => onEscolher(destino.rota)}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

function ItemDaPilula({
  destino,
  ativo,
  encolhida,
  recolhida,
  parada,
  larguraMaxima,
  onPress,
}: {
  destino: DestinoDeAba;
  ativo: boolean;
  encolhida: boolean;
  recolhida: SharedValue<number>;
  parada: boolean;
  larguraMaxima: number;
  onPress: () => void;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);

  /**
   * A largura que o rótulo TEM quando desenhado por inteiro.
   *
   * Medida uma vez (e de novo se a fonte do sistema mudar) para que o recolher
   * anime a largura dele até zero. A alternativa — deixar o texto ser espremido
   * — produz reticências no meio da animação, que é feio e ainda por cima
   * pisca.
   */
  const [larguraDoRotulo, setLarguraDoRotulo] = useState(0);

  const estiloDeToque = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));

  const estiloDoRotulo = useAnimatedStyle(() => {
    const r = parada ? 0 : recolhida.value;
    return {
      opacity: interpolate(r, [0, 0.5], [1, 0], Extrapolation.CLAMP),
      width:
        larguraDoRotulo > 0
          ? interpolate(r, [0, 1], [larguraDoRotulo, 0], Extrapolation.CLAMP)
          : 'auto',
    };
  }, [larguraDoRotulo, parada]);

  const estiloDaAltura = useAnimatedStyle(() => {
    const r = parada ? 0 : recolhida.value;
    return {
      height: interpolate(
        r,
        [0, 1],
        [
          ALTURA_DA_PILULA - RESPIRO_DA_PILULA * 2,
          ALTURA_DA_PILULA_ENCOLHIDA - RESPIRO_DA_PILULA * 2,
        ],
      ),
    };
  }, [parada]);

  // Encolhida, os itens são iguais e dividem a pílula de 194 — com quatro
  // destinos dá 45,5 px de largura por 44 de altura, as duas dimensões acima
  // do piso de 44. Aberta, o ativo cabe o seu rótulo e os outros dividem o que
  // sobra, nunca abaixo do alvo mínimo.
  const leiaute = encolhida
    ? { flex: 1, minWidth: 0 }
    : ativo
      ? { flexGrow: 0, flexShrink: 1, maxWidth: larguraMaxima }
      : { flex: 1, minWidth: toque.minimo };

  const mostrarRotulo = ativo && !encolhida;

  return (
    <Animated.View style={[leiaute, estiloDeToque]}>
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={
          destino.aviso && destino.rotuloDoAviso ? destino.rotuloDoAviso : destino.rotulo
        }
        accessibilityState={{ selected: ativo }}
        onPressIn={() => {
          escala.value = withSpring(0.96, movimento.mola(molaPressao));
        }}
        onPressOut={() => {
          escala.value = withSpring(1, movimento.mola(molaPressao));
        }}
        onPress={() => {
          if (!ativo) tato.leve();
          onPress();
        }}
      >
        <Animated.View
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: mostrarRotulo ? 7 : 0,
              paddingHorizontal: mostrarRotulo ? 14 : 0,
              borderRadius: raio.cheio,
              backgroundColor: ativo ? cores.principalFraco : 'transparent',
            },
            estiloDaAltura,
          ]}
        >
          {/*
            O ponto de "tem mensagem nova" (Rodada 8). Ele acompanha o DESTINO:
            a Conversa voltou para a barra e o botão do cabeçalho que levava o
            ponto deixou de existir. Quem conta quantas são é o rótulo
            acessível, logo acima.
          */}
          <PontoDeAviso aceso={destino.aviso === true}>
            <Ionicons
              name={ativo ? destino.iconeAtivo : destino.icone}
              size={24}
              color={ativo ? cores.principal : cores.textoFraco}
            />
          </PontoDeAviso>
          {mostrarRotulo ? (
            <Animated.View style={[{ overflow: 'hidden' }, estiloDoRotulo]}>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={tetoDeMoldura.aba}
                onLayout={(e) => {
                  const medida = Math.ceil(e.nativeEvent.layout.width);
                  if (medida > 0 && medida !== larguraDoRotulo) setLarguraDoRotulo(medida);
                }}
                style={{ fontSize: 14, fontWeight: '600', color: cores.principal }}
              >
                {destino.rotulo}
              </Text>
            </Animated.View>
          ) : null}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
