import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import {
  TRILHO_COM_ROTULO,
  TRILHO_SO_ICONE,
  espaco,
  molaPressao,
  raio,
  sombraDoTema,
  tetoDeMoldura,
  toque,
  marca,
  useCores,
  useMovimento,
  useTamanhoDeIcone,
} from '@/tema';
import { Avatar } from './avatar';
import { useAnelDeFoco } from './foco';
import type { DestinoDeAba } from './destinos';
import { LogoMarca } from './logo-marca';
import { PontoDeAviso } from './ponto-de-aviso';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

/** Quem está usando o app agora. É a camada 1 do quadro `papeis`. */
export type Identidade = {
  nome: string;
  /** A palavra do papel: "Nutricionista" ou "Paciente". Escrita, não colorida. */
  papel: string;
};

/** A ação principal do papel, no topo do trilho. */
export type AcaoDoTrilho = {
  rotulo: string;
  icone: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
};

/**
 * O trilho lateral — a navegação do computador.
 *
 * **Por que o trilho e não a pílula esticada.** A pílula flutuante de baixo é
 * um gesto de polegar. No computador o polegar não existe: o mouse teria de
 * descer até o rodapé da janela para trocar de tela, longe de todo o conteúdo,
 * e o olho de quem lê começa no canto superior esquerdo. A partir de 1024 px a
 * navegação sobe para a esquerda e fica parada ali — nada recolhe, nada
 * aparece ao passar o mouse, nada se esconde.
 *
 * **Duas larguras, e o porquê da do meio.** Com rótulo (240 px) a partir de
 * 1200. Entre 1024 e 1199 — notebook pequeno, janela encostada em metade da
 * tela — o trilho de 240 comeria um quinto da largura e sobraria pouco para
 * duas colunas, então vira 76 px só com ícone. A conta está em
 * `tema/computador.ts`, com teste.
 *
 * **O rodapé é a camada 1 do quadro `papeis`.** Nome e palavra do papel, num
 * lugar fixo, sempre visível — coisa que a pílula de baixo nunca teve. O dono
 * usa as duas contas no mesmo navegador, e um clique errado ali é anotar na
 * pessoa errada. Nenhuma cor diferente por papel, de propósito: tingir a
 * nutricionista de outra cor quebra o tema escuro e os contrastes medidos. A
 * diferença é a palavra escrita, não o enfeite.
 *
 * **Por que o trilho tem sombra.** A superfície dele é `cartao` (branco no
 * claro) e o fundo da página é `bruma` (#F4F7F5): 1,08:1 de diferença, ou
 * seja, invisível. A borda de meio pixel sozinha dá 1,15:1 e não resolve. O
 * que separa o trilho do conteúdo é a SOMBRA — ele é uma superfície acima da
 * página, como a pílula era. Subir a borda para `bordaForte` (3,26:1) também
 * resolveria, e foi descartado: uma régua escura de ponta a ponta da janela é
 * exatamente o tipo de linha dura que este design não usa.
 *
 * Componente puro: recebe destinos, qual está aceso, a identidade e os
 * avisos de toque. Quem conhece o navegador são os dois leiautes de abas.
 */
export function TrilhoLateral({
  destinos,
  rotaAtiva,
  onEscolher,
  comRotulo,
  identidade,
  acao,
}: {
  destinos: readonly DestinoDeAba[];
  rotaAtiva: string | null;
  onEscolher: (rota: string) => void;
  /** 240 px com ícone + rótulo; 76 px só ícone. */
  comRotulo: boolean;
  identidade?: Identidade | null;
  acao?: AcaoDoTrilho | null;
}) {
  const cores = useCores();

  return (
    <View
      accessibilityRole="navigation"
      style={[
        sombraDoTema(cores, true),
        {
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: comRotulo ? TRILHO_COM_ROTULO : TRILHO_SO_ICONE,
          // Opaco, pelo mesmo motivo da pílula: o conteúdo rola por baixo da
          // borda, e aqui pode passar foto. O efeito de profundidade vem da
          // borda e da diferença de luminância, não de transparecer.
          backgroundColor: cores.cartao,
          borderRightWidth: StyleSheet.hairlineWidth * 2,
          borderRightColor: cores.borda,
          paddingHorizontal: comRotulo ? espaco.md : espaco.sm,
          paddingTop: espaco.xl,
          paddingBottom: espaco.lg,
          gap: espaco.lg,
        },
      ]}
    >
      <View
        // A marca é decorativa aqui: o nome do app já está no título da
        // página, e repeti-lo ao leitor de tela a cada navegação só atrapalha.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaco.sm,
          justifyContent: comRotulo ? 'flex-start' : 'center',
          paddingHorizontal: comRotulo ? espaco.sm : 0,
        }}
      >
        <LogoMarca tamanho={comRotulo ? 30 : 26} />
        {comRotulo ? (
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={tetoDeMoldura.aba}
            style={{ fontSize: 17, fontWeight: '700', color: cores.texto }}
          >
            {marca.nome}
          </Text>
        ) : null}
      </View>

      {acao ? <AcaoPrincipal acao={acao} comRotulo={comRotulo} /> : null}

      <View accessibilityRole="tablist" style={{ gap: espaco.xs, flex: 1 }}>
        {destinos.map((destino) => (
          <ItemDoTrilho
            key={destino.rota}
            destino={destino}
            ativo={destino.rota === rotaAtiva}
            comRotulo={comRotulo}
            onPress={() => onEscolher(destino.rota)}
          />
        ))}
      </View>

      {identidade ? <RodapeDeIdentidade identidade={identidade} comRotulo={comRotulo} /> : null}
    </View>
  );
}

/*
  O anel de foco saiu daqui para `src/ui/foco.ts` (Rodada 9), onde virou
  `useAnelDeFoco()`: é `outline` em vez de borda (não desloca leiaute) e
  engrossa quando "Destacar o foco" está ligado em Configurações →
  Acessibilidade. Duas cópias da mesma ideia divergiriam na primeira correção.
*/

function ItemDoTrilho({
  destino,
  ativo,
  comRotulo,
  onPress,
}: {
  destino: DestinoDeAba;
  ativo: boolean;
  comRotulo: boolean;
  onPress: () => void;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);
  const foco = useAnelDeFoco();
  const tamanhoDoIcone = useTamanhoDeIcone();
  const animado = useAnimatedStyle(() => ({
    transform: [{ scale: escala.value }],
  }));

  return (
    <Pressionavel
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
      onFocus={foco.props.onFocus}
      onBlur={foco.props.onBlur}
      onPressIn={() => {
        escala.value = withSpring(0.98, movimento.mola(molaPressao));
      }}
      onPressOut={() => {
        escala.value = withSpring(1, movimento.mola(molaPressao));
      }}
      onPress={() => {
        if (!ativo) tato.leve();
        onPress();
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: comRotulo ? 'flex-start' : 'center',
          gap: espaco.md,
          // O alvo é o confortável (48), nunca o mínimo: aqui sobra espaço,
          // e onde sobra espaço não se economiza em alvo.
          minHeight: toque.confortavel,
          paddingHorizontal: comRotulo ? espaco.md : 0,
          borderRadius: raio.md,
          borderWidth: 0,
          backgroundColor: ativo ? cores.principalFraco : 'transparent',
        },
        foco.estilo,
        animado,
      ]}
    >
      {/* O mesmo ponto da pílula, pela mesma razão. Ver `ponto-de-aviso.tsx`. */}
      <PontoDeAviso aceso={destino.aviso === true} corDoAnel={cores.cartao}>
        <Ionicons
          name={ativo ? destino.iconeAtivo : destino.icone}
          // O trilho acompanha o tamanho de ícone escolhido em Acessibilidade,
          // como a pílula. Aqui sobra largura, então ele cresce sem conta
          // nenhuma a fazer: o rótulo ao lado já encolhe com reticências.
          size={tamanhoDoIcone}
          color={ativo ? cores.principal : cores.textoFraco}
        />
      </PontoDeAviso>
      {comRotulo ? (
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={tetoDeMoldura.aba}
          style={{
            flexShrink: 1,
            fontSize: 15,
            fontWeight: ativo ? '700' : '500',
            color: ativo ? cores.principal : cores.texto,
          }}
        >
          {destino.rotulo}
        </Text>
      ) : null}
    </Pressionavel>
  );
}

/**
 * A ação principal do papel, logo abaixo da marca.
 *
 * No celular quem faz este papel é o botão de destaque dentro da tela. No
 * trilho ela ganha um lugar fixo — é a única coisa do computador que o
 * celular não tem e que vale a pena ter.
 */
function AcaoPrincipal({ acao, comRotulo }: { acao: AcaoDoTrilho; comRotulo: boolean }) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);
  const foco = useAnelDeFoco();
  const animado = useAnimatedStyle(() => ({
    transform: [{ scale: escala.value }],
  }));

  return (
    <Pressionavel
      accessibilityRole="button"
      accessibilityLabel={acao.rotulo}
      onFocus={foco.props.onFocus}
      onBlur={foco.props.onBlur}
      onPressIn={() => {
        escala.value = withSpring(0.97, movimento.mola(molaPressao));
      }}
      onPressOut={() => {
        escala.value = withSpring(1, movimento.mola(molaPressao));
      }}
      onPress={() => {
        tato.leve();
        acao.onPress();
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: espaco.sm,
          minHeight: toque.confortavel,
          paddingHorizontal: comRotulo ? espaco.md : 0,
          borderRadius: raio.cheio,
          borderWidth: 0,
          backgroundColor: cores.principal,
        },
        foco.estilo,
        animado,
      ]}
    >
      <Ionicons name={acao.icone} size={20} color={cores.principalTexto} />
      {comRotulo ? (
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={tetoDeMoldura.aba}
          style={{
            fontSize: 15,
            fontWeight: '700',
            color: cores.principalTexto,
          }}
        >
          {acao.rotulo}
        </Text>
      ) : null}
    </Pressionavel>
  );
}

function RodapeDeIdentidade({
  identidade,
  comRotulo,
}: {
  identidade: Identidade;
  comRotulo: boolean;
}) {
  const cores = useCores();

  return (
    <View
      // Um grupo só, lido de uma vez: "Ana Freitas, Nutricionista". Em dois
      // nós o leitor de tela leria nome e papel como coisas separadas.
      accessible
      accessibilityLabel={`${identidade.nome}, ${identidade.papel}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaco.sm,
        paddingTop: espaco.md,
        borderTopWidth: StyleSheet.hairlineWidth * 2,
        borderTopColor: cores.borda,
        justifyContent: comRotulo ? 'flex-start' : 'center',
      }}
    >
      <Avatar nome={identidade.nome} tamanho={comRotulo ? 36 : 32} />
      {comRotulo ? (
        <View style={{ flexShrink: 1 }}>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={tetoDeMoldura.aba}
            style={{ fontSize: 14, fontWeight: '600', color: cores.texto }}
          >
            {identidade.nome}
          </Text>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={tetoDeMoldura.aba}
            style={{ fontSize: 12, color: cores.textoFraco }}
          >
            {identidade.papel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
