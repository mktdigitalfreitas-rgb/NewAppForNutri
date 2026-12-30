import Ionicons from '@expo/vector-icons/Ionicons';
import * as Font from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Carregando } from '@/componentes/base';
import { marcar } from '@/estado/abertura';
import { decidirRota } from '@/estado/rota-inicial';
import { ProvedorDeSessao, useSessao } from '@/estado/sessao';
import { useAparenciaGuardada } from '@/funcionalidades/aparencia';
import { ProvedorDeLembretes } from '@/funcionalidades/lembretes/contexto';
import { t } from '@/i18n';
import { RedeDeProtecao } from '@/componentes/rede-de-protecao';
import { instalarCapturaDeFalhas } from '@/estado/registro-de-falha';
import { ProvedorDeAparencia, useCores, useForma, useNomeDoTema } from '@/tema';
import { FaixaDoTopo, MolduraDeAparelho } from '@/ui';

/**
 * Para onde a pessoa vai ao abrir o app.
 *
 * A decisão em si mora em `decidirRota` (`src/estado/rota-inicial.ts`), que é
 * função pura e tem teste. Aqui só se aplica o que ela decidiu: enquanto a
 * regra viveu dentro deste efeito, ninguém a testava — e foi assim que o botão
 * "Trocar senha" do Perfil ficou morto por rodadas inteiras (achado N1).
 */
function Roteador() {
  const { carregando, usuario, token } = useSessao();
  const segmentos = useSegments();
  const router = useRouter();

  useEffect(() => {
    // `useSegments` devolve uma tupla tipada pelas rotas que existem; aqui só
    // queremos comparar texto, então lemos como lista de strings.
    const decisao = decidirRota({
      carregando,
      token,
      usuario,
      segmentos: segmentos as readonly string[],
      // A galeria de componentes (`/dev/gallery`) só é alcançável em bundle de
      // desenvolvimento. Ver a exceção comentada em `rota-inicial.ts`.
      emDesenvolvimento: __DEV__,
    });
    if (decisao.tipo === 'ir') router.replace(decisao.para as never);
  }, [carregando, token, usuario, segmentos, router]);

  // Aqui a splash sai: no quadro seguinte ao primeiro commit da pilha de
  // telas. É a MOLDURA do app — cabeçalho, abas, esqueleto —, e a marca
  // `primeira-tela` diz exatamente isso, nem um milissegundo a mais. O
  // conteúdo (o nome da pessoa, os números do dia) é a marca
  // `primeiro-conteudo`, que cada tela crava quando tem o que mostrar. Chamar
  // esta de "conteúdo" foi um erro de medição que virou número errado no
  // relatório do dono.
  useEffect(() => {
    if (carregando) return;
    requestAnimationFrame(() => {
      marcar('primeira-tela');
      void esconderSplash();
    });
  }, [carregando]);

  if (carregando) return <Carregando texto={t('comum.abrindo')} />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="entrada" />
      <Stack.Screen name="(paciente)" />
      <Stack.Screen name="(nutricionista)" />
      <Stack.Screen name="paciente/[id]" />
      {/* A galeria. O próprio `app/dev/_layout.tsx` a fecha em produção. */}
      <Stack.Screen name="dev" />
      {/* Endereço que não existe. Declarada para entrar com a mesma transição
          das outras — o expo-router a acharia sozinho, mas então ela chegaria
          com a animação padrão dele, que não é a do app. */}
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

/**
 * O app dentro da janela — a única coisa que a Rodada 8 acrescentou à raiz.
 *
 * Duas peças, e as duas só existem a partir de 1024 px na web:
 *
 *  - **A faixa do topo**, com o botão de trocar o leiaute. Ela fica FORA da
 *    moldura de aparelho de propósito: no modo telefone a pré-visualização tem
 *    de ser a tela de celular inteira, e um botão dentro dela mostraria um vão
 *    que nenhum celular tem. É também por isso que o botão vive aqui, na raiz,
 *    e não em cada tela: ele tem de existir inclusive na entrada, e sobretudo
 *    continuar alcançável depois de ligado — um modo sem porta de saída seria
 *    uma armadilha.
 *  - **A moldura de aparelho**, que envolve o app inteiro (abas, pílula,
 *    telas), e não só o conteúdo de uma tela. Envolver só a tela deixaria a
 *    pílula de navegação flutuando no rodapé da JANELA, longe do aparelho
 *    desenhado.
 *
 * Fora desse caso, este componente é o `Roteador` e mais nada: nem uma `View` a
 * mais na árvore de quem está no celular.
 */
function AppNaJanela() {
  const { modoTelefone } = useForma();

  return (
    <>
      <MolduraDeAparelho ativa={modoTelefone}>
        <Roteador />
      </MolduraDeAparelho>
      <FaixaDoTopo
        textos={{
          rotuloParaTelefone: t('visao.verEmCelular'),
          rotuloParaComputador: t('visao.verEmComputador'),
          dica: t('visao.dica'),
        }}
      />
    </>
  );
}

/**
 * Tudo o que precisa estar DENTRO dos provedores de aparência.
 *
 * Separado da raiz porque `useCores()` e `useNomeDoTema()` só enxergam a
 * escolha manual se forem chamados abaixo do provedor. Era exatamente esse o
 * defeito apontado pelo fiscal no portão 2: a raiz lia `useColorScheme()`
 * direto, então "Escuro" escolhido em Perfil não chegava a tela nenhuma.
 */
function Aplicativo() {
  const cores = useCores();
  const tema = useNomeDoTema();

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <SafeAreaProvider>
        <ProvedorDeSessao>
          {/*
            Os lembretes ficam ACIMA do roteador: o reagendamento tem de
            acontecer a cada abertura do app, e não quando alguém abre a tela
            "Meus lembretes". Sem isso o horário novo do plano só valeria para
            quem fosse conferir — o defeito que a spec 01 existe para evitar.
          */}
          <ProvedorDeLembretes>
            <StatusBar style={tema === 'escuro' ? 'light' : 'dark'} />
            <AppNaJanela />
          </ProvedorDeLembretes>
        </ProvedorDeSessao>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * A splash fica no ar até a primeira tela existir.
 *
 * Sem isto, a sequência real que o dono via era: splash nativa → **tela
 * vazia** → "Abrindo…" → conteúdo. O vazio do meio é a janela entre a splash
 * sumir sozinha (o padrão) e o React ter o que desenhar — e é justamente ela
 * que parece travamento. Segurando a splash, a pessoa sai da marca do app
 * direto para o conteúdo.
 *
 * Fica no escopo do módulo, sem `await`, como a documentação do
 * `expo-splash-screen` pede: dentro de um componente ou efeito a chamada
 * chegaria tarde, com a splash já escondida.
 */
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Depois disto a splash sai de qualquer jeito. Ver o teto, logo abaixo. */
const ESPERA_MAXIMA_DA_SPLASH = 2500;

let splashEscondida = false;
async function esconderSplash(): Promise<void> {
  if (splashEscondida) return;
  splashEscondida = true;
  try {
    await SplashScreen.hideAsync();
  } catch {
    // Já escondida, ou plataforma sem splash (web em desenvolvimento).
  }
}

/**
 * O TETO DA SPLASH, onde ninguém consegue desmontá-lo.
 *
 * Este relógio morava dentro de um efeito do `Roteador`, e por isso não valia
 * nos dois casos em que ele mais importa: se algo falhar acima do roteador
 * (tema, provedores), ele nunca chega a existir; e se a tela "Da última vez, o
 * app fechou sozinho" aparecer, ela desmonta o roteador — e a limpeza do
 * efeito CANCELAVA o relógio, deixando a splash nativa por cima de uma tela
 * que a pessoa não podia tocar. Aqui ele é armado no instante em que o módulo
 * é avaliado, junto do `preventAutoHideAsync`, e não há desmontagem que o
 * alcance: ou a primeira tela esconde a splash antes, ou ele esconde.
 */
setTimeout(() => void esconderSplash(), ESPERA_MAXIMA_DA_SPLASH);

// Antes de qualquer tela existir: erro em função assíncrona ou em resposta a
// um toque não passa por barreira de React, e na versão de release derruba o
// app sem deixar rastro. Aqui ele fica gravado para a abertura seguinte.
instalarCapturaDeFalhas();

export default function Raiz() {
  const {
    carregada,
    aparencia,
    guardarTema,
    guardarMovimento,
    guardarTransparencia,
    guardarVisao,
    guardarAcessibilidade,
  } = useAparenciaGuardada();

  /**
   * Os ícones são uma fonte — 389.724 B de `Ionicons.ttf`.
   *
   * Isto ESPERAVA pela fonte antes de desenhar o primeiro pixel, para que
   * nenhum ícone piscasse como quadradinho. O preço era alto demais: a fonte
   * inteira, lida e decodificada, na frente de toda a interface.
   *
   * **A escolha, e o que se perde.** Carregar sem bloquear. O texto, os
   * números e os botões aparecem imediatamente; os ícones podem aparecer um
   * instante depois — no nativo, o que se vê nesse intervalo é o espaço do
   * ícone vazio (o `@expo/vector-icons` não desenha nada enquanto a família
   * não existe), e não um quadradinho. No Android e no iOS a mesma fonte
   * também vai EMBUTIDA no binário pelo plugin `expo-font` (`app.json`), e aí
   * o intervalo é zero: `loadAsync` encontra a família já registrada. O
   * carregamento continua aqui porque é ele que cobre a web e qualquer caso em
   * que o embutido não pegue.
   */
  useEffect(() => {
    Font.loadAsync(Ionicons.font)
      .catch(() => undefined)
      .finally(() => marcar('fontes'));
  }, []);

  // Esperar a leitura do disco não é zelo: o provedor lê a preferência uma
  // única vez, na montagem. Montar antes fixaria "sistema" até o app ser
  // fechado e aberto de novo.
  useEffect(() => {
    if (carregada) marcar('aparencia');
  }, [carregada]);

  if (!carregada) return null;

  // A rede fica POR FORA dos provedores de propósito: se o erro nascer no
  // tema, uma tela de erro montada por dentro dele cairia junto.
  return (
    <RedeDeProtecao>
      <ProvedorDeAparencia
        tema={aparencia.tema}
        movimento={aparencia.movimento}
        transparencia={aparencia.transparencia}
        visao={aparencia.visao}
        acessibilidade={aparencia.acessibilidade}
        aoMudarTema={guardarTema}
        aoMudarMovimento={guardarMovimento}
        aoMudarTransparencia={guardarTransparencia}
        aoMudarVisao={guardarVisao}
        aoMudarAcessibilidade={guardarAcessibilidade}
      >
        <Aplicativo />
      </ProvedorDeAparencia>
    </RedeDeProtecao>
  );
}
