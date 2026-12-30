import { Tabs, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { chamarApi } from '@/api/cliente';
import type { Chaves } from '@/api/tipos';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { useCores } from '@/tema';
import {
  BarraDeAbasEmPilula,
  ProvedorDeRecolhimento,
  destinoAtivo,
  type DestinoDeAba,
} from '@/ui';

/**
 * As abas do paciente — QUATRO, desde o corte da Rodada 7.
 *
 * Eram seis (Hoje, Plano, Diário, Progresso, Conversa, Perfil) numa faixa de
 * vidro, e o dono disse o que estava na cara: "está muito poluída". O corte
 * veio antes do desenho:
 *
 *  - **Diário entrou dentro de Progresso.** São a mesma casa — "o que eu
 *    comi" e "no que deu". A rota continua existindo, com o mesmo endereço;
 *    quem troca entre as duas é o segmento no topo das duas telas, e a barra
 *    acende "Progresso" nas duas (`tambem`).
 *  - **Conversa saiu da barra** e virou botão no cabeçalho de toda tela de
 *    destino, com ponto quando há mensagem nova
 *    (`src/funcionalidades/conversa/botao-de-conversa.tsx`).
 *
 * Quais destinos existem continua dependendo das CHAVES daquele paciente: com
 * o diário desligado não há para onde o segmento levar, e sem mensagens não há
 * botão de conversa. Esconder em vez de recusar ao toque é o que faz a decisão
 * do profissional parecer configuração do app, e não porta fechada na cara.
 *
 * Quem desenha a barra é `BarraDeAbasEmPilula`, em `src/ui`: aqui ficam só os
 * destinos e a tradução de "tocou neste item" para "navegue para esta rota".
 */
export default function LayoutDoPaciente() {
  const cores = useCores();
  const router = useRouter();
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

  // Enquanto as chaves não chegam, vale só o que vale para todo mundo. A
  // chave de mensagens não é lida aqui porque a Conversa saiu da barra: quem
  // a lê é o botão do cabeçalho, que some quando ela está desligada.
  const diario = chaves?.diaryEnabled ?? false;

  /**
   * Os quatro destinos, na ordem em que aparecem.
   *
   * `tambem: ['diario']` é o que mantém a barra honesta: dentro do Diário, o
   * item aceso é o de Progresso, porque é de dentro dele que se chega lá. Com
   * o diário desligado, o Diário não é destino de ninguém.
   */
  const destinos: DestinoDeAba[] = useMemo(
    () => [
      { rota: 'index', rotulo: t('abas.hoje'), icone: 'today-outline', iconeAtivo: 'today' },
      {
        rota: 'plano',
        rotulo: t('abas.meuPlano'),
        icone: 'restaurant-outline',
        iconeAtivo: 'restaurant',
      },
      {
        rota: 'progresso',
        rotulo: t('abas.progresso'),
        icone: 'trending-up-outline',
        iconeAtivo: 'trending-up',
        tambem: diario ? ['diario'] : undefined,
      },
      { rota: 'perfil', rotulo: t('abas.perfil'), icone: 'person-outline', iconeAtivo: 'person' },
    ],
    [diario],
  );

  return (
    <ProvedorDeRecolhimento>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: cores.fundo },
        }}
        tabBar={({ state, navigateToTab }) => {
          const rotaEmFoco = state.routes[state.index]?.name ?? '';
          return (
            <BarraDeAbasEmPilula
              destinos={destinos}
              rotaAtiva={destinoAtivo(destinos, rotaEmFoco)?.rota ?? null}
              onEscolher={(rota) => {
                const alvo = state.routes.find((r) => r.name === rota);
                if (alvo) navigateToTab(alvo.key);
              }}
            />
          );
        }}
      >
        {/*
          Toda rota do grupo continua declarada: é o que as mantém vivas e
          endereçáveis. O que decide o que aparece NA BARRA é a lista de
          destinos acima — nenhuma rota precisa mais se esconder com
          `tabBarButton: () => null`, porque a barra não desenha rota, desenha
          destino.

          As telas sem destino (Diário, Conversa, Registrar, Analisar foto,
          Medidas, Lembretes, Triagem) abrem por botão ou pelo segmento, e com
          elas em foco nenhum item da pílula acende — dizer "você está em
          Perfil" quando a pessoa está registrando o almoço seria pior do que
          não dizer nada. O que mantém fechada a porta de uma função desligada
          é `useExigeChave`, dentro das duas telas que dependem de chave.
        */}
        <Tabs.Screen name="index" />
        <Tabs.Screen name="plano" />
        <Tabs.Screen name="progresso" />
        <Tabs.Screen name="perfil" />
        <Tabs.Screen name="diario" />
        <Tabs.Screen name="conversa" />
        <Tabs.Screen name="registrar" />
        <Tabs.Screen name="analisar-foto" />
        <Tabs.Screen name="medidas" />
        <Tabs.Screen name="lembretes" />
        <Tabs.Screen name="triagem" />
      </Tabs>
    </ProvedorDeRecolhimento>
  );
}
