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
  GAP_DO_ROTULO,
  RESPIRO_DO_ATIVO,
  larguraEncolhidaDaPilula,
  aplicarMedicao,
  chaveDaMedicao,
  medicaoVazia,
  medicaoVigente,
  tamanhoDesenhadoDoRotulo,
  tetoDoRotulo,
  molaPressao,
  planoDaPilula,
  raio,
  sombraDoTema,
  tetoDeMoldura,
  toque,
  useCores,
  useForma,
  useMovimento,
  useEscalaDoAparelho,
  useFonteEscalada,
  useTamanhoDeIcone,
  useTextoAmpliado,
} from '@/tema';
import type { MedicaoDoRotulo } from '@/tema';
import type { DestinoDeAba } from './destinos';
import { PontoDeAviso } from './ponto-de-aviso';
import { useAnelDeFoco } from './foco';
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
  larguraDisponivel,
}: {
  destinos: readonly DestinoDeAba[];
  /** A rota do destino aceso, ou `null` numa tela de dentro. */
  rotaAtiva: string | null;
  onEscolher: (rota: string) => void;
  /**
   * A largura em que desenhar, para quem não é a janela inteira.
   *
   * Só a galeria passa isto, e é o que torna o defeito desta rodada
   * VERIFICÁVEL a olho: a barra dos dois papéis desenhada lado a lado em 320,
   * 360 e 390 px, na mesma tela, sem redimensionar janela nenhuma. Era
   * exatamente a comparação que ninguém conseguia fazer quando a foto chegou.
   */
  larguraDisponivel?: number;
}) {
  const cores = useCores();
  const areaSegura = useSafeAreaInsets();
  // A largura ÚTIL, e não a da janela: no modo telefone do computador a janela
  // tem 1440 px mas o app tem 412, e uma pílula dimensionada pela janela
  // sairia pelas bordas do aparelho desenhado.
  const { larguraUtil: larguraDaJanela } = useForma();
  const larguraUtil = larguraDisponivel ?? larguraDaJanela;
  const parada = useBarraParada();

  const compartilhado = useRecolhimentoDaBarra();
  // Fora do navegador de abas (galeria, por exemplo) a pílula tem o próprio
  // valor, parado em "aberta". Hook nenhum pode ser condicional.
  const proprio = useSharedValue(0);
  const recolhida = compartilhado ?? proprio;

  // Quanto o texto e o ícone estão ampliados AGORA. Os dois entram na conta da
  // pílula: letra grande e ícone grande ao mesmo tempo é o pior caso real, e
  // tem teste (`pilula.test.ts`).
  const { escala } = useTextoAmpliado();
  const tamanhoDoIcone = useTamanhoDeIcone();

  /**
   * O PLANO da pílula, calculado antes de desenhar.
   *
   * Aqui estava o defeito que o dono fotografou: o espaço do rótulo não era
   * calculado, era DESCOBERTO por medição — e a primeira medição virava
   * largura fixa para sempre. Agora a conta vem pronta de `tema/pilula.ts`,
   * que é pura e testada em 320/360/390/412, nos dois papéis e nas duas
   * escalas. O componente não decide mais nada: aplica.
   *
   * `rotuloMedido: 0` de propósito — as três respostas que o desenho precisa
   * (quanto sobra para o rótulo, se vale a pena ter rótulo, qual o teto do
   * item ativo) não dependem do texto, só da geometria. Cortar a medição pelo
   * espaço é trabalho do item, logo abaixo.
   */
  const plano = planoDaPilula({
    larguraUtil,
    destinos: destinos.length,
    rotuloMedido: 0,
    escala,
    icone: tamanhoDoIcone,
  });

  const larguraAberta = plano.larguraAberta;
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
              larguraMaxima={plano.larguraMaximaDoAtivo}
              espacoParaORotulo={plano.espacoParaORotulo}
              soIcones={plano.soIcones}
              tamanhoDoIcone={tamanhoDoIcone}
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
  espacoParaORotulo,
  soIcones,
  tamanhoDoIcone,
  onPress,
}: {
  destino: DestinoDeAba;
  ativo: boolean;
  encolhida: boolean;
  recolhida: SharedValue<number>;
  parada: boolean;
  larguraMaxima: number;
  /** O espaço real que sobra para o rótulo. Nenhuma medição passa disto. */
  espacoParaORotulo: number;
  /** Abaixo do piso de rótulo a barra inteira fica só com ícones. */
  soIcones: boolean;
  tamanhoDoIcone: number;
  onPress: () => void;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const foco = useAnelDeFoco();
  const escala = useSharedValue(1);
  // 14 px, ampliados pela chave do app até o teto do rótulo de moldura — o
  // mesmo teto que `maxFontSizeMultiplier` aplica à escala do aparelho, para
  // que os dois caminhos parem no mesmo lugar e a conta da pílula continue
  // valendo.
  const tamanhoDoRotulo = useFonteEscalada(14, tetoDeMoldura.aba);
  const escalaDoAparelho = useEscalaDoAparelho();

  /**
   * A medição do rótulo, e o mundo em que ela foi tirada.
   *
   * **Aqui morava a catraca, e ela voltou uma vez.** A primeira volta: a medida
   * era usada como `width` de leiaute, então o `onLayout` só podia reportar o
   * número já pregado e a guarda nunca mais disparava. Isso virou `maxWidth` —
   * um TETO, que maior que o conteúdo não estica nada e cortado pelo espaço
   * produz reticências dentro da bolha.
   *
   * **A segunda volta, publicada, foi pior**, porque o conserto parecia feito:
   * a invalidação era um `useEffect` com uma lista de dependências escrita à
   * mão, e o tamanho da LETRA ficou de fora dela. Mudar a letra pela engrenagem
   * não acordava o efeito (e `espacoParaORotulo` não depende da escala, então
   * também não entrava por tabela), o teto de 85 px continuava valendo para um
   * texto que agora pedia 110, o texto cortava dentro do teto e o `onLayout`
   * reportava de volta o mesmo 85. Catraca travada por dado obsoleto.
   *
   * Agora **não há lista escrita à mão e não há efeito**: a medição carrega a
   * CHAVE do mundo em que foi tirada, e `medicaoVigente` a descarta no mesmo
   * quadro em que a chave muda. A decisão inteira é pura, mora em
   * `tema/medicao-do-rotulo.ts` e tem o caso do fiscal como teste — era disso
   * que a rodada passada precisava e não tinha, porque o defeito nunca esteve
   * na aritmética.
   */
  const chave = chaveDaMedicao({
    rotulo: destino.rotulo,
    // O tamanho DESENHADO, e não o pedido. O `<Text>` multiplica o que
    // pedimos pelo `fontScale` do aparelho (limitado pelo mesmo
    // `maxFontSizeMultiplier` que está lá embaixo), e a Rodada 10 guardou só o
    // que o app acrescenta — então ampliar a letra nos Ajustes do SISTEMA não
    // mudava a chave e a catraca voltava pela terceira porta. P1 da Rodada 11.
    tamanhoDaFonte: tamanhoDesenhadoDoRotulo({
      tamanhoPedido: tamanhoDoRotulo,
      escalaDoAparelho,
      teto: tetoDeMoldura.aba,
    }),
    tamanhoDoIcone,
    espacoParaORotulo,
    soIcones,
  });
  const [guardada, setMedicao] = useState<MedicaoDoRotulo>(() => medicaoVazia(chave));
  const medicao = medicaoVigente(guardada, chave);

  /**
   * O teto do rótulo, já cortado pelo espaço que existe.
   *
   * Enquanto ninguém mediu NESTE mundo, o teto é o próprio espaço disponível:
   * o primeiro quadro depois de uma mudança desenha com toda a caixa que há, em
   * vez de herdar o teto de um texto que já não existe.
   */
  const teto = tetoDoRotulo({ medicao, espacoParaORotulo });

  const estiloDeToque = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));

  const estiloDoRotulo = useAnimatedStyle(() => {
    const r = parada ? 0 : recolhida.value;
    return {
      opacity: interpolate(r, [0, 0.5], [1, 0], Extrapolation.CLAMP),
      // `maxWidth`, e não `width`: o recolher fecha o teto até zero (o mesmo
      // efeito visual de antes), mas em nenhum quadro o invólucro pode ficar
      // MAIOR do que o conteúdo ou do que a caixa.
      maxWidth: interpolate(r, [0, 1], [teto, 0], Extrapolation.CLAMP),
    };
  }, [teto, parada]);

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
  //
  // `flexShrink: 1` e `minWidth: 0` em TODO o caminho (item, `Pressable`,
  // cápsula, invólucro do rótulo) é a segunda metade do conserto: antes o
  // caminho inteiro tinha encolhimento desligado, então, quando o conteúdo
  // pedia mais do que a caixa tinha, nada cedia e a sobra virava transbordo
  // para os dois lados — por cima do vizinho e para fora da bolha. Agora o
  // aperto CHEGA ao texto, que é o único elemento capaz de responder a ele (com
  // reticências).
  const leiaute = encolhida
    ? { flex: 1, minWidth: 0 }
    : ativo
      ? { flexGrow: 0, flexShrink: 1, minWidth: 0, maxWidth: larguraMaxima }
      : { flex: 1, flexShrink: 1, minWidth: toque.minimo };

  const mostrarRotulo = ativo && !encolhida && !soIcones;

  return (
    <Animated.View style={[leiaute, estiloDeToque]}>
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={
          destino.aviso && destino.rotuloDoAviso ? destino.rotuloDoAviso : destino.rotulo
        }
        accessibilityState={{ selected: ativo }}
        /*
          `aria-selected` ESCRITO, e não só `accessibilityState`.
          `react-native-web` não encaminha `accessibilityState` para o DOM
          (`forwardedProps/index.js` lista `aria-selected` e o antigo
          `accessibilitySelected`, e nenhum `accessibilityState`): o resultado
          publicado era quatro `[role="tab"]` sem nenhum `aria-selected`, isto
          é, um leitor de tela na web em que ABA NENHUMA é a atual. No nativo o
          `accessibilityState` funciona; os dois ficam, porque o React Native
          aceita `aria-selected` desde a 0.71 e os dois dizem a mesma coisa.
        */
        aria-selected={ativo}
        // O alvo de toque nunca encolhe junto com o texto: 44 px é piso.
        style={[{ flexShrink: 1, minWidth: toque.minimo }, foco.estilo]}
        onFocus={foco.props.onFocus}
        onBlur={foco.props.onBlur}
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
              // Os dois números são os mesmos de `tema/pilula.ts`
              // (`GAP_DO_ROTULO`, `RESPIRO_DO_ATIVO`): a conta que decide o
              // espaço e o desenho que o gasta têm de ser o MESMO número, ou a
              // conta não serve para nada.
              gap: mostrarRotulo ? GAP_DO_ROTULO : 0,
              paddingHorizontal: mostrarRotulo ? RESPIRO_DO_ATIVO : 0,
              borderRadius: raio.cheio,
              backgroundColor: ativo ? cores.principalFraco : 'transparent',
              flexShrink: 1,
              minWidth: 0,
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
              size={tamanhoDoIcone}
              color={ativo ? cores.principal : cores.textoFraco}
            />
          </PontoDeAviso>
          {mostrarRotulo ? (
            <Animated.View
              style={[{ overflow: 'hidden', flexShrink: 1, minWidth: 0 }, estiloDoRotulo]}
            >
              <Text
                numberOfLines={1}
                // Reticências, e não corte seco: "Progres…" diz que há mais
                // palavra ali; "Progres" parece um rótulo errado.
                ellipsizeMode="tail"
                maxFontSizeMultiplier={tetoDeMoldura.aba}
                onLayout={(e) => {
                  /*
                    A medição é só uma DICA para o teto, e não a largura do
                    leiaute. `aplicarMedicao` arredonda, ignora medida não
                    positiva e devolve a MESMA referência quando nada mudou —
                    por isso este `setMedicao` não gira em falso. A medição
                    nasce já carimbada com a chave do mundo de agora, então ela
                    morre sozinha quando o mundo mudar.
                  */
                  setMedicao((antes) =>
                    aplicarMedicao(
                      medicaoVigente(antes, chave),
                      e.nativeEvent.layout.width,
                      {
                        // A guarda contra medir o texto JÁ truncado: a linha
                        // que encosta na borda da caixa reporta a caixa, não o
                        // texto, e o teto só sabe descer. Ver `aplicarMedicao`.
                        espacoParaORotulo,
                        toleranciaDeReticencias: tamanhoDoRotulo,
                      },
                    ),
                  );
                }}
                style={{
                  fontSize: tamanhoDoRotulo,
                  fontWeight: '600',
                  color: cores.principal,
                  flexShrink: 1,
                }}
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
