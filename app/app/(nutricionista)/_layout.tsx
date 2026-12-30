import { Tabs } from 'expo-router';
import { useMemo } from 'react';
import { t } from '@/i18n';
import { useCores } from '@/tema';
import {
  BarraDeAbasEmPilula,
  ProvedorDeRecolhimento,
  destinoAtivo,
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
 * a forma de navegar.
 */
export default function LayoutDoNutricionista() {
  const cores = useCores();

  const destinos: DestinoDeAba[] = useMemo(
    () => [
      { rota: 'index', rotulo: t('abas.pacientes'), icone: 'people-outline', iconeAtivo: 'people' },
      { rota: 'feed', rotulo: t('abas.atividade'), icone: 'pulse-outline', iconeAtivo: 'pulse' },
      {
        rota: 'ferramentas',
        rotulo: t('abas.ferramentas'),
        icone: 'construct-outline',
        iconeAtivo: 'construct',
      },
      { rota: 'perfil', rotulo: t('abas.perfil'), icone: 'person-outline', iconeAtivo: 'person' },
    ],
    [],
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
        <Tabs.Screen name="index" />
        <Tabs.Screen name="feed" />
        <Tabs.Screen name="ferramentas" />
        <Tabs.Screen name="perfil" />
        {/*
          Telas que existem mas não são destino: abrem por botão (cadastrar
          paciente, resumo da semana). Elas continuam declaradas — é o que as
          mantém vivas — e simplesmente não estão na lista de destinos acima,
          que é quem decide o que a pílula desenha. Nenhuma rota precisa mais
          se esconder com `tabBarButton: () => null`: a barra não desenha rota,
          desenha destino.
        */}
        <Tabs.Screen name="novo-paciente" />
        <Tabs.Screen name="resumo-da-semana" />
      </Tabs>
    </ProvedorDeRecolhimento>
  );
}
