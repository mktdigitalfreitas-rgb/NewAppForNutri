import Ionicons from '@expo/vector-icons/Ionicons';
import * as Font from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Carregando } from '@/componentes/base';
import { decidirRota } from '@/estado/rota-inicial';
import { ProvedorDeSessao, useSessao } from '@/estado/sessao';
import { useAparenciaGuardada } from '@/funcionalidades/aparencia';
import { ProvedorDeLembretes } from '@/funcionalidades/lembretes/contexto';
import { t } from '@/i18n';
import { RedeDeProtecao } from '@/componentes/rede-de-protecao';
import { instalarCapturaDeFalhas } from '@/estado/registro-de-falha';
import { ProvedorDeAparencia, useCores, useNomeDoTema } from '@/tema';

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
    });
    if (decisao.tipo === 'ir') router.replace(decisao.para as never);
  }, [carregando, token, usuario, segmentos, router]);

  if (carregando) return <Carregando texto={t('comum.abrindo')} />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="entrada" />
      <Stack.Screen name="(paciente)" />
      <Stack.Screen name="(nutricionista)" />
      <Stack.Screen name="paciente/[id]" />
    </Stack>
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
            <Roteador />
          </ProvedorDeLembretes>
        </ProvedorDeSessao>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Antes de qualquer tela existir: erro em função assíncrona ou em resposta a
// um toque não passa por barreira de React, e na versão de release derruba o
// app sem deixar rastro. Aqui ele fica gravado para a abertura seguinte.
instalarCapturaDeFalhas();

export default function Raiz() {
  const [fontesProntas, setFontesProntas] = useState(false);
  const { carregada, aparencia, guardarTema, guardarMovimento, guardarTransparencia } =
    useAparenciaGuardada();

  // Os ícones são uma fonte. Sem esperar por ela, a primeira tela pisca com
  // quadradinhos no lugar de cada ícone.
  useEffect(() => {
    Font.loadAsync(Ionicons.font)
      .catch(() => undefined)
      .finally(() => setFontesProntas(true));
  }, []);

  // Esperar a leitura do disco não é zelo: o provedor lê a preferência uma
  // única vez, na montagem. Montar antes fixaria "sistema" até o app ser
  // fechado e aberto de novo.
  if (!fontesProntas || !carregada) return null;

  // A rede fica POR FORA dos provedores de propósito: se o erro nascer no
  // tema, uma tela de erro montada por dentro dele cairia junto.
  return (
    <RedeDeProtecao>
      <ProvedorDeAparencia
        tema={aparencia.tema}
        movimento={aparencia.movimento}
        transparencia={aparencia.transparencia}
        aoMudarTema={guardarTema}
        aoMudarMovimento={guardarMovimento}
        aoMudarTransparencia={guardarTransparencia}
      >
        <Aplicativo />
      </ProvedorDeAparencia>
    </RedeDeProtecao>
  );
}
