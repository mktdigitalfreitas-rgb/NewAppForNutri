import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import {
  ICONE_DA_ABA,
  espaco,
  molaPressao,
  raio,
  sombraDoTema,
  toque,
  useCores,
  useMovimento,
  useTamanhoDeIcone,
} from '@/tema';
import { useAnelDeFoco } from './foco';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

export type VarianteDeIconButton = 'simples' | 'suave' | 'contorno' | 'principal' | 'moldura';
export type TamanhoDeIconButton = 'medio' | 'grande';

/**
 * IconButton — o botão redondo, de uma vez por todas.
 *
 * POR QUE existe: sem ele cada tela inventava o seu, e foi assim que nasceram
 * os alvos de 40 px que a auditoria encontrou em três lugares. Aqui o alvo é
 * `toque.confortavel` (48) ou `toque.grande` (56), nunca menos — o tamanho
 * VISUAL do ícone muda, o alvo não.
 *
 * **`rotulo` é obrigatório no tipo.** Um botão que é só um desenho é invisível
 * para VoiceOver, para o TalkBack e para o Controle por Voz ("tocar em quê?").
 * Sem rótulo isto não compila, e essa é a intenção: é a regra mais fácil de
 * esquecer e a mais cara de descobrir depois.
 *
 * Movimento: encolhe 4% com mola de pressão, como `Card` e `Button`. Com
 * "reduzir movimento" a mola vira salto instantâneo (vem pronto de
 * `useMovimento()`), e nada aqui anima leiaute.
 *
 * A variante `moldura` e o `aviso` nasceram juntos, no corte da Rodada 7: a
 * Conversa saiu da barra de abas e virou um botão no cabeçalho. Botão de
 * cabeçalho flutua sobre o conteúdo da tela, então precisa de superfície
 * própria (daí `moldura`), e tirar a Conversa da barra só é justo se o aviso
 * de mensagem nova vier junto (daí `aviso`).
 */
export function IconButton({
  icone,
  rotulo,
  onPress,
  variante = 'simples',
  tamanho = 'medio',
  tom,
  aviso = false,
  desabilitado = false,
  comTato = true,
  style,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  /** Nome acessível. Obrigatório: diga a AÇÃO ("Fechar aviso"), não o desenho. */
  rotulo: string;
  onPress: () => void;
  variante?: VarianteDeIconButton;
  tamanho?: TamanhoDeIconButton;
  /** Cor do ícone, quando o papel pede (ex.: o tom do `Toast`). */
  tom?: string;
  /**
   * Ponto de "há algo novo aqui".
   *
   * NUNCA sozinho: quem o usa tem de dizer o mesmo no `rotulo`, senão a
   * informação existe só para quem enxerga a cor.
   */
  aviso?: boolean;
  desabilitado?: boolean;
  /** Desligue em botão que repete muito (ex.: passo a passo de quantidade). */
  comTato?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);

  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  const foco = useAnelDeFoco();

  const alvo = tamanho === 'grande' ? toque.grande : toque.confortavel;
  /*
    O ícone acompanha a escolha de Acessibilidade (Rodada 9): 24/20 em repouso,
    e proporcionalmente maior em "Ícones grandes". O ALVO não muda com ele — já
    era 48/56, folgado em relação ao piso de 44 —, então aumentar o desenho não
    aproxima um botão do outro.
  */
  const fator = useTamanhoDeIcone() / ICONE_DA_ABA;
  const tamanhoDoIcone = Math.round((tamanho === 'grande' ? 24 : 20) * fator);

  const corDoIcone = desabilitado
    ? cores.textoApagado
    : (tom ??
      (variante === 'principal'
        ? cores.principalTexto
        : variante === 'suave'
          ? cores.principal
          : cores.texto));

  const fundo =
    variante === 'principal'
      ? cores.principal
      : variante === 'suave'
        ? cores.principalFraco
        : variante === 'moldura'
          ? cores.cartao
          : 'transparent';

  const comContorno = variante === 'contorno' || variante === 'moldura';

  return (
    <Pressionavel
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onFocus={foco.props.onFocus}
      onBlur={foco.props.onBlur}
      onPressIn={() => {
        escala.value = withSpring(0.96, movimento.mola(molaPressao));
      }}
      onPressOut={() => {
        escala.value = withSpring(1, movimento.mola(molaPressao));
      }}
      onPress={() => {
        if (comTato) tato.leve();
        onPress();
      }}
      style={[
        {
          width: alvo,
          height: alvo,
          borderRadius: raio.cheio,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: fundo,
          borderWidth: comContorno ? StyleSheet.hairlineWidth * 2 : 0,
          // 1.4.11 pede 3:1 para contorno de controle: `bordaForte`, medida.
          borderColor: comContorno ? cores.bordaForte : 'transparent',
          opacity: desabilitado ? 0.55 : 1,
        },
        variante === 'moldura' ? sombraDoTema(cores) : null,
        animado,
        foco.estilo,
        style,
      ]}
    >
      <Ionicons name={icone} size={tamanhoDoIcone} color={corDoIcone} />
      {aviso ? (
        <View
          // O anel da cor do próprio botão separa o ponto do ícone: sem ele,
          // ponto e desenho se encostam e viram uma mancha só.
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            width: 10,
            height: 10,
            borderRadius: raio.cheio,
            backgroundColor: cores.alerta,
            borderWidth: 2,
            borderColor: variante === 'moldura' ? cores.cartao : cores.fundo,
          }}
        />
      ) : null}
    </Pressionavel>
  );
}

/**
 * Respiro mínimo entre dois IconButton vizinhos.
 *
 * Dois alvos de 48 px encostados viram um alvo de 96 px com uma fronteira
 * invisível no meio — a pessoa acerta o botão errado e não entende por quê.
 */
export function FileiraDeIcones({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: espaco.md }, style]}>
      {children}
    </View>
  );
}
