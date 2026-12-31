import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { RefeicaoDoPlano, TarefaDaRotina, TelaDeHoje } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Carregando,
  Cartao,
  EtiquetaDeAderencia,
  Linha,
  Tela,
  Txt,
  Vazio,
} from '@/componentes/base';
import { Badge, BotaoDeAjustes, DuasColunas, ItemDeFolha, PlanMealRow, ProgressRing, Sheet } from '@/ui';
import { CartaoDeAgua } from '@/funcionalidades/agua/cartao-agua';
import { CartaoDeRefeicaoRegistrada } from '@/funcionalidades/diario/cartao-refeicao-registrada';
import { ConviteDeLembretes } from '@/funcionalidades/lembretes/convite';
import { useRecursoComCache } from '@/estado/recurso';
import { useMarcoDeConteudo } from '@/estado/abertura';
import { useSessao, useToken } from '@/estado/sessao';
import { FaixaDeAniversarioDoDia } from '@/funcionalidades/aniversario/faixa';
import { dataHoraCurta, dataRelativa, hoje as hojeNoAparelho, inteiro, primeiroNome } from '@/formato';
import { CartaoDeMarco } from '@/funcionalidades/marcos/cartao-marco';
import { CartaoDaSemana } from '@/funcionalidades/progresso/cartao-da-semana';
import { t } from '@/i18n';
import {
  aparenciaDaAderencia,
  espaco,
  raio,
  useCores,
  useForma,
  useTextoAmpliado,
} from '@/tema';

/**
 * A tela "Hoje" — a mais aberta do app.
 *
 * Vem de UMA chamada (`/me/today`): plano do dia, o que já foi cumprido,
 * rotina, totais, peso e resumo da semana. Fazer cinco chamadas aqui
 * significaria cinco chances de a tela nascer pela metade na pior conexão.
 *
 * A data é SEMPRE a do aparelho. O dia é o do paciente, não o do servidor.
 */
export default function Hoje() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { usuario } = useSessao();
  const [data, setData] = useState(hojeNoAparelho());
  /**
   * Duas colunas ou uma pilha. A mesma condição do `DuasColunas` — janela
   * larga E fonte não ampliada —, aqui também porque é ela que decide ONDE o
   * anel entra (ver o comentário longo, mais abaixo).
   */
  const { computador } = useForma();
  const { empilhar } = useTextoAmpliado();
  const lado = computador && !empilhar;
  // A folha de registro. Fechada por padrão; o botão "Registrar" a abre.
  const [folhaAberta, setFolhaAberta] = useState(false);

  const buscar = useCallback(
    () => chamarApi<TelaDeHoje>(`/me/today?date=${data}`, { token }),
    [token, data],
  );
  /*
    O DIA FICA GUARDADO NO APARELHO.

    Esta tela usava `useRecurso`, sem disco: o conteúdo só existia depois da
    resposta do servidor, e por isso o tempo até a pessoa ver o seu nome
    acompanhava a rede — 2,3 s com a API em 1,5 s, 6,7 s com a API em 6 s. O
    "Hoje" é a tela mais aberta do app e a primeira de toda abertura; deixá-la
    presa à rede era deixar a abertura inteira presa à rede.

    Agora é a mesma fundação do "Meu plano" (spec 02): primeiro o que está no
    aparelho, depois a rede, por cima. Sem internet, a tela aparece com o
    conteúdo da última vez e uma tarja dizendo de quando ele é — que é o que o
    roteiro de teste §19.2 promete ao dono, e que até aqui não acontecia (ele
    via cartão de erro).

    A chave leva a DATA: o dia 12 não pode ser mostrado com o conteúdo do dia
    11. São poucos KB por dia visitado, dentro da área do app, e tudo isso é
    apagado no logout por `limparTudoDoAparelho()`.
  */
  const { dados, origem, guardadoEm, erro, semRede, carregando, atualizando, recarregar } =
    useRecursoComCache<TelaDeHoje>(`hoje.cache.${data}`, buscar);

  // A abertura só terminou quando ISTO aqui está na tela. Ver `abertura.ts`.
  useMarcoDeConteudo(dados != null, 'tela Hoje');

  // "Fiz ✓" com resposta imediata: o toque muda a tela antes da ida ao
  // servidor, e volta atrás se a chamada falhar. Numa cozinha, com uma mão
  // ocupada, esperar o servidor para ver o ✓ é o que faz parecer travado.
  const [marcandoRefeicao, setMarcandoRefeicao] = useState<number | null>(null);
  const [otimista, setOtimista] = useState<Record<number, boolean>>({});

  async function marcar(refeicao: RefeicaoDoPlano) {
    const feito = otimista[refeicao.id] ?? refeicao.done ?? false;
    setMarcandoRefeicao(refeicao.id);
    setOtimista((anterior) => ({ ...anterior, [refeicao.id]: !feito }));
    try {
      await chamarApi('/me/meal-check', {
        metodo: 'POST',
        token,
        corpo: { dietMealId: refeicao.id, date: data, done: !feito },
      });
      await recarregar();
      setOtimista((anterior) => {
        const copia = { ...anterior };
        delete copia[refeicao.id];
        return copia;
      });
    } catch {
      setOtimista((anterior) => ({ ...anterior, [refeicao.id]: feito }));
    } finally {
      setMarcandoRefeicao(null);
    }
  }

  async function marcarTarefa(tarefa: TarefaDaRotina) {
    try {
      await chamarApi('/me/routine-check', {
        metodo: 'POST',
        token,
        corpo: { taskId: tarefa.id, date: data, done: !tarefa.done, value: tarefa.value ?? null },
      });
      await recarregar();
    } catch {
      // O erro aparece no próximo carregamento; marcar tarefa não vale um alerta.
    }
  }

  const ehHoje = data === hojeNoAparelho();

  /*
    O CABEÇALHO NASCE ANTES DO RAMO SEM DADOS.

    Ele é quem leva o botão de Conversa, e ficava só no ramo com conteúdo:
    quem abria o app sem internet, ou com o servidor fora, caía numa tela de
    erro SEM porta nenhuma para falar com a nutricionista — e é exatamente
    quem mais quer perguntar alguma coisa. A Conversa tem cache próprio e
    mensagem em fila (spec 03), então ela funciona justamente nesse estado.
  */
  const cabecalho = (
    <View style={{ gap: espaco.xs }}>
      {/*
        A ENGRENAGEM, como em toda tela de destino (Rodada 8).

        Aqui estava o botão de Conversa, posto na Rodada 7 quando a Conversa
        saiu da barra de abas. Ela voltou para a barra — foi o pedido do dono —
        e o canto superior direito passou a ser das configurações e da
        acessibilidade, que é coisa de se procurar quando se precisa. O ponto
        de mensagem nova foi junto com a Conversa: hoje ele vive sobre o ícone
        dela, na barra, nas duas formas (pílula e trilho).
      */}
      <Linha gap={espaco.md} style={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Linha gap={espaco.md} style={{ flexShrink: 1 }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {ehHoje
              ? t('comum.olaNome', { nome: primeiroNome(usuario?.name ?? '') })
              : dataRelativa(data)}
          </Txt>
          {/* Etiqueta de papel: diz de que lado do app a pessoa está. */}
          <Badge texto={t('comum.papelPaciente')} tom="principal" />
        </Linha>
        <BotaoDeAjustes
          rotulo={t('ajustes.abrir')}
          onPress={() => router.push('/(paciente)/ajustes')}
        />
      </Linha>
      {/*
        A CORRENTE SAIU DAQUI (spec 04).

        Os "dias seguidos" eram a primeira coisa que o paciente via, com
        chama e tudo — e um dia perdido virava o assunto da tela. Agora a
        contagem é informação secundária em Progresso, sem cor de alerta
        quando é interrompida, e o que aparece aqui é o reconhecimento do
        ACUMULADO, que não zera.
      */}
      <Txt cor="fraco">{dataRelativa(data)}</Txt>
    </View>
  );

  // Indicador de carregamento só quando não há NADA para mostrar.
  if (carregando && !dados) return <Carregando />;
  if (!dados) {
    return (
      // `edges={['top']}`: esta era a única tela de aba sem a borda declarada,
      // e aí a área segura do topo entrava duas vezes (a moldura já reserva a
      // dela), empurrando o conteúdo para baixo só neste estado.
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
        <Tela>
          {cabecalho}
          {/* Primeira abertura sem internet: não há o que guardar ainda. */}
          {semRede ? (
            <Vazio
              icone="cloud-offline-outline"
              titulo={t('hoje.semCacheOffline')}
              texto={t('hoje.textoSemCacheOffline')}
              acao={{ titulo: t('comum.tentarDeNovo'), onPress: recarregar }}
            />
          ) : (
            <>
              <Aviso texto={erro ?? t('hoje.naoCarregou')} />
              <Botao titulo={t('comum.tentarDeNovo')} onPress={recarregar} variante="secundario" />
            </>
          )}
          {/*
            Sem rede, "Hoje" não tem o que mostrar — mas o plano está guardado
            no aparelho (spec 02). Deixar a pessoa parada numa tela de erro
            quando a informação de que ela precisa já está no celular seria o
            mesmo defeito, só que escondido.
          */}
          <Botao
            titulo={t('plano.titulo')}
            icone="restaurant-outline"
            variante="texto"
            onPress={() => router.push('/(paciente)/plano')}
          />
        </Tela>
      </SafeAreaView>
    );
  }

  const mostrandoCache = origem === 'cache' && semRede;
  const resumo = aparenciaDaAderencia(dados.adherence.state, cores);
  const cumpridas = dados.plan.filter((r) => otimista[r.id] ?? r.done).length;

  /*
    A refeição da vez, que ganha contorno verde: a primeira ainda não cumprida,
    na ordem em que a API manda o plano (que é a ordem dos horários).

    Só existe quando se está olhando HOJE. Num dia passado não há "a seguir" —
    marcar uma refeição de anteontem como "a próxima" seria cobrança.
  */
  const pendentes = dados.plan.filter(
    (refeicao) => !(otimista[refeicao.id] ?? refeicao.done ?? false),
  );
  const proxima = ehHoje
    ? (pendentes.find((refeicao) => !refeicao.time || refeicao.time >= horaDoAparelho())?.id ??
      // Todas as pendentes já passaram da hora: a da vez é a mais antiga, que
      // continua sendo a próxima coisa a fazer. Sem cobrança nenhuma na tela.
      pendentes[0]?.id ??
      null)
    : null;

  /*
    AS DUAS COLUNAS DO COMPUTADOR (quadro `pac` do desenho aprovado).

    No celular "Hoje" é uma pilha: o anel, o plano, o que foi registrado, a
    rotina, o peso — e a semana mora em Progresso. No monitor cabem as duas
    colunas que o desenho pede: à ESQUERDA a coluna da AÇÃO (o plano de hoje,
    onde a pessoa marca o que comeu, com o registro e a rotina logo abaixo) e à
    DIREITA a coluna do ACOMPANHAMENTO (o anel do dia, a semana e o peso). Ver
    a causa e o efeito na mesma tela é a leitura que o celular não comporta.

    **Abaixo de 1024 px, e com fonte ampliada, nada muda** — nem a ordem. O
    `DuasColunas` empilha `principal` antes de `lateral`, e no celular a pilha
    tem de continuar começando pelo anel; por isso a composição é escolhida
    aqui, e não lá dentro: empilhada, a ordem é exatamente a de sempre (anel,
    plano, registrar, registrados, rotina, peso). Cada forma tem UMA ordem, e
    ela é a mesma para o olho e para o leitor de tela.
  */
  const anelDoDia = (
    <>
      {/*
        Resumo do dia, em ANEL e não em barra.

        O anel mostra o número no centro e a meta logo abaixo: é a leitura de
        um segundo que a tela precisa ter ("quanto já comi hoje"), sem obrigar
        a comparar a ponta de uma barra com o fim dela.

        Qual grandeza o anel conta depende do que existe:
         - com caloria e meta ligadas, conta kcal (e as refeições viram a
           linha de apoio logo abaixo);
         - com a exibição de calorias DESLIGADA, conta refeições cumpridas.
        O anel nunca desaparece, e nenhum número aparece por ele existir.
      */}
      <Cartao style={{ gap: espaco.md }}>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="secao">{t('hoje.seuDia')}</Txt>
          <EtiquetaDeAderencia estado={dados.adherence.state} />
        </Linha>
        <Txt tipo="legenda" cor="fraco">{resumo.explicacao}</Txt>

        <View style={{ alignItems: 'center', gap: espaco.sm }}>
          {dados.totals && dados.goals?.kcal ? (
            <>
              <ProgressRing
                valor={dados.totals.kcal}
                meta={dados.goals.kcal}
                rotulo={t('hoje.deKcal', { meta: inteiro(dados.goals.kcal) })}
              />
              <Txt tipo="legenda" cor="apagado">
                {t('hoje.refeicoesCumpridas', {
                  feitas: cumpridas,
                  total: dados.plan.length,
                })}
              </Txt>
            </>
          ) : (
            <>
              <ProgressRing
                valor={cumpridas}
                meta={Math.max(1, dados.plan.length)}
                unidade={t('hoje.unidadeRefeicoes')}
                rotulo={t('hoje.deRefeicoes', { meta: dados.plan.length })}
              />
              {/* Sem meta de kcal o número registrado ainda vale, se veio. */}
              {dados.totals ? (
                <Txt tipo="legenda" cor="apagado">
                  {inteiro(dados.totals.kcal)} {t('hoje.kcalRegistradas')}
                </Txt>
              ) : null}
            </>
          )}
        </View>
      </Cartao>
    </>
  );

  const colunaDeAcao = (
    <>
      {/* O plano do dia */}
      <View style={{ gap: espaco.md }}>
        <Txt tipo="secao">{t('hoje.planoDeHoje')}</Txt>
        {dados.plan.length === 0 ? (
          <Cartao>
            <Txt cor="fraco">{t('hoje.semPlano')}</Txt>
          </Cartao>
        ) : (
          /*
            Um cartão para o dia inteiro, uma LINHA por refeição.

            Antes era um cartão alto por refeição: com cinco refeições era
            preciso rolar para saber se faltava alguma, que é justamente a
            pergunta que traz a pessoa a esta tela. A linha compacta cabe
            toda na primeira dobra.

            A descrição e as substituições NÃO sumiram: entram dentro da
            linha, alinhadas com o nome. Compactar não é apagar.
          */
          <Cartao style={{ gap: espaco.xs, paddingHorizontal: espaco.xs }}>
            {dados.plan.map((refeicao) => {
              const feito = otimista[refeicao.id] ?? refeicao.done ?? false;
              const ehAProxima = refeicao.id === proxima;
              return (
                <PlanMealRow
                  key={refeicao.id}
                  nome={refeicao.name}
                  horario={refeicao.time}
                  // A kcal planejada respeita a chave de exibição: a API
                  // omite o campo, e aí nada é desenhado.
                  kcal={
                    refeicao.kcal != null
                      ? t('hoje.kcalCurto', { kcal: inteiro(refeicao.kcal) })
                      : null
                  }
                  feita={feito}
                  proxima={ehAProxima}
                  ocupado={marcandoRefeicao === refeicao.id}
                  rotuloDeAcao={
                    feito
                      ? t('hoje.desmarcar', { refeicao: refeicao.name })
                      : t('hoje.marcarComoFeita', { refeicao: refeicao.name })
                  }
                  onAlternar={() => void marcar(refeicao)}
                >
                  {refeicao.description || refeicao.substitutions || ehAProxima ? (
                    <View style={{ paddingLeft: 28 + espaco.md, gap: espaco.xs }}>
                      {ehAProxima ? (
                        <Txt tipo="legenda" cor="principal">{t('hoje.proximaRefeicao')}</Txt>
                      ) : null}
                      {refeicao.description ? (
                        <Txt tipo="legenda" cor="fraco">{refeicao.description}</Txt>
                      ) : null}
                      {refeicao.substitutions ? (
                        <Linha gap={espaco.xs} style={{ alignItems: 'flex-start' }}>
                          <Ionicons
                            name="swap-horizontal"
                            size={14}
                            color={cores.textoApagado}
                            style={{ marginTop: 2 }}
                          />
                          <Txt tipo="legenda" cor="apagado" style={{ flex: 1 }}>
                            {refeicao.substitutions}
                          </Txt>
                        </Linha>
                      ) : null}
                    </View>
                  ) : null}
                </PlanMealRow>
              );
            })}
          </Cartao>
        )}
      </View>

      {/*
        REGISTRAR — um botão primário só, largo e rotulado.

        Era o botão "+" central da barra de abas, com menu em leque, e foi
        descartado com o aval do dono: barra de abas é navegação, não lugar
        de ação, e gesto radial é caro para quem usa leitor de tela ou
        controle por acionamento. O registro rápido ficou onde a pessoa já
        está — nesta tela — e abre uma folha com alvos grandes e empilhados.

        A ÁGUA não entra na folha de propósito: é o registro mais barato que
        existe e tem toque direto no cartão de água, logo abaixo. Esconder um
        toque atrás de dois seria piorar o que já estava bom.
      */}
      {dados.settings.diaryEnabled ? (
        <Botao
          titulo={t('hoje.abrirRegistro')}
          icone="add-circle-outline"
          onPress={() => setFolhaAberta(true)}
        />
      ) : null}

      {/* O que foi registrado hoje */}
      {dados.meals.length > 0 ? (
        <View style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('hoje.registradoHoje')}</Txt>
          {dados.meals.map((refeicao) => (
            <CartaoDeRefeicaoRegistrada
              key={refeicao.id}
              refeicao={refeicao}
              token={token}
              mostrarCalorias={dados.settings.showCalories}
              onPress={() => router.push('/(paciente)/diario')}
            >
              {/*
                A orientação do profissional, com um círculo de quem falou ao
                lado — é o que faz a frase parecer dita por uma PESSOA e não
                um aviso do sistema.

                O círculo traz o emoji escolhido pelo nutricionista quando ele
                escolheu um, e o ícone de pessoa quando não. A inicial do nome
                dele ficaria melhor, mas `/me/today` não devolve esse nome
                (ver o relatório ao orquestrador: depende do agente funcional).
              */}
              {refeicao.comments.map((comentario) => (
                <Linha
                  key={comentario.id}
                  gap={espaco.sm}
                  style={{
                    backgroundColor: cores.principalFraco,
                    borderRadius: raio.sm,
                    padding: espaco.sm,
                    alignItems: 'flex-start',
                  }}
                >
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: raio.cheio,
                      backgroundColor: cores.cartao,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {comentario.emoji ? (
                      <Txt>{comentario.emoji}</Txt>
                    ) : (
                      <Ionicons name="person" size={16} color={cores.principal} />
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    {comentario.body ? (
                      <Txt tipo="legenda" style={{ flex: 1 }}>{comentario.body}</Txt>
                    ) : null}
                    <Txt tipo="legenda" cor="apagado">{t('hoje.doSeuNutricionista')}</Txt>
                  </View>
                </Linha>
              ))}
            </CartaoDeRefeicaoRegistrada>
          ))}
        </View>
      ) : null}

      {/* Rotina. A água vem antes, em cartão próprio (spec 03). */}
      {dados.routine.length > 0 ? (
        <View style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('hoje.rotina')}</Txt>
          {dados.routine
            .filter((tarefa) => tarefa.kind === 'water')
            .map((tarefa) => (
              <CartaoDeAgua
                key={tarefa.id}
                tarefa={tarefa}
                data={data}
                aoRegistrar={recarregar}
              />
            ))}
          {dados.routine.filter((tarefa) => tarefa.kind !== 'water').map((tarefa) => (
            <Cartao key={tarefa.id} onPress={() => void marcarTarefa(tarefa)}>
              <Linha style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt tipo="corpoForte">{tarefa.label}</Txt>
                  {tarefa.done && tarefa.value != null ? (
                    <Txt tipo="legenda" cor="apagado">
                      {inteiro(tarefa.value)} {tarefa.unit ?? ''}
                    </Txt>
                  ) : tarefa.target != null ? (
                    <Txt tipo="legenda" cor="apagado">
                      {t('hoje.metaDaTarefa', {
                        valor: `${inteiro(tarefa.target)} ${tarefa.unit ?? ''}`.trim(),
                      })}
                    </Txt>
                  ) : null}
                </View>
                <Ionicons
                  name={tarefa.done ? 'checkmark-circle' : 'ellipse-outline'}
                  size={28}
                  color={tarefa.done ? cores.principal : cores.textoApagado}
                />
              </Linha>
            </Cartao>
          ))}
        </View>
      ) : null}
    </>
  );

  const cartaoDePeso = (
    <>
      {/* Peso — só existe se a chave de peso estiver ligada */}
      {dados.settings.showWeight ? (
        <Cartao style={{ gap: espaco.md }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">{t('hoje.peso')}</Txt>
            <Botao
              titulo={t('hoje.registrar')}
              variante="texto"
              onPress={() => router.push('/(paciente)/progresso')}
            />
          </Linha>
          {dados.lastWeight ? (
            <View style={{ gap: 2 }}>
              <Txt tipo="numero">{dados.lastWeight.weightKg.toLocaleString('pt-BR')} kg</Txt>
              <Txt tipo="legenda" cor="apagado">
                {t('hoje.pesoEm', { data: dataRelativa(dados.lastWeight.date).toLowerCase() })}
              </Txt>
            </View>
          ) : (
            <Txt cor="fraco">{t('hoje.semPeso')}</Txt>
          )}
        </Cartao>
      ) : null}
    </>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        {/* Cabeçalho (montado antes do ramo sem dados, que também o usa). */}
        {cabecalho}

        {/*
          Sem internet, com o dia guardado: a tarja conta a verdade (de quando
          é o que está na tela) em vez de um alerta vermelho em cima de
          conteúdo que está certo. Erro que NÃO é falta de rede continua
          aparecendo como aviso.
        */}
        {mostrandoCache && guardadoEm ? (
          <Aviso texto={t('hoje.offline', { data: dataHoraCurta(guardadoEm) })} tipo="atencao" />
        ) : erro ? (
          <Aviso texto={erro} />
        ) : null}

        {/*
          Aniversário. Primeiro de tudo porque não é conquista: não compete
          com marco, não passa pelo teto de comemoração do dia e não é
          desligado pela chave de incentivo. Só aparece no dia, e some quando
          a pessoa fecha — até o ano que vem.
        */}
        {ehHoje ? <FaixaDeAniversarioDoDia /> : null}

        {/* Convite para ligar os lembretes. Some depois de respondido. */}
        {ehHoje ? <ConviteDeLembretes /> : null}

        {/*
          Um marco recém-alcançado, uma vez só (spec 04). Some ao ser
          dispensado e não volta: o visto fica no servidor.
        */}
        {ehHoje && dados.milestones?.novo ? (
          <CartaoDeMarco marco={dados.milestones.novo} aoDispensar={recarregar} />
        ) : null}

        {lado ? (
          <DuasColunas
            principal={colunaDeAcao}
            lateral={
              <>
                {anelDoDia}
                {/*
                  A semana ao lado do dia: no celular ela mora em Progresso, e
                  continua lá. A busca dela sai depois da abertura e só existe
                  nesta coluna — o celular não paga por uma coluna que não tem.
                  Ver `funcionalidades/progresso/cartao-da-semana.tsx`.
                */}
                {ehHoje ? <CartaoDaSemana /> : null}
                {cartaoDePeso}
              </>
            }
          />
        ) : (
          <>
            {anelDoDia}
            {colunaDeAcao}
            {cartaoDePeso}
          </>
        )}

        {/* Ver outro dia */}
        <Linha gap={espaco.md} style={{ justifyContent: 'center' }}>
          <Botao
            titulo={t('hoje.diaAnterior')}
            variante="texto"
            icone="chevron-back"
            onPress={() => setData((atual) => somarUmDia(atual, -1))}
          />
          {!ehHoje ? (
            <Botao
              titulo={t('hoje.voltarParaHoje')}
              variante="texto"
              onPress={() => setData(hojeNoAparelho())}
            />
          ) : null}
        </Linha>
      </Tela>

      {/*
        A folha vive FORA da `Tela`: ela é moldura, não conteúdo, e precisa
        cobrir a barra de abas. Fecha por arrasto, por toque fora e pelo botão
        de fechar — três caminhos, porque gesto nunca pode ser o único.
      */}
      <Sheet
        visivel={folhaAberta}
        titulo={t('hoje.folhaTitulo')}
        rotuloFechar={t('comum.fechar')}
        aoFechar={() => setFolhaAberta(false)}
      >
        <ItemDeFolha
          titulo={t('hoje.folhaFoto')}
          descricao={t('hoje.folhaFotoAjuda')}
          icone={<Ionicons name="camera" size={20} color={cores.principal} />}
          onPress={() => {
            setFolhaAberta(false);
            router.push('/(paciente)/analisar-foto');
          }}
        />
        <ItemDeFolha
          titulo={t('hoje.folhaTexto')}
          descricao={t('hoje.folhaTextoAjuda')}
          icone={<Ionicons name="create-outline" size={20} color={cores.principal} />}
          onPress={() => {
            setFolhaAberta(false);
            router.push('/(paciente)/registrar');
          }}
        />
        <ItemDeFolha
          titulo={t('hoje.folhaMedidas')}
          descricao={t('hoje.folhaMedidasAjuda')}
          icone={<Ionicons name="body-outline" size={20} color={cores.principal} />}
          onPress={() => {
            setFolhaAberta(false);
            router.push('/(paciente)/medidas');
          }}
        />
      </Sheet>
    </SafeAreaView>
  );
}

/**
 * A hora do APARELHO como "HH:MM", no mesmo formato em que o plano guarda os
 * horários — é o que permite comparar os dois com `>=`, sem fuso, sem parse e
 * sem dependência de data.
 */
function horaDoAparelho(): string {
  const agora = new Date();
  return `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
}

function somarUmDia(data: string, dias: number): string {
  const [ano = '0', mes = '1', dia = '1'] = data.split('-');
  const d = new Date(Number(ano), Number(mes) - 1, Number(dia) + dias);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const g = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${g}`;
}
