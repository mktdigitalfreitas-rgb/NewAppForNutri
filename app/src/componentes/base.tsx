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
      maxFontSizeMultiplier={tetoDeTexto ?? tetoDeFonte(tipo)}
      style={[fonte[tipo], { color: mapa[cor ?? 'texto'] }, style]}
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
  const respiro = respiroDaTela({
    areaSeguraEmbaixo: areaSegura.bottom,
    base: espaco.lg,
    comBarraDeAbas,
  });
  return (
    <Animated.ScrollView
      style={{ flex: 1, backgroundColor: cores.fundo }}
      contentContainerStyle={[respiro, style]}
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
      {children}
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
