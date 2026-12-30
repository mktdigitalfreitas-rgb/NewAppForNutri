import { Tabs, useRouter, useSegments } from 'expo-router';
import { useMemo } from 'react';
import { useSessao } from '@/estado/sessao';
import { destinosDoNutricionista } from '@/funcionalidades/navegacao/destinos-do-nutricionista';
import { t } from '@/i18n';
import { useCores } from '@/tema';
import {
  Navegacao,
  ProvedorDeRecolhimento,
  destinoAtivo,
  useTituloDaPagina,
  type DestinoDeAba,
} from '@/ui';

/**
 * As abas do nutricionista.
 *
 * Quatro, fixas: aqui não há chaves por pessoa. A ficha de cada paciente
 * NÃO mora aqui dentro: é uma pilha própria em `app/paciente/[id]`, que
 * abre POR CIMA das abas. Dentro das abas ela não navegava — a aba oculta
 * voltava para a lista no mesmo instante — e, pensando bem, por cima é o
 * certo: abrir um paciente é entrar nele, não trocar de aba.
 *
 * **A pílula também é dela (Rodada 7).** O corte de seis destinos para quatro
 * era do lado do paciente; esta barra já tinha quatro. Mesmo assim ela recebe
 * a mesma pílula flutuante, e a decisão é deliberada: uma profissional que
 * atende olhando o app e um paciente que pergunta "onde fica isso?" precisam
 * estar olhando para o mesmo app. Duas navegações diferentes no mesmo binário
 * seriam duas explicações, dois caminhos de acessibilidade e dois lugares para
 * um erro se esconder. O que muda de um lado para o outro são os destinos, não
 * a forma de navegar. **Na Rodada 8 isso vale também para o trilho lateral do
 * computador e para a engrenagem**: os dois papéis ganham os dois, pelo mesmo
 * motivo.
 *
 * **Três destinos, desde a Rodada 8.** O Perfil saiu da barra e foi para
 * dentro de Configurações, atrás da engrenagem — do lado do paciente isso foi
 * o que deixou a Conversa voltar sem a barra chegar a cinco, e aqui é só
 * coerência: a mesma coisa não pode morar em dois lugares diferentes conforme
 * o papel. Três itens numa pílula ficam mais calmos, não mais pobres.
 */
export default function LayoutDoNutricionista() {
  const cores = useCores();
  const router = useRouter();
  const { usuario } = useSessao();
  const segmentos = useSegments() as readonly string[];
  const nome = usuario?.name ?? '';

  /**
   * "Pacientes · Ana (nutri) — NutriApp". A marca `(nutri)` existe porque o
   * dono abre as duas contas no mesmo navegador: sem ela, duas abas do mesmo
   * app com nomes parecidos são indistinguíveis, e um clique errado é anotar
   * na pessoa errada.
   */
  useTituloDaPagina([
    tituloDaRotaDoNutricionista(segmentos),
    nome ? `${nome.split(' ')[0]} (${t('papeis.marcaDaAba')})` : null,
  ]);

  /*
    A lista vem de um módulo (Rodada 8): a ficha de um paciente é uma pilha
    FORA das abas e desenha o mesmo trilho, com os mesmos destinos. Duas
    cópias divergiriam no primeiro item novo, e a navegação piscaria ao abrir
    um paciente no computador.
  */
  const destinos: DestinoDeAba[] = useMemo(() => destinosDoNutricionista(), []);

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
              identidade={nome ? { nome, papel: t('papeis.nutricionista') } : null}
              acao={{
                rotulo: t('novoPaciente.titulo'),
                icone: 'person-add-outline',
                onPress: () => router.push('/(nutricionista)/novo-paciente'),
              }}
            />
          );
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="feed" />
        <Tabs.Screen name="ferramentas" />
        {/*
          Telas que existem mas não são destino: abrem por botão (cadastrar
          paciente, resumo da semana). Elas continuam declaradas — é o que as
          mantém vivas — e simplesmente não estão na lista de destinos acima,
          que é quem decide o que a pílula desenha. Nenhuma rota precisa mais
          se esconder com `tabBarButton: () => null`: a barra não desenha rota,
          desenha destino.
        */}
        <Tabs.Screen name="perfil" />
        <Tabs.Screen name="ajustes" />
        <Tabs.Screen name="novo-paciente" />
        <Tabs.Screen name="resumo-da-semana" />
      </Tabs>
    </ProvedorDeRecolhimento>
  );
}

/** O nome da tela para o título da aba. Ver `useTituloDaPagina`. */
function tituloDaRotaDoNutricionista(segmentos: readonly string[]): string | null {
  const rota = segmentos[segmentos.length - 1] ?? '';
  const nomes: Record<string, string> = {
    index: t('abas.pacientes'),
    feed: t('abas.atividade'),
    ferramentas: t('abas.ferramentas'),
    perfil: t('perfil.titulo'),
    ajustes: t('ajustes.titulo'),
    'novo-paciente': t('novoPaciente.titulo'),
  };
  return nomes[rota] ?? null;
}
