import { Tabs, useRouter, useSegments } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { chamarApi } from '@/api/cliente';
import type { Chaves } from '@/api/tipos';
import { useSessao } from '@/estado/sessao';
import { useMensagensNaoLidas } from '@/funcionalidades/conversa/nao-lidas';
import { t, tn } from '@/i18n';
import { useCores } from '@/tema';
import {
  Navegacao,
  ProvedorDeRecolhimento,
  destinoAtivo,
  useTituloDaPagina,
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
 * **Rodada 8 — a Conversa voltou, e o Perfil saiu.** O dono pediu o chat "na
 * barra de tarefas junto as outras opções" e uma engrenagem no canto superior
 * direito. Com a Conversa de volta seriam CINCO destinos, e cinco é o que ele
 * próprio tinha chamado de "muito poluída". A saída não foi recusar o pedido
 * nem engolir o quinto item: foi notar que, com configurações e acessibilidade
 * atrás da engrenagem, o que sobra no Perfil é "a sua conta" — nome, senha,
 * privacidade, sair. Isso é coisa que se abre três vezes por ano, e não merece
 * um quarto da barra. Então Perfil saiu da barra e virou o primeiro item de
 * Configurações, a um toque da engrenagem. A barra fica em QUATRO e o chat
 * está nela, que era o pedido. O argumento inteiro está em `docs/DESIGN.md`.
 *
 * Quem desenha a navegação é `Navegacao`, em `src/ui` — pílula flutuante no
 * celular, trilho lateral a partir de 1024 px. Aqui ficam só os destinos e a
 * tradução de "tocou neste item" para "navegue para esta rota".
 */
export default function LayoutDoPaciente() {
  const cores = useCores();
  const router = useRouter();
  const { token, usuario, chaves: chavesDaSessao, proximoPasso } = useSessao();
  const segmentos = useSegments() as readonly string[];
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

  // Enquanto as chaves não chegam, vale só o que vale para todo mundo.
  const diario = chaves?.diaryEnabled ?? false;
  /**
   * A Conversa é destino de novo (Rodada 8), mas só quando o profissional
   * deixou as mensagens ligadas. Enquanto as chaves não chegam ela NÃO aparece:
   * um destino que some depois de aparecer é pior do que um que chega um
   * instante atrasado.
   */
  const mensagens = chaves?.messagesEnabled ?? false;

  /**
   * Os quatro destinos, na ordem em que aparecem.
   *
   * `tambem: ['diario']` é o que mantém a barra honesta: dentro do Diário, o
   * item aceso é o de Progresso, porque é de dentro dele que se chega lá. Com
   * o diário desligado, o Diário não é destino de ninguém.
   */
  const nome = usuario?.name ?? '';

  /**
   * Camada 2 do quadro `papeis`: "Hoje · Marcos — NutriApp" na aba do
   * navegador. O primeiro nome basta, e é o que cabe.
   *
   * A rota em foco sai de `useSegments()` e não do `state` da barra: o `state`
   * só existe dentro do `tabBar`, e hook nenhum pode ser chamado lá dentro.
   */
  useTituloDaPagina([tituloDaRotaDoPaciente(segmentos), nome.split(' ')[0]]);

  /**
   * O ponto de mensagem nova, que era do botão do cabeçalho e agora é do
   * destino Conversa.
   *
   * O pedido vem do LEIAUTE, e leiaute é a primeira coisa que monta — por isso
   * o hook espera a marca `primeiro-conteudo` antes de tocar na rede, e não
   * busca nada quando a chave de mensagens está desligada (aí nem destino há).
   * A conta e os três guardas estão em `funcionalidades/conversa/nao-lidas.ts`.
   */
  const rotaEmFoco = segmentos[segmentos.length - 1] ?? null;
  const naoLidas = useMensagensNaoLidas({ ativo: mensagens, rotaEmFoco });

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
      ...(mensagens
        ? ([
            {
              rota: 'conversa',
              rotulo: t('abas.conversa'),
              icone: 'chatbubbles-outline',
              iconeAtivo: 'chatbubbles',
              // O ponto vermelho sobre o ícone, e o que o leitor de tela diz
              // no lugar dele.
              aviso: naoLidas > 0,
              rotuloDoAviso: naoLidas > 0 ? tn('conversa.destinoComNovas', naoLidas) : undefined,
            },
          ] as const)
        : []),
    ],
    [diario, mensagens, naoLidas],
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
            <Navegacao
              destinos={destinos}
              rotaAtiva={destinoAtivo(destinos, rotaEmFoco)?.rota ?? null}
              onEscolher={(rota) => {
                const alvo = state.routes.find((r) => r.name === rota);
                if (alvo) navigateToTab(alvo.key);
              }}
              // Camada 1 do quadro `papeis`: quem eu sou, num lugar fixo. Só o
              // trilho a desenha — no celular não há onde pô-la.
              identidade={nome ? { nome, papel: t('papeis.paciente') } : null}
              acao={{
                rotulo: t('registrar.titulo'),
                icone: 'add',
                onPress: () => router.push('/(paciente)/registrar'),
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
        {/* Fora da barra desde a Rodada 8: abre pela engrenagem. */}
        <Tabs.Screen name="perfil" />
        <Tabs.Screen name="ajustes" />
        <Tabs.Screen name="diario" />
        <Tabs.Screen name="conversa" />
        <Tabs.Screen name="registrar" />
        <Tabs.Screen name="analisar-foto" />
        <Tabs.Screen name="medidas" />
        <Tabs.Screen name="lembretes" />
        <Tabs.Screen name="triagem" />
        {/* Rodada 11: as telas que ligaram as rotas que ninguém chamava. */}
        <Tabs.Screen name="compras" />
        <Tabs.Screen name="removidos" />
        <Tabs.Screen name="registrar-texto" />
      </Tabs>
    </ProvedorDeRecolhimento>
  );
}

/**
 * O nome da tela, para o título da aba. Só as telas que valem a pena nomear;
 * o resto cai no nome do app sozinho, que é melhor do que um rótulo inventado.
 */
function tituloDaRotaDoPaciente(segmentos: readonly string[]): string | null {
  const rota = segmentos[segmentos.length - 1] ?? '';
  const nomes: Record<string, string> = {
    index: t('abas.hoje'),
    plano: t('plano.titulo'),
    progresso: t('abas.progresso'),
    diario: t('abas.diario'),
    conversa: t('conversa.titulo'),
    perfil: t('perfil.titulo'),
    ajustes: t('ajustes.titulo'),
    registrar: t('registrar.titulo'),
    medidas: t('medidas.titulo'),
    lembretes: t('lembretes.titulo'),
    compras: t('compras.titulo'),
    removidos: t('removidos.titulo'),
    'registrar-texto': t('textoLivre.titulo'),
  };
  return nomes[rota] ?? null;
}
