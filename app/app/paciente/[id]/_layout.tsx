import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSessao } from '@/estado/sessao';
import { destinosDoNutricionista } from '@/funcionalidades/navegacao/destinos-do-nutricionista';
import { PainelDePacientes } from '@/funcionalidades/pacientes/painel';
import { t } from '@/i18n';
import { useCores } from '@/tema';
import { Navegacao, useTituloDaPagina } from '@/ui';

/**
 * A ficha de um paciente é uma PILHA, não abas: abrir um paciente é entrar
 * nele, e cada tela de dentro tem um "voltar" que leva para a ficha, e da
 * ficha para a lista. Com abas, o profissional perderia de vista em quem
 * está mexendo.
 *
 * **No computador ela vive dentro do painel** (Rodada 8, quadro `nutri`): a
 * lista de pacientes fixa à esquerda, a ficha à direita, e clicar em outro
 * paciente troca só o lado direito. Quem monta a lista é ESTE layout, e não a
 * tela da lista — é o que faz um link de ficha, colado no navegador, abrir
 * direto na ficha certa com a lista já montada ao lado. A rota não mudou de
 * forma nenhuma; o que mudou foi o desenho dela na janela larga. Abaixo de
 * 1024 px, nada disto existe: é a página empilhada de sempre.
 *
 * O trilho vem daqui porque esta pilha mora FORA das abas — lá dentro quem o
 * desenha é o `Tabs`. Os destinos são os mesmos, de um módulo só, para as
 * duas navegações nunca divergirem.
 */
export default function LayoutDaFicha() {
  const cores = useCores();
  const router = useRouter();
  const { usuario } = useSessao();
  const { id } = useLocalSearchParams<{ id: string }>();
  const nome = usuario?.name ?? '';
  const selecionado = Number(id);

  /*
    Camada 2 do quadro `papeis`: o dono abre as duas contas no mesmo
    navegador, e a ficha de um paciente é justamente a tela em que um clique
    errado anota na pessoa errada. Sem isto a aba dizia só "NutriApp".
  */
  useTituloDaPagina([
    t('fichaIndex.tituloDaAba'),
    nome ? `${nome.split(' ')[0]} (${t('papeis.marcaDaAba')})` : null,
  ]);

  const pilha = (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: cores.fundo },
      }}
    />
  );

  return (
    <PainelDePacientes
      selecionado={Number.isFinite(selecionado) ? selecionado : null}
      comTrilho
      trilho={
        <Navegacao
          destinos={destinosDoNutricionista()}
          // A ficha não é destino: o que está aceso é "Pacientes", que é de
          // onde se chega nela e o que continua visível à esquerda.
          rotaAtiva="index"
          onEscolher={(rota) => router.navigate(`/(nutricionista)/${rota}` as never)}
          identidade={nome ? { nome, papel: t('papeis.nutricionista') } : null}
          acao={{
            rotulo: t('novoPaciente.titulo'),
            icone: 'person-add-outline',
            onPress: () => router.push('/(nutricionista)/novo-paciente'),
          }}
        />
      }
    >
      {pilha}
    </PainelDePacientes>
  );
}
