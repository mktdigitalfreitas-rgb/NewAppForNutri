import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/i18n';
import { corDeIcone, useCores } from '@/tema';
import { FundoDeAbasDeVidro, abaOculta, estiloDaBarraDeAbas, rotuloDeAba } from '@/ui';

/**
 * As abas do nutricionista.
 *
 * Quatro, fixas: aqui não há chaves por pessoa. A ficha de cada paciente
 * NÃO mora aqui dentro: é uma pilha própria em `app/paciente/[id]`, que
 * abre POR CIMA das abas. Dentro das abas ela não navegava — a aba oculta
 * voltava para a lista no mesmo instante — e, pensando bem, por cima é o
 * certo: abrir um paciente é entrar nele, não trocar de aba.
 */
export default function LayoutDoNutricionista() {
  const cores = useCores();
  const areaSegura = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.principal,
        // `textoFraco` pelo mesmo motivo medido das abas do paciente.
        tabBarInactiveTintColor: cores.textoFraco,
        // Mesma barra de vidro flutuante das abas do paciente — ver lá.
        tabBarStyle: estiloDaBarraDeAbas(cores, areaSegura.bottom),
        tabBarBackground: () => <FundoDeAbasDeVidro />,
        sceneStyle: { backgroundColor: cores.fundo },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('abas.pacientes'),
          tabBarLabel: rotuloDeAba(t('abas.pacientes')),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people" size={size} color={corDeIcone(color, cores.textoFraco)} />
          ),
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: t('abas.atividade'),
          tabBarLabel: rotuloDeAba(t('abas.atividade')),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pulse" size={size} color={corDeIcone(color, cores.textoFraco)} />
          ),
        }}
      />
      <Tabs.Screen
        name="ferramentas"
        options={{
          title: t('abas.ferramentas'),
          tabBarLabel: rotuloDeAba(t('abas.ferramentas')),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="construct" size={size} color={corDeIcone(color, cores.textoFraco)} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: t('abas.perfil'),
          tabBarLabel: rotuloDeAba(t('abas.perfil')),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={corDeIcone(color, cores.textoFraco)} />
          ),
        }}
      />
      {/*
        Telas que existem mas não têm aba própria: abertas por botão.

        NÃO use `href: null` aqui. No expo-router 58 ele virou `hidden: true`,
        e o tipo do navegador diz o que isso faz: "Hides the tab item. If the
        screen is focused, the navigator redirects to its initial visible
        screen." Ou seja, o `router.push` até acontece e a tela é descartada
        no mesmo instante — o botão parece morto, sem erro nenhum no console.
        Foi assim que "Cadastrar paciente" e mais cinco telas ficaram
        inalcançáveis.

        `abaOculta` não desenha o botão, mantém a rota viva E tira o item do
        leiaute da barra (`display: 'none'`) — ver `src/ui/rotulo-de-aba.tsx`.
      */}
      <Tabs.Screen name="novo-paciente" options={abaOculta} />
      {/* Resumo semanal da carteira (spec 08): abre por botão em Ferramentas. */}
      <Tabs.Screen name="resumo-da-semana" options={abaOculta} />
    </Tabs>
  );
}
