import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { chamarApi } from '@/api/cliente';
import type { Chaves } from '@/api/tipos';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { corDeIcone, useCores } from '@/tema';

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
  const { token } = useSessao();
  const [chaves, setChaves] = useState<Chaves | null>(null);
  // Uma vez e só uma: sem isto o layout mandaria a pessoa de volta para a
  // triagem no instante em que ela saísse dela.
  const jaDecidiu = useRef(false);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    chamarApi<{ patient: { settings: Chaves }; nextStep?: 'intake' | 'home' }>('/me', { token })
      .then((r) => {
        if (!vivo) return;
        setChaves(r.patient.settings);
        /**
         * O servidor é quem decide se há uma pergunta a fazer no primeiro
         * acesso (decisão §23). Com o arquivo de perguntas vazio ele responde
         * sempre `'home'`, e esta linha nunca leva ninguém a lugar nenhum —
         * é assim que a função some de ponta a ponta, sem tela em branco.
         */
        if (!jaDecidiu.current && r.nextStep === 'intake') {
          jaDecidiu.current = true;
          router.replace('/(paciente)/triagem');
        }
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [token, router]);

  // Enquanto as chaves não chegam, mostramos só o que vale para todo mundo.
  // É melhor uma aba aparecer do que uma aba desaparecer na frente da pessoa.
  const diario = chaves?.diaryEnabled ?? false;
  const mensagens = chaves?.messagesEnabled ?? false;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.principal,
        tabBarInactiveTintColor: cores.textoApagado,
        tabBarStyle: { backgroundColor: cores.cartao, borderTopColor: cores.borda },
        sceneStyle: { backgroundColor: cores.fundo },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('abas.hoje'),
          tabBarIcon: ({ color, size }) => <Ionicons name="today" size={size} color={corDeIcone(color, cores.textoApagado)} />,
        }}
      />
      <Tabs.Screen
        name="plano"
        options={{
          title: t('abas.meuPlano'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant" size={size} color={corDeIcone(color, cores.textoApagado)} />
          ),
        }}
      />
      <Tabs.Screen
        name="diario"
        options={{
          title: t('abas.diario'),
          href: diario ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="book" size={size} color={corDeIcone(color, cores.textoApagado)} />,
        }}
      />
      <Tabs.Screen
        name="progresso"
        options={{
          title: t('abas.progresso'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trending-up" size={size} color={corDeIcone(color, cores.textoApagado)} />
          ),
        }}
      />
      <Tabs.Screen
        name="conversa"
        options={{
          title: t('abas.conversa'),
          href: mensagens ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubbles" size={size} color={corDeIcone(color, cores.textoApagado)} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: t('abas.perfil'),
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={corDeIcone(color, cores.textoApagado)} />,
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

        `tabBarButton: () => null` não desenha o botão e mantém a rota viva.
      */}
      <Tabs.Screen name="registrar" options={{ tabBarButton: () => null }} />
      <Tabs.Screen name="analisar-foto" options={{ tabBarButton: () => null }} />
      <Tabs.Screen name="medidas" options={{ tabBarButton: () => null }} />
      <Tabs.Screen name="lembretes" options={{ tabBarButton: () => null }} />
      <Tabs.Screen name="triagem" options={{ tabBarButton: () => null }} />
    </Tabs>
  );
}
