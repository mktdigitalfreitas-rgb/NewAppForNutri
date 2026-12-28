import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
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
  const { token } = useSessao();
  const [chaves, setChaves] = useState<Chaves | null>(null);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    chamarApi<{ patient: { settings: Chaves } }>('/me', { token })
      .then((r) => {
        if (vivo) setChaves(r.patient.settings);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [token]);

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
      <Tabs.Screen name="registrar" options={{ href: null }} />
      <Tabs.Screen name="analisar-foto" options={{ href: null }} />
      <Tabs.Screen name="medidas" options={{ href: null }} />
      <Tabs.Screen name="lembretes" options={{ href: null }} />
    </Tabs>
  );
}
