import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { Chaves } from '@/api/tipos';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { corDeIcone, useCores } from '@/tema';
import { FundoDeAbasDeVidro, abaOculta, estiloDaBarraDeAbas, rotuloDeAba } from '@/ui';

/**
 * As abas do paciente.
 *
 * Quais abas existem depende das CHAVES daquele paciente, lidas da API. Com o
 * diário desligado não há aba de diário; sem mensagens, não há conversa.
 * Esconder a aba em vez de mostrá-la e recusar ao toque é o que faz a decisão
 * do profissional parecer uma configuração do app, e não uma porta fechada na
 * cara de quem tocou.
 */
export default function LayoutDoPaciente() {
  const cores = useCores();
  const router = useRouter();
  const areaSegura = useSafeAreaInsets();
  const { token, chaves: chavesDaSessao, proximoPasso } = useSessao();
  /**
   * As chaves já vieram na entrada (`/auth/login`) ou na abertura
   * (`/auth/me`), guardadas em `ProvedorDeSessao`. Este `GET /me` existe só
   * como rede de segurança para o caso de a resposta não as ter trazido —
   * sessão antiga, API mais velha. Era ele o terceiro degrau em série da
   * abertura (item 4 do desempenho), e hoje, no caminho normal, não sai.
   */
  const [chavesBuscadas, setChavesBuscadas] = useState<Chaves | null>(null);
  const chaves = chavesDaSessao ?? chavesBuscadas;
  // Uma vez e só uma: sem isto o layout mandaria a pessoa de volta para a
  // triagem no instante em que ela saísse dela.
  const jaDecidiu = useRef(false);

  useEffect(() => {
    if (!token || chavesDaSessao) return;
    let vivo = true;
    chamarApi<{ patient: { settings: Chaves }; nextStep?: 'intake' | 'home' }>('/me', { token })
      .then((r) => {
        if (!vivo) return;
        setChavesBuscadas(r.patient.settings);
        if (!jaDecidiu.current && r.nextStep === 'intake') {
          jaDecidiu.current = true;
          router.replace('/(paciente)/triagem');
        }
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [token, router, chavesDaSessao]);

  /**
   * O servidor é quem decide se há uma pergunta a fazer no primeiro acesso
   * (decisão §23). Com o arquivo de perguntas vazio ele responde sempre
   * `'home'`, e esta linha nunca leva ninguém a lugar nenhum — é assim que a
   * função some de ponta a ponta, sem tela em branco.
   */
  useEffect(() => {
    if (jaDecidiu.current || proximoPasso !== 'intake') return;
    jaDecidiu.current = true;
    router.replace('/(paciente)/triagem');
  }, [proximoPasso, router]);

  // Enquanto as chaves não chegam, mostramos só o que vale para todo mundo.
  // É melhor uma aba aparecer do que uma aba desaparecer na frente da pessoa.
  const diario = chaves?.diaryEnabled ?? false;
  const mensagens = chaves?.messagesEnabled ?? false;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.principal,
        /*
          `textoFraco`, e não `textoApagado`, desde que a barra virou vidro: o
          rótulo inativo passou a ser lido sobre o CONTEÚDO que passa por
          baixo. Medido sobre o pior caso (uma foto preta deslizando sob a
          barra, com a superfície a 94%): `textoFraco` dá 5.53:1 e passa;
          `textoApagado` daria 4.37:1 e reprovaria no AA. Tabela em DESIGN.md.
        */
        tabBarInactiveTintColor: cores.textoFraco,
        /*
          A BARRA DE ABAS VIROU VIDRO (Rodada 5, design).

          Ela agora flutua (`position: absolute`) e o conteúdo da tela desliza
          por baixo, em vez de parar numa faixa opaca. É de onde vem quase toda
          a sensação de "app novo" desta rodada — e é o que substitui o botão
          "+" central com menu em leque, descartado com o aval do dono.

          A altura continua nossa, e não a do pacote (49 px): 58 = 28 do ícone
          + 13 do rótulo + os 10 de respiro do item, com folga para a fonte
          ampliada. O `inset` entra na conta porque, quando a altura é
          informada, o pacote NÃO soma a área segura — ele a desconta por
          dentro.

          `Tela` e `Screen` já reservam `64 + área segura` embaixo, o que cobre
          os `58 + área segura` da barra com 6 px de folga: nada de conteúdo
          fica preso atrás dela.
        */
        tabBarStyle: estiloDaBarraDeAbas(cores, areaSegura.bottom),
        tabBarBackground: () => <FundoDeAbasDeVidro />,
        sceneStyle: { backgroundColor: cores.fundo },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('abas.hoje'),
          tabBarLabel: rotuloDeAba(t('abas.hoje')),
          tabBarIcon: ({ color, size }) => <Ionicons name="today" size={size} color={corDeIcone(color, cores.textoFraco)} />,
        }}
      />
      <Tabs.Screen
        name="plano"
        options={{
          title: t('abas.meuPlano'),
          tabBarLabel: rotuloDeAba(t('abas.meuPlano')),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant" size={size} color={corDeIcone(color, cores.textoFraco)} />
          ),
        }}
      />
      <Tabs.Screen
        name="diario"
        options={{
          title: t('abas.diario'),
          tabBarLabel: rotuloDeAba(t('abas.diario')),
          href: diario ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="book" size={size} color={corDeIcone(color, cores.textoFraco)} />,
        }}
      />
      <Tabs.Screen
        name="progresso"
        options={{
          title: t('abas.progresso'),
          tabBarLabel: rotuloDeAba(t('abas.progresso')),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trending-up" size={size} color={corDeIcone(color, cores.textoFraco)} />
          ),
        }}
      />
      <Tabs.Screen
        name="conversa"
        options={{
          title: t('abas.conversa'),
          tabBarLabel: rotuloDeAba(t('abas.conversa')),
          href: mensagens ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubbles" size={size} color={corDeIcone(color, cores.textoFraco)} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: t('abas.perfil'),
          tabBarLabel: rotuloDeAba(t('abas.perfil')),
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={corDeIcone(color, cores.textoFraco)} />,
        }}
      />
      {/* Telas de dentro, alcançadas pelos botões e não pela barra de abas. */}
      {/*
        Telas que existem mas não têm aba própria: abertas por botão.

        NÃO use `href: null` aqui. No expo-router 58 ele virou `hidden: true`,
        e o tipo do navegador diz o que isso faz: "Hides the tab item. If the
        screen is focused, the navigator redirects to its initial visible
        screen." Ou seja, o `router.push` até acontece e a tela é descartada
        no mesmo instante — o botão parece morto, sem erro nenhum no console.
        Foi assim que "Cadastrar paciente" e mais cinco telas ficaram
        inalcançáveis.

        `abaOculta` (em `src/ui/rotulo-de-aba.tsx`) faz as duas coisas que
        isto exige: não desenha o botão E tira o item do leiaute. Sem a
        segunda, estas cinco telas continuavam ocupando um sexto da largura
        da barra cada uma, e era isso que cortava os rótulos das abas de
        verdade em "Me…", "Diá…", "Pro…".
      */}
      <Tabs.Screen name="registrar" options={abaOculta} />
      <Tabs.Screen name="analisar-foto" options={abaOculta} />
      <Tabs.Screen name="medidas" options={abaOculta} />
      <Tabs.Screen name="lembretes" options={abaOculta} />
      <Tabs.Screen name="triagem" options={abaOculta} />
    </Tabs>
  );
}
