import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { ConclusaoDoPlanoApi, FichaDoPaciente, RespostaDoPlano } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Etiqueta, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecursoComCache } from '@/estado/recurso';
import { useSessao, useToken } from '@/estado/sessao';
import {
  contextoDaLinha,
  varianteInicial,
  variantesDoServidor,
} from '@/funcionalidades/plano/do-servidor';
import { escolhasDeItens, useEscolhasDoPlano } from '@/funcionalidades/plano/escolhas';
import { dataHoraCurta, inteiro, nomeDoDiaDaSemana, numero } from '@/formato';
import { t } from '@/i18n';
import {
  BotaoDeAjustes,
  BotaoDeConclusao,
  EscolhaDeEquivalentes,
  VariantesDoDia,
  type MacroDaConclusao,
} from '@/ui';
import { espaco, useCores } from '@/tema';

interface Resposta {
  plano: RespostaDoPlano;
  /** `null` quando não há conclusão importada — e aí o botão não aparece. */
  conclusao: ConclusaoDoPlanoApi | null;
  /**
   * A ficha vem junto por dois motivos concretos: o nome de quem assina a
   * conclusão (`registeredBy`) e a chave da lista de compras. Sem ela, a
   * conclusão viraria bula sem autor e o botão da lista de compras não teria
   * como saber se a função está ligada para este paciente.
   */
  ficha: FichaDoPaciente | null;
}

/** Acima disto, a tarja de desatualizado fica mais visível (spec 02). */
const HORAS_ATE_FICAR_VELHO = 24;

/**
 * "Meu plano": o plano completo, não só o de hoje.
 *
 * Fica GUARDADO NO APARELHO (spec 02, PRD §2.3-1b). O lugar em que o plano é
 * mais necessário — o restaurante, o metrô, a fila do mercado — é justamente
 * onde a internet falha. A tela mostra primeiro o que está guardado e busca a
 * versão nova em paralelo; sem rede, fica o conteúdo com uma tarja dizendo de
 * quando ele é. Sumir com o plano é o defeito que isto conserta, então nunca
 * há expiração silenciosa: a tarja é a proteção, não o apagamento.
 *
 * ===========================================================================
 * Dois planos diferentes, na mesma tela
 * ===========================================================================
 *
 * **Plano montado à mão** (`meals`): uma refeição por cartão, com horário,
 * descrição e o campo livre de substituições. É o que todo paciente que já
 * existia tem, e nada mudou para ele.
 *
 * **Plano importado de PDF** (`variantes`): o dia inteiro tem até quatro
 * versões ("DIA A DIA OPÇÃO 1", "2 REFS (JEJUM)"…) e, dentro de cada
 * refeição, cada linha é um conjunto de equivalentes ligados por "ou". Aí a
 * tela ganha o seletor de variante no topo e cada linha vira uma
 * `EscolhaDeEquivalentes` — que mostra UMA alternativa e guarda as outras
 * atrás de um toque. O porquê desse desenho está escrito por extenso em
 * `src/ui/equivalentes.ts`; o que o liga ao servidor está em
 * `src/funcionalidades/plano/do-servidor.ts`.
 *
 * Quando as duas coisas existem, as duas aparecem: as refeições sem variante
 * continuam listadas abaixo. Esconder metade do plano porque a outra metade
 * veio de um PDF seria o pior defeito possível aqui.
 *
 * A "Conclusão" (a explicação do plano) fica atrás de um botão, separada das
 * refeições: o plano se consulta todo dia com fome e pressa; a explicação se
 * lê uma vez. Pedido do dono, e a razão se sustenta sozinha.
 */
export default function Plano() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { usuario } = useSessao();

  const buscar = useCallback(async (): Promise<Resposta> => {
    const [plano, conclusao, eu] = await Promise.all([
      chamarApi<RespostaDoPlano>('/me/plan', { token }),
      chamarApi<{ conclusao: ConclusaoDoPlanoApi | null }>('/me/plan/conclusao', { token }),
      chamarApi<{ patient: FichaDoPaciente }>('/me', { token }),
    ]);
    return { plano, conclusao: conclusao.conclusao, ficha: eu.patient ?? null };
  }, [token]);

  const { dados, origem, guardadoEm, erro, semRede, carregando, atualizando, recarregar } =
    useRecursoComCache<Resposta>('plano.cache', buscar);

  const { escolhas, prontas, escolherVariante, escolherEquivalente } = useEscolhasDoPlano(
    usuario?.id ?? null,
  );

  const variantes = useMemo(
    () => variantesDoServidor(dados?.plano.variantes),
    [dados?.plano.variantes],
  );
  const idDaVariante = varianteInicial(variantes, escolhas.variante);
  const varianteAberta = variantes.find((variante) => variante.seletor.id === idDaVariante) ?? null;
  const escolhasDeLinha = escolhasDeItens(escolhas);

  // Só há indicador de carregamento quando NÃO há nada para mostrar.
  if (carregando && !dados) return <Carregando />;

  const horasDeIdade =
    guardadoEm ? (Date.now() - new Date(guardadoEm).getTime()) / 3_600_000 : null;
  const mostrandoCache = origem === 'cache' && semRede;
  const velho = horasDeIdade !== null && horasDeIdade >= HORAS_ATE_FICAR_VELHO;

  const refeicoesSoltas = dados?.plano.meals ?? [];
  const temPlano = variantes.length > 0 || refeicoesSoltas.length > 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        {/*
          A Conversa saiu da barra de abas (Rodada 7) e está aqui, no
          cabeçalho de toda tela de destino, com ponto quando há mensagem
          nova. Ver `src/funcionalidades/conversa/botao-de-conversa.tsx`.
        */}
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {t('plano.titulo')}
          </Txt>
          <BotaoDeAjustes
            rotulo={t('ajustes.abrir')}
            onPress={() => router.push('/(paciente)/ajustes')}
          />
        </Linha>

        {mostrandoCache && guardadoEm ? (
          <Aviso
            texto={t(velho ? 'plano.offlineAntigo' : 'plano.offlineRecente', {
              data: dataHoraCurta(guardadoEm),
            })}
            tipo="atencao"
          />
        ) : null}
        {/* Erro que não é falta de rede, e sem nada guardado para mostrar. */}
        {erro && !mostrandoCache && !dados ? <Aviso texto={erro} /> : null}

        {/*
          A Conclusão, atrás de um botão. Vem ANTES das refeições porque é a
          leitura de uma vez só; quem abre o plano com fome rola direto para a
          comida. O componente some sozinho quando não há conclusão.
        */}
        {dados?.conclusao ? (
          <BotaoDeConclusao
            justificativa={dados.conclusao.texto}
            metaDeAgua={metaDeAgua(dados.conclusao.aguaMl)}
            energia={
              dados.conclusao.kcal != null
                ? t('plano.kcalDoPlano', { kcal: inteiro(dados.conclusao.kcal) })
                : null
            }
            macros={macrosDaConclusao(dados.conclusao)}
            /*
              A chave "mostrar calorias" é a AUSÊNCIA do campo na resposta, e
              não um booleano separado: a API omite `kcal` e os macros para
              quem não os vê. Esta linha é a tradução disso — sem ela, o
              componente desenharia o bloco "O QUE O PLANO SOMA POR DIA" vazio.
            */
            mostrarNumeros={dados.conclusao.kcal != null || dados.conclusao.proteinaG != null}
            assinadoPor={dados.ficha?.registeredBy ?? null}
          />
        ) : null}

        {!dados ? (
          <Vazio
            icone="cloud-offline-outline"
            titulo={t('plano.semCacheOffline')}
            texto={t('plano.textoSemCacheOffline')}
            acao={{ titulo: t('comum.tentarDeNovo'), onPress: recarregar }}
          />
        ) : !temPlano ? (
          <Vazio
            icone="restaurant-outline"
            titulo={t('plano.naoMontado')}
            texto={t('plano.textoNaoMontado')}
          />
        ) : null}

        {/*
          O seletor das variantes do dia. Ele some sozinho quando há menos de
          duas — e um plano importado com uma variante só é exatamente isso:
          um plano, sem escolha de dia.

          `prontas` espera o disco: desenhar a variante padrão e trocá-la pela
          escolhida um instante depois parece defeito para quem está olhando.
        */}
        {prontas && variantes.length > 0 ? (
          <VariantesDoDia
            variantes={variantes.map((variante) => variante.seletor)}
            escolhida={idDaVariante}
            onEscolher={escolherVariante}
          />
        ) : null}

        {varianteAberta
          ? varianteAberta.refeicoes.map((refeicao) => (
              <Cartao key={refeicao.id} style={{ gap: espaco.sm }}>
                <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: espaco.hair }}>
                    <Linha gap={espaco.sm}>
                      <Txt tipo="corpoForte">{refeicao.nome}</Txt>
                      {refeicao.horario ? (
                        <Txt tipo="legenda" cor="apagado">
                          {refeicao.horario}
                        </Txt>
                      ) : null}
                    </Linha>
                    {/*
                      `!= null` e não `??`: com a chave de calorias desligada a
                      API OMITE o campo, e completar o `refeicao.kcal` com zero imprimiria
                      "0 kcal previstas" — o número que a nutricionista
                      decidiu não mostrar, zerado.
                    */}
                    {refeicao.kcal != null ? (
                      <Txt tipo="legenda" cor="apagado">
                        {t('plano.kcalPrevistas', { kcal: inteiro(refeicao.kcal) })}
                      </Txt>
                    ) : null}
                  </View>
                </Linha>

                {refeicao.secoes.map((secao, indice) => (
                  <View key={`${refeicao.id}-${secao.nome ?? indice}`} style={{ gap: espaco.hair }}>
                    {secao.nome ? (
                      <Txt tipo="micro" cor="apagado">
                        {secao.nome.toUpperCase()}
                      </Txt>
                    ) : null}
                    {secao.itens.map((item) => (
                      <View key={item.id}>
                        <EscolhaDeEquivalentes
                          item={item}
                          escolhas={escolhasDeLinha}
                          onEscolher={escolherEquivalente}
                          contexto={contextoDaLinha(refeicao.nome, secao.nome)}
                        />
                        {/*
                          A linha que o leitor do PDF NÃO entendeu aparece do
                          jeito que estava escrita, e dizendo que é isso. O
                          contrário — sumir com ela — seria o app decidir que
                          um pedaço do plano da pessoa não existe.
                        */}
                        {refeicao.naoEntendidos.includes(item.id) ? (
                          <Txt tipo="legenda" cor="apagado">
                            {t('plano.comoEstavaNoArquivo', {
                              texto: refeicao.originais[item.id] ?? '',
                            })}
                          </Txt>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))}

                {refeicao.notas ? <Txt cor="fraco">{refeicao.notas}</Txt> : null}
              </Cartao>
            ))
          : null}

        {/*
          As refeições sem variante: o plano montado à mão. Quando há
          variantes E refeições soltas, as duas aparecem, com um título que
          diz de onde a segunda metade vem.
        */}
        {refeicoesSoltas.length > 0 ? (
          <View style={{ gap: espaco.md }}>
            {variantes.length > 0 ? (
              <Txt tipo="secao">{t('plano.tambemNoSeuPlano')}</Txt>
            ) : null}
            {refeicoesSoltas.map((refeicao) => (
              <Cartao key={refeicao.id} style={{ gap: espaco.sm }}>
                <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: espaco.hair }}>
                    <Linha gap={espaco.sm}>
                      <Txt tipo="corpoForte">{refeicao.name}</Txt>
                      {refeicao.time ? (
                        <Txt tipo="legenda" cor="apagado">{refeicao.time}</Txt>
                      ) : null}
                    </Linha>
                    {refeicao.kcal != null ? (
                      <Txt tipo="legenda" cor="apagado">
                        {t('plano.kcalPrevistas', { kcal: inteiro(refeicao.kcal) })}
                      </Txt>
                    ) : null}
                  </View>
                  {refeicao.weekday != null ? (
                    <Etiqueta
                      texto={nomeDoDiaDaSemana(refeicao.weekday)}
                      cor={cores.principal}
                      fundo={cores.principalFraco}
                    />
                  ) : null}
                </Linha>

                {refeicao.description ? <Txt cor="fraco">{refeicao.description}</Txt> : null}

                {refeicao.substitutions ? (
                  <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
                    <Ionicons
                      name="swap-horizontal"
                      size={16}
                      color={cores.textoApagado}
                      style={{ marginTop: espaco.hair }}
                    />
                    <View style={{ flex: 1, gap: espaco.hair }}>
                      <Txt tipo="legenda" cor="apagado">{t('plano.podeTrocarPor')}</Txt>
                      <Txt tipo="legenda" cor="fraco">{refeicao.substitutions}</Txt>
                    </View>
                  </Linha>
                ) : null}
              </Cartao>
            ))}
          </View>
        ) : null}

        {dados && dados.plano.routine.length > 0 ? (
          <View style={{ gap: espaco.md }}>
            <Txt tipo="secao">{t('plano.rotinaCombinada')}</Txt>
            {dados.plano.routine.map((tarefa) => (
              <Cartao key={tarefa.id}>
                <Linha style={{ justifyContent: 'space-between' }}>
                  <Txt tipo="corpo">{tarefa.label}</Txt>
                  {tarefa.target != null ? (
                    <Txt tipo="legenda" cor="apagado">
                      {inteiro(tarefa.target)} {tarefa.unit ?? ''}
                    </Txt>
                  ) : null}
                </Linha>
              </Cartao>
            ))}
          </View>
        ) : null}

        {dados?.ficha?.settings.shoppingListEnabled ? (
          <Botao
            titulo={t('compras.abrir')}
            variante="secundario"
            icone="cart-outline"
            onPress={() => router.push('/(paciente)/compras')}
          />
        ) : null}

        <Botao titulo={t('plano.atualizar')} onPress={recarregar} variante="texto" />
      </Tela>
    </SafeAreaView>
  );
}

/**
 * A meta de água, em litro quando passa de mil mililitros.
 *
 * "3,5 litros" é o que a nutricionista escreveu no PDF; "3500 ml" é o que o
 * banco guarda. A tela lê como a pessoa lê.
 */
function metaDeAgua(ml: number | null): string | null {
  if (ml === null || !Number.isFinite(ml) || ml <= 0) return null;
  return ml >= 1000
    ? t('plano.aguaEmLitros', { litros: numero(ml / 1000, ml % 1000 === 0 ? 0 : 1) })
    : t('plano.aguaEmMl', { ml: inteiro(ml) });
}

/**
 * Os macros da conclusão, só quando a API os mandou.
 *
 * Campo ausente = chave "mostrar calorias" desligada. Nenhum `?? 0` aqui: um
 * zero inventado é um número em tela, e o critério do PRD §8 é que não haja
 * nenhum.
 */
function macrosDaConclusao(conclusao: ConclusaoDoPlanoApi): MacroDaConclusao[] {
  const linhas: MacroDaConclusao[] = [];
  const por = (valor: number | null | undefined, rotulo: string) => {
    if (valor == null) return;
    linhas.push({ rotulo, valor: t('plano.emGramas', { valor: numero(valor, 1) }) });
  };
  por(conclusao.proteinaG, t('plano.proteinas'));
  por(conclusao.carboidratoG, t('plano.carboidratos'));
  por(conclusao.lipidioG, t('plano.gorduras'));
  por(conclusao.fibraG, t('plano.fibras'));
  return linhas;
}
