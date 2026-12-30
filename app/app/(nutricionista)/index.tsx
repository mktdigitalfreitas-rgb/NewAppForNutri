import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Botao, Linha, Tela, Txt } from '@/componentes/base';
import { ConviteAEscolherPaciente, PainelDePacientes } from '@/funcionalidades/pacientes/painel';
import { ListaDePacientes, useEstadoDaLista } from '@/funcionalidades/pacientes/lista-de-pacientes';
import { useSessao } from '@/estado/sessao';
import { primeiroNome } from '@/formato';
import { t } from '@/i18n';
import { BotaoDeAjustes } from '@/ui';
import { useCores, useForma } from '@/tema';

/**
 * A lista de pacientes, que é a tela inicial do profissional.
 *
 * Ela abre no que precisa de atenção, não em ordem alfabética: quem sumiu,
 * quem está esperando resposta e quem pediu para entrar sobem para cima. É
 * por isso que ele abre o app no meio do dia. O conteúdo em si mora em
 * `funcionalidades/pacientes/lista-de-pacientes.tsx`, porque a MESMA lista é
 * também a coluna esquerda do painel do computador.
 *
 * **No computador esta tela já É o painel** (Rodada 8, quadro `nutri`), com a
 * coluna da lista no lugar exato em que ela ficará depois e o lado direito
 * convidando a escolher alguém. É deliberado: se aqui a lista fosse larga e
 * encolhesse para 360 px ao primeiro clique, ela pularia de lugar — e é
 * justamente a lista PARADA que faz o painel valer a pena.
 *
 * Duas funções, e não um `if` dentro de uma: cada forma tem os seus próprios
 * ganchos, e é assim que o celular não paga nada pelo que só o monitor tem.
 */
export default function Pacientes() {
  const { computador } = useForma();
  return computador ? <PacientesNoComputador /> : <PacientesNoCelular />;
}

/** O cabeçalho é o mesmo nas duas formas: saudação, título e engrenagem. */
function Cabecalho() {
  const router = useRouter();
  const { usuario } = useSessao();
  return (
    <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
      <View style={{ gap: 2, flexShrink: 1 }}>
        <Txt tipo="legenda" cor="apagado">
          {usuario ? t('comum.olaNome', { nome: primeiroNome(usuario.name) }) : t('comum.ola')}
        </Txt>
        <Txt tipo="titulo" numberOfLines={1}>
          {t('pacientes.titulo')}
        </Txt>
      </View>
      <BotaoDeAjustes
        rotulo={t('ajustes.abrir')}
        onPress={() => router.push('/(nutricionista)/ajustes')}
      />
    </Linha>
  );
}

function PacientesNoComputador() {
  return (
    <PainelDePacientes selecionado={null}>
      {/* O cabeçalho é da coluna da lista, no painel: ver `painel.tsx`. */}
      <Tela comBarraDeAbas={false}>
        <ConviteAEscolherPaciente />
      </Tela>
    </PainelDePacientes>
  );
}

function PacientesNoCelular() {
  const cores = useCores();
  const router = useRouter();
  const estado = useEstadoDaLista();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={estado.atualizando} onAtualizar={estado.recarregar}>
        <Cabecalho />
        <ListaDePacientes
          estado={estado}
          aoAbrir={(id) => router.push(`/paciente/${id}`)}
          aoCadastrar={() => router.push('/(nutricionista)/novo-paciente')}
        />
        {/*
          No celular a pílula de navegação não tem lugar para a ação principal
          (no computador ela mora no topo do trilho), então o botão de
          cadastrar fica aqui, no fim da lista, como sempre esteve.
        */}
        <Botao
          titulo={t('pacientes.cadastrarPaciente')}
          icone="person-add"
          onPress={() => router.push('/(nutricionista)/novo-paciente')}
        />
      </Tela>
    </SafeAreaView>
  );
}
