import { useEffect, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Linha, Txt } from '@/componentes/base';
import { useSessao } from '@/estado/sessao';
import { primeiroNome } from '@/formato';
import { t } from '@/i18n';
import { FAIXA_DO_TOPO, espaco, sombraDoTema, useCores, useForma } from '@/tema';
import { BotaoDeAjustes } from '@/ui';
import { fecharFicha } from './fechar-ficha';
import { LARGURA_DA_FICHA_SOBREPOSTA, devePorSobreposta } from './forma-do-painel';
import { ListaDePacientes, useEstadoDaLista, type EstadoDaLista } from './lista-de-pacientes';

/**
 * A largura da coluna da lista. 360 é o número do desenho, e não é arbitrário:
 * é a largura de um celular — abaixo disso o cartão de um paciente começa a
 * quebrar nome e etiqueta em linhas novas.
 */
export const LARGURA_DA_LISTA = 360;

/**
 * O painel do nutricionista: a lista fixa à esquerda, a ficha à direita.
 *
 * **O que isto resolve** (quadro `nutri` do desenho aprovado): no computador,
 * abrir um paciente não pode custar a lista. Hoje é "abrir, ler, voltar,
 * procurar de novo" a cada pessoa; aqui, clicar num paciente troca só o lado
 * direito e a lista continua ali, com o aberto marcado.
 *
 * **A decisão de engenharia, que é a parte cara.** A ficha continua sendo a
 * rota que sempre foi (`/paciente/[id]`, com as telas de dentro numa pilha).
 * Nada na forma das rotas mudou — e isso é deliberado, porque é o que mantém
 * de pé as três coisas que a mudança não podia perder:
 *
 *  - **o endereço continua funcionando**: quem recebe um link de ficha cai na
 *    ficha certa, e a lista se monta ao lado porque quem a monta é o layout
 *    DA FICHA, não a tela da lista;
 *  - **o "voltar" do navegador** faz o que a pessoa espera: volta ao paciente
 *    anterior, e do primeiro deles para a lista. Não sai do painel inteiro,
 *    porque nunca se entrou num "modo painel" — o painel é o desenho da mesma
 *    rota numa janela larga;
 *  - **no celular nada muda**: abaixo de 1024 px este componente devolve os
 *    filhos e mais nada, nem uma `View` a mais na árvore.
 *
 * **Entre 1024 e 1199 px** as duas colunas não cabem com folga (360 + 620 +
 * respiros passa de 1024 com o trilho), então a ficha entra SOBRE a lista,
 * que fica visível atrás — quadro `nutri1024`. Esc fecha, e o botão "voltar"
 * da própria ficha continua valendo.
 */
export function PainelDePacientes({
  children,
  selecionado = null,
  comTrilho = false,
  trilho,
}: {
  /** A ficha, ou o convite a escolher um paciente. */
  children: ReactNode;
  /** Qual paciente está aberto. `null` na tela "Pacientes". */
  selecionado?: number | null;
  /**
   * Desenhar a navegação à esquerda. Verdadeiro fora das abas (na ficha, que
   * é uma pilha própria); falso dentro delas, onde o `Tabs` já a desenha.
   */
  comTrilho?: boolean;
  /** A navegação, pronta. Só é desenhada quando `comTrilho`. */
  trilho?: ReactNode;
}) {
  const forma = useForma();

  /*
    A SAÍDA ANTECIPADA É PARTE DA PROMESSA, não um atalho de estilo.

    Abaixo de 1024 px não se monta `PainelLargo`, e por isso não se monta o
    `useEstadoDaLista()` que vive lá dentro: o celular que abre a ficha de um
    paciente por um link NÃO pede a lista inteira de pacientes para desenhar
    uma coluna que não existe. Com o hook aqui fora, ele pediria.
  */
  if (!forma.computador) return <>{children}</>;

  return (
    <PainelLargo selecionado={selecionado} comTrilho={comTrilho} trilho={trilho}>
      {children}
    </PainelLargo>
  );
}

function PainelLargo({
  children,
  selecionado,
  comTrilho,
  trilho,
}: {
  children: ReactNode;
  selecionado: number | null;
  comTrilho: boolean;
  trilho: ReactNode;
}) {
  const forma = useForma();
  const cores = useCores();
  const router = useRouter();
  const estado = useEstadoDaLista();

  const sobreposta = devePorSobreposta(forma, selecionado !== null);

  /**
   * Esc fecha a ficha sobreposta. Só na web e só quando ela está sobreposta:
   * na forma de duas colunas não há o que fechar, e fechar ali seria tirar da
   * tela conteúdo que ninguém pediu para tirar.
   */
  useEffect(() => {
    if (Platform.OS !== 'web' || !sobreposta) return;
    if (typeof document === 'undefined') return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      fecharFicha(router);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [sobreposta, router]);

  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        backgroundColor: cores.fundo,
        // O trilho flutua por cima do conteúdo, como a pílula no celular: quem
        // reserva o espaço dele é quem desenha a página.
        paddingLeft: forma.larguraDoTrilho,
      }}
    >
      <ColunaDaLista
        estado={estado}
        selecionado={selecionado}
        faixaDoTopo={forma.faixaDoTopo}
        aoAbrir={(id) => {
          /*
            `navigate` e não `push`: voltar a um paciente já aberto volta
            àquela tela em vez de criar uma segunda cópia dela.

            O que o "voltar" do navegador faz, conferido no Chrome: cada
            paciente aberto é UM passo, e voltar anda de um para o anterior
            até chegar à lista — nunca para fora do painel, porque não se
            entrou em painel nenhum: é a mesma rota de sempre desenhada numa
            janela larga.
          */
          router.navigate(`/paciente/${id}`);
        }}
        aoCadastrar={() => router.push('/(nutricionista)/novo-paciente')}
      />

      <View
        style={
          sobreposta
            ? [
                {
                  position: 'absolute',
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: LARGURA_DA_FICHA_SOBREPOSTA,
                  backgroundColor: cores.fundo,
                  borderLeftWidth: StyleSheet.hairlineWidth * 2,
                  borderLeftColor: cores.borda,
                },
                sombraDoTema(cores, true),
              ]
            : { flex: 1, minWidth: 0 }
        }
      >
        {children}
      </View>

      {comTrilho ? trilho : null}
    </View>
  );
}

/** A coluna da esquerda, com rolagem própria: a lista nunca sai da tela. */
function ColunaDaLista({
  estado,
  selecionado,
  faixaDoTopo,
  aoAbrir,
  aoCadastrar,
}: {
  estado: EstadoDaLista;
  selecionado: number | null;
  faixaDoTopo: number;
  aoAbrir: (id: number) => void;
  aoCadastrar: () => void;
}) {
  return (
    <View style={{ width: LARGURA_DA_LISTA, paddingTop: faixaDoTopo }}>
      <ScrollView
        contentContainerStyle={{
          padding: espaco.lg,
          gap: espaco.md,
          paddingBottom: espaco.xxl,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/*
          O título e a engrenagem moram na COLUNA, e não no lado direito: a
          coluna é a tela "Pacientes", e o lado direito é a pessoa aberta. Com
          o título à direita, abrir um paciente trocava um cabeçalho pelo
          outro e a página parecia duas telas brigando pelo mesmo nome.
        */}
        <CabecalhoDaColuna />
        <ListaDePacientes
          estado={estado}
          selecionado={selecionado}
          compacta
          aoAbrir={aoAbrir}
          aoCadastrar={aoCadastrar}
        />
      </ScrollView>
    </View>
  );
}

/** Saudação, título e engrenagem, no alto da coluna da lista. */
function CabecalhoDaColuna() {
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

/** O lado direito quando ainda não se escolheu ninguém. */
export function ConviteAEscolherPaciente() {
  const forma = useForma();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: espaco.xl,
        paddingTop: forma.faixaDoTopo + FAIXA_DO_TOPO,
        gap: espaco.sm,
      }}
    >
      <Txt tipo="secao" cor="fraco">{t('pacientes.escolhaUmPaciente')}</Txt>
      <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center', maxWidth: 360 }}>
        {t('pacientes.textoEscolhaUmPaciente')}
      </Txt>
    </View>
  );
}
