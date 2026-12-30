import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Importado do arquivo, e não do índice de `@/ui`: metade dos componentes de
// `ui/` importa o `Txt` daqui, e passar pelo índice fecharia um ciclo.
import { useRolagemQueRecolheABarra } from '@/ui/recolhimento';
import {
  aparenciaDaAderencia,
  espaco,
  fonte,
  raio,
  respiroDaTela,
  sombra,
  tetoDeFonte,
  useCores,
  useFonteEscalada,
  useForma,
  type Cores,
} from '@/tema';
import type { EstadoDeAderencia } from '@/api/tipos';

/**
 * Texto com as cores do tema já aplicadas — e com o **teto de ampliação** do
 * papel (Rodada 6).
 *
 * É daqui que o teto chega nas 31 telas sem editar nenhuma: `Txt` é o texto do
 * app. O teto por papel, com as duas frases da HIG que o justificam, está em
 * `src/tema/tipografia.ts`. Quem precisar de outro valor passa `tetoDeTexto` —
 * é para a moldura (aba, alça), não para conteúdo.
 */
export function Txt({
  children,
  tipo = 'corpo',
  cor,
  style,
  numberOfLines,
  tetoDeTexto,
}: {
  children: ReactNode;
  tipo?: keyof typeof fonte;
  cor?: 'texto' | 'fraco' | 'apagado' | 'principal' | 'alerta' | 'aviso';
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  /** Só para texto de moldura (`tetoDeMoldura`). Conteúdo usa o teto do papel. */
  tetoDeTexto?: number;
}) {
  const cores = useCores();
  /*
    O tamanho de letra escolhido DENTRO do app (Rodada 9) chega às 31 telas por
    aqui, que é o mesmo caminho pelo qual chegou o teto por papel: `Txt` é o
    texto do app. A chave do app é um PISO da escala combinada, nunca um fator
    que se multiplica à do aparelho — a conta e o teto de 2,0 estão em
    `src/tema/acessibilidade.ts`, com teste, e foi essa conta que destravou um
    pedido que o design tinha recusado com razão na Rodada 6.
  */
  const teto = tetoDeTexto ?? tetoDeFonte(tipo);
  const tamanho = useFonteEscalada(fonte[tipo].fontSize, teto);
  const mapa: Record<string, string> = {
    texto: cores.texto,
    fraco: cores.textoFraco,
    apagado: cores.textoApagado,
    principal: cores.principal,
    alerta: cores.alerta,
    aviso: cores.aviso,
  };
  return (
    <Text
      numberOfLines={numberOfLines}
      maxFontSizeMultiplier={teto}
      style={[fonte[tipo], { fontSize: tamanho, color: mapa[cor ?? 'texto'] }, style]}
    >
      {children}
    </Text>
  );
}

export function Cartao({
  children,
  style,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const cores = useCores();
  const estilo = [
    {
      backgroundColor: cores.cartao,
      borderColor: cores.borda,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: raio.md,
      padding: espaco.lg,
    },
    sombra,
    style,
  ];
  if (!onPress) return <View style={estilo}>{children}</View>;
  return (
    <Pressable style={({ pressed }) => [estilo, pressed && { opacity: 0.7 }]} onPress={onPress}>
      {children}
    </Pressable>
  );
}

export function Botao({
  titulo,
  onPress,
  variante = 'principal',
  carregando = false,
  desabilitado = false,
  icone,
  style,
}: {
  titulo: string;
  onPress: () => void;
  variante?: 'principal' | 'secundario' | 'perigo' | 'texto';
  carregando?: boolean;
  desabilitado?: boolean;
  icone?: ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const inativo = desabilitado || carregando;

  const fundo =
    variante === 'principal' ? cores.principal
    : variante === 'perigo' ? cores.alertaFraco
    : variante === 'secundario' ? cores.cartao
    : 'transparent';
  const corDoTexto =
    variante === 'principal' ? cores.principalTexto
    : variante === 'perigo' ? cores.alerta
    : cores.principal;

  return (
    <Pressable
      onPress={inativo ? undefined : onPress}
      // Sem isso o leitor de tela anuncia "botão" e não diz que está inativo.
      accessibilityRole="button"
      accessibilityState={{ disabled: inativo, busy: carregando }}
      style={({ pressed }) => [
        {
          backgroundColor: fundo,
          borderRadius: raio.md,
          // 48 é o mínimo que um dedo acerta sem erro.
          minHeight: 48,
          paddingHorizontal: espaco.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: espaco.sm,
          opacity: inativo ? 0.5 : pressed ? 0.8 : 1,
          borderWidth: variante === 'secundario' ? StyleSheet.hairlineWidth : 0,
          borderColor: cores.borda,
        },
        style,
      ]}
    >
      {carregando ? (
        <ActivityIndicator color={corDoTexto} />
      ) : (
        <>
          {icone ? <Ionicons name={icone} size={19} color={corDoTexto} /> : null}
          <Text style={[fonte.corpoForte, { color: corDoTexto }]}>{titulo}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Campo({
  rotulo,
  valor,
  onChange,
  dica,
  ajuda,
  erro,
  ...resto
}: {
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  dica?: string;
  ajuda?: string;
  erro?: string | null;
  // `onChange` sai das props herdadas: o TextInput tem um `onChange` próprio,
  // que recebe um evento, e deixá-lo passar fazia o nosso (que recebe o texto)
  // colidir com ele.
} & Omit<
  ComponentProps<typeof TextInput>,
  'value' | 'onChange' | 'onChangeText' | 'style' | 'placeholder'
>) {
  const cores = useCores();
  return (
    <View style={{ gap: espaco.xs }}>
      <Txt tipo="corpoForte">{rotulo}</Txt>
      <TextInput
        value={valor}
        onChangeText={onChange}
        placeholder={dica}
        placeholderTextColor={cores.textoApagado}
        style={{
          ...fonte.corpo,
          color: cores.texto,
          backgroundColor: cores.cartao,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: erro ? cores.alerta : cores.borda,
          borderRadius: raio.md,
          paddingHorizontal: espaco.md,
          minHeight: 48,
        }}
        {...resto}
      />
      {erro ? <Txt tipo="legenda" cor="alerta">{erro}</Txt> : null}
      {!erro && ajuda ? <Txt tipo="legenda" cor="apagado">{ajuda}</Txt> : null}
    </View>
  );
}

/** Aviso de erro ou de sucesso, com papel de alerta para o leitor de tela. */
export function Aviso({ texto, tipo = 'erro' }: { texto: string; tipo?: 'erro' | 'ok' | 'atencao' }) {
  const cores = useCores();
  const { fundo, cor, icone } =
    tipo === 'erro' ? { fundo: cores.alertaFraco, cor: cores.alerta, icone: 'alert-circle' as const }
    : tipo === 'ok' ? { fundo: cores.sucessoFraco, cor: cores.sucesso, icone: 'checkmark-circle' as const }
    : { fundo: cores.avisoFraco, cor: cores.aviso, icone: 'information-circle' as const };

  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: fundo,
        borderRadius: raio.md,
        padding: espaco.md,
        flexDirection: 'row',
        gap: espaco.sm,
        alignItems: 'flex-start',
      }}
    >
      <Ionicons name={icone} size={19} color={cor} style={{ marginTop: 1 }} />
      <Text style={[fonte.legenda, { color: cor, flex: 1, lineHeight: 19 }]}>{texto}</Text>
    </View>
  );
}

export function Etiqueta({
  texto,
  cor,
  fundo,
}: {
  texto: string;
  cor: string;
  fundo: string;
}) {
  return (
    <View
      style={{
        backgroundColor: fundo,
        borderRadius: raio.cheio,
        paddingHorizontal: espaco.md,
        paddingVertical: 4,
      }}
    >
      <Text style={[fonte.legenda, { color: cor, fontWeight: '600' }]}>{texto}</Text>
    </View>
  );
}

/**
 * O estado de aderência, com cor E palavra.
 *
 * Nunca só a cor: a informação central da tela não pode depender de
 * distinguir verde de vermelho.
 */
export function EtiquetaDeAderencia({ estado }: { estado: EstadoDeAderencia }) {
  const cores = useCores();
  const { cor, fundo, rotulo } = aparenciaDaAderencia(estado, cores);
  return <Etiqueta texto={rotulo} cor={cor} fundo={fundo} />;
}

/**
 * Tela com rolagem e "arrastar para atualizar".
 *
 * `comBarraDeAbas` existe porque metade das telas do app NÃO tem barra de
 * abas: as cinco da entrada e as sete da ficha de um paciente são pilhas. Elas
 * reservavam 70 px de vão vazio no fim do conteúdo — espaço para uma barra que
 * não está ali, que numa tela de entrada aparece como um buraco embaixo do
 * botão.
 *
 * A conta mora em `tema/respiro.ts`, que tem teste e amarra o respiro à altura
 * real da barra: aqui estava `espaco.xxl * 2 + inset`, um 64 que não dizia de
 * onde vinha e que deixaria de cobrir a barra no dia em que ela crescesse. Foi
 * esse amarrado que fez a barra virar pílula sem nenhuma destas telas mudar
 * uma linha.
 *
 * A rolagem é `Animated.ScrollView` porque é ela que encolhe a pílula de
 * navegação ao descer e a abre ao subir — na thread de UI, sem custo por
 * quadro. Ver `src/ui/recolhimento.tsx`.
 */
export function Tela({
  children,
  atualizando,
  onAtualizar,
  comBarraDeAbas = true,
  style,
}: {
  children: ReactNode;
  atualizando?: boolean;
  onAtualizar?: () => void;
  /** Telas fora das abas (entrada, ficha de paciente) devem passar `false`. */
  comBarraDeAbas?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const areaSegura = useSafeAreaInsets();
  const aoRolar = useRolagemQueRecolheABarra();
  const forma = useForma();
  const respiro = respiroDaTela({
    areaSeguraEmbaixo: areaSegura.bottom,
    base: espaco.lg,
    // Com trilho lateral não há pílula embaixo: reservar o espaço dela
    // deixaria 86 px de vão no fim de toda tela do computador.
    comBarraDeAbas: comBarraDeAbas && forma.trilho === 'nenhum',
  });

  /**
   * O leiaute de janela larga, de graça para as 28 telas (Rodada 8).
   *
   * O trilho lateral e a faixa do topo flutuam por cima do conteúdo, como a
   * pílula já flutuava embaixo; quem reserva o espaço deles é a tela. E o
   * conteúdo ganha o teto de palco (1120 no computador, 412 no modo telefone,
   * 720 como sempre no celular) — era isto que faltava para o formulário de
   * entrada parar de ter um metro de comprimento em 1440 px.
   *
   * **Abaixo de 1024 px todos estes valores são os de antes**: `larguraDoTrilho`
   * e `faixaDoTopo` valem 0 e `palco` vale 720, e há teste disso
   * (`tema/computador.test.ts`).
   */
  const janelaLarga: ViewStyle = {
    // O trilho só é reservado por quem vive DENTRO das abas. As telas de fora
    // (entrada, ficha de um paciente) não têm trilho à esquerda, e reservar
    // 240 px ali empurraria o formulário de entrada para o meio do nada. É o
    // mesmo `comBarraDeAbas` que já distinguia as duas famílias de tela.
    paddingLeft: espaco.lg + (comBarraDeAbas ? forma.larguraDoTrilho : 0),
    paddingTop: espaco.lg + forma.faixaDoTopo,
    paddingRight: forma.computador ? espaco.xxl : espaco.lg,
  };

  /**
   * O teto de palco exige um invólucro, e o invólucro quase comeu o respiro
   * entre as seções de TODAS as telas.
   *
   * O vão entre os cartões vinha do `gap` no contêiner de conteúdo da rolagem,
   * onde os filhos eram diretos. Com um invólucro no meio, esse contêiner passa
   * a ter UM filho só — e `gap` entre um filho e nenhum outro não é vão nenhum.
   * Por isso `gap` e `alignItems`, as propriedades que falam dos FILHOS, descem
   * para o invólucro; respiro, `flexGrow` e `justifyContent` ficam onde estavam
   * (é o que mantém o formulário de entrada centrado na vertical).
   */
  const aplicado: ViewStyle = Object.assign({}, respiro, StyleSheet.flatten(style));
  const doConteudo: ViewStyle = {
    gap: aplicado.gap,
    rowGap: aplicado.rowGap,
    columnGap: aplicado.columnGap,
    alignItems: aplicado.alignItems,
  };

  return (
    <Animated.ScrollView
      style={{ flex: 1, backgroundColor: cores.fundo }}
      contentContainerStyle={[respiro, janelaLarga, style]}
      keyboardShouldPersistTaps="handled"
      onScroll={aoRolar}
      scrollEventThrottle={16}
      refreshControl={
        onAtualizar ? (
          <RefreshControl
            refreshing={atualizando ?? false}
            onRefresh={onAtualizar}
            tintColor={cores.principal}
          />
        ) : undefined
      }
    >
      <View
        style={[{ width: '100%', maxWidth: forma.palco, alignSelf: 'center' }, doConteudo]}
      >
        {children}
      </View>
    </Animated.ScrollView>
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  const cores = useCores();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: espaco.md,
        backgroundColor: cores.fundo,
      }}
    >
      <ActivityIndicator size="large" color={cores.principal} />
      <Txt tipo="legenda" cor="apagado">{texto}</Txt>
    </View>
  );
}

/**
 * Tela vazia.
 *
 * Diz o que fazer, não só que está vazio: "Nenhum registro" deixa a pessoa
 * parada; "Toque em Registrar para começar" não.
 */
export function Vazio({
  icone,
  titulo,
  texto,
  acao,
}: {
  icone: ComponentProps<typeof Ionicons>['name'];
  titulo: string;
  texto: string;
  acao?: { titulo: string; onPress: () => void };
}) {
  const cores = useCores();
  return (
    <View style={{ alignItems: 'center', gap: espaco.sm, paddingVertical: espaco.xxl }}>
      <Ionicons name={icone} size={44} color={cores.textoApagado} />
      <Txt tipo="corpoForte">{titulo}</Txt>
      <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center', maxWidth: 280 }}>
        {texto}
      </Txt>
      {acao ? (
        <Botao
          titulo={acao.titulo}
          onPress={acao.onPress}
          variante="secundario"
          style={{ marginTop: espaco.sm }}
        />
      ) : null}
    </View>
  );
}

export function Separador() {
  const cores = useCores();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: cores.borda }} />;
}

export function Linha({
  children,
  style,
  gap = espaco.sm,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
  );
}

export { type Cores };
