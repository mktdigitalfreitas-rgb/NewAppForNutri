import { Ionicons } from '@expo/vector-icons';
import * as Font from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Carregando } from '@/componentes/base';
import { ProvedorDeSessao, useSessao } from '@/estado/sessao';
import { useCores } from '@/tema';

/**
 * Para onde a pessoa vai ao abrir o app.
 *
 * Três destinos, decididos aqui e em nenhum outro lugar:
 *
 *   sem sessão                      -> entrar
 *   precisa trocar a senha          -> trocar senha (e não sai de lá)
 *   nutricionista / paciente        -> a sua própria área
 *
 * A troca de senha obrigatória é uma porta, não um aviso: quem entrou com a
 * senha temporária que o profissional ditou não navega para mais nada antes
 * de definir a sua. Fosse um aviso que se pode fechar, a senha ditada ficaria
 * valendo — e ela passou por voz, papel ou mensagem.
 */
function Roteador() {
  const { carregando, usuario, token } = useSessao();
  const segmentos = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (carregando) return;

    // `useSegments` devolve uma tupla tipada pelas rotas que existem; aqui
    // só queremos comparar texto, então lemos como lista de strings.
    const partes = segmentos as readonly string[];
    const grupo = partes[0];
    const naEntrada = grupo === 'entrada' || grupo === undefined;

    if (!token || !usuario) {
      if (!naEntrada) router.replace('/entrada/entrar');
      return;
    }

    if (usuario.mustChangePassword) {
      if (partes[1] !== 'trocar-senha') router.replace('/entrada/trocar-senha');
      return;
    }

    const destino = usuario.role === 'nutritionist' ? '/(nutricionista)' : '/(paciente)';
    const grupoCerto =
      usuario.role === 'nutritionist' ? '(nutricionista)' : '(paciente)';
    if (grupo !== grupoCerto) router.replace(destino);
  }, [carregando, token, usuario, segmentos, router]);

  if (carregando) return <Carregando texto="Abrindo…" />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="entrada" />
      <Stack.Screen name="(paciente)" />
      <Stack.Screen name="(nutricionista)" />
    </Stack>
  );
}

export default function Raiz() {
  const esquema = useColorScheme();
  const cores = useCores();
  const [fontesProntas, setFontesProntas] = useState(false);

  // Os ícones são uma fonte. Sem esperar por ela, a primeira tela pisca com
  // quadradinhos no lugar de cada ícone.
  useEffect(() => {
    Font.loadAsync(Ionicons.font)
      .catch(() => undefined)
      .finally(() => setFontesProntas(true));
  }, []);

  if (!fontesProntas) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <SafeAreaProvider>
        <ProvedorDeSessao>
          <StatusBar style={esquema === 'dark' ? 'light' : 'dark'} />
          <Roteador />
        </ProvedorDeSessao>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
