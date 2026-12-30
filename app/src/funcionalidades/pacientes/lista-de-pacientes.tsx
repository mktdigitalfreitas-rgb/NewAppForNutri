import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { chamarApi } from '@/api/cliente';
import type { Alertas, LinhaDePaciente } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Campo,
  Cartao,
  Carregando,
  Etiqueta,
  EtiquetaDeAderencia,
  Linha,
  Txt,
  Vazio,
} from '@/componentes/base';
import { useMarcoDeConteudo } from '@/estado/abertura';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { dataRelativa, iniciais, peso as pesoEmTexto, primeiroNome } from '@/formato';
import { t, tn } from '@/i18n';
import { ProgressBar } from '@/ui';
import { espaco, raio, useCores } from '@/tema';

interface RespostaDaLista {
  patients: LinhaDePaciente[];
  alerts: Alertas;
  date: string;
}

type Filtro = 'todos' | 'atencao' | 'pendentes';

/**
 * A lista de pacientes — a mesma, nos dois lugares em que ela aparece.
 *
 * Ela era o corpo da tela "Pacientes" e nada mais. Na Rodada 8 passou a viver
 * também **dentro do painel do computador**, como coluna fixa à esquerda da
 * ficha (quadro `nutri` do desenho): clicar num paciente troca só o lado
 * direito, e a lista continua ali, com o aberto marcado. Por isso ela virou
 * componente — duas cópias divergiriam no primeiro ajuste de filtro, e aí a
 * mesma pergunta ("quem precisa de mim hoje?") teria duas respostas conforme
 * a largura da janela.
 *
 * O que NÃO muda entre os dois lugares: a ordem (quem precisa de atenção
 * primeiro, depois alfabética), os filtros, a busca e o fato de que **nada
 * aqui compara pacientes** — a barra é de cada um com o plano dele, nunca um
 * ranking (PRD).
 *
 * `compacta` é só densidade: no painel de 360 px a mesma informação cabe em
 * cartões mais justos, sem a seta de "entrar" (a ficha já está ao lado) e sem
 * o cabeçalho de alertas, que lá vira a primeira linha da coluna.
 */
export type EstadoDaLista = ReturnType<typeof useEstadoDaLista>;

/**
 * A busca, a ordem e os filtros da lista — separados do desenho.
 *
 * É o hook que permite a mesma lista servir a dois donos: a TELA "Pacientes"
 * precisa de `atualizando`/`recarregar` para o puxar-para-atualizar da
 * moldura, e o PAINEL do computador precisa só do conteúdo. Sem esta
 * separação, um dos dois ficaria sem puxar-para-atualizar ou a lista teria de
 * devolver estado por função de retorno, que é como se perde o controle.
 */
export function useEstadoDaLista() {
  const token = useToken();

  const buscar = useCallback(() => chamarApi<RespostaDaLista>('/patients', { token }), [token]);
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  // Fim da abertura, do lado do nutricionista: a lista na tela. (Esta lista
  // NÃO fica guardada no aparelho — é dado de vários pacientes num aparelho
  // de trabalho; a decisão está em docs/DECISOES.md.)
  useMarcoDeConteudo(dados != null, 'lista de pacientes');

  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busca, setBusca] = useState('');

  const lista = useMemo(() => {
    if (!dados) return [];
    const atencao = new Set([...dados.alerts.missing, ...dados.alerts.unanswered]);
    const pendentes = new Set(dados.alerts.pending);

    const peso = (paciente: LinhaDePaciente): number => {
      if (pendentes.has(paciente.id)) return 0;
      if (dados.alerts.unanswered.includes(paciente.id)) return 1;
      if (dados.alerts.missing.includes(paciente.id)) return 2;
      return 3;
    };

    const procurado = busca.trim().toLowerCase();
    return dados.patients
      .filter((paciente) => {
        if (filtro === 'atencao' && !atencao.has(paciente.id)) return false;
        if (filtro === 'pendentes' && !pendentes.has(paciente.id)) return false;
        if (procurado && !paciente.name.toLowerCase().includes(procurado)) return false;
        return true;
      })
      .sort((a, b) => peso(a) - peso(b) || a.name.localeCompare(b.name, 'pt-BR'));
  }, [dados, filtro, busca]);

  const totalDeAlertas =
    (dados?.alerts.missing.length ?? 0) +
    (dados?.alerts.unanswered.length ?? 0) +
    (dados?.alerts.pending.length ?? 0);

  return {
    dados,
    erro,
    carregando,
    atualizando,
    recarregar,
    lista,
    filtro,
    setFiltro,
    busca,
    setBusca,
    totalDeAlertas,
  };
}

export function ListaDePacientes({
  estado,
  selecionado = null,
  compacta = false,
  aoAbrir,
  aoCadastrar,
}: {
  estado: EstadoDaLista;
  /** O paciente aberto na ficha ao lado, para marcá-lo na lista. */
  selecionado?: number | null;
  compacta?: boolean;
  aoAbrir: (id: number) => void;
  /** O que fazer quando não há paciente nenhum ainda. */
  aoCadastrar?: () => void;
}) {
  const cores = useCores();
  const { dados, erro, carregando, lista, filtro, setFiltro, busca, setBusca, totalDeAlertas } =
    estado;

  if (carregando) return <Carregando texto={t('pacientes.carregando')} />;

  return (
    <>
      {erro ? <Aviso texto={erro} /> : null}

      {dados && totalDeAlertas > 0 ? (
        <Cartao style={{ gap: espaco.sm, borderColor: cores.aviso }}>
          <Linha style={{ gap: espaco.sm }}>
            <Ionicons name="alert-circle" size={20} color={cores.aviso} />
            <Txt tipo="corpoForte">{t('pacientes.precisaDeVoce')}</Txt>
          </Linha>
          {dados.alerts.pending.length > 0 ? (
            <Txt tipo="legenda" cor="fraco">
              {tn('pacientes.pedidosDeEntrada', dados.alerts.pending.length)}
            </Txt>
          ) : null}
          {dados.alerts.unanswered.length > 0 ? (
            <Txt tipo="legenda" cor="fraco">
              {tn('pacientes.semResposta', dados.alerts.unanswered.length)}
            </Txt>
          ) : null}
          {dados.alerts.missing.length > 0 ? (
            <Txt tipo="legenda" cor="fraco">
              {tn('pacientes.semRegistro', dados.alerts.missing.length)}
            </Txt>
          ) : null}
          <Botao
            titulo={t('pacientes.verSoQuemPrecisa')}
            variante="secundario"
            onPress={() => setFiltro('atencao')}
          />
        </Cartao>
      ) : null}

      <Campo
        rotulo={t('pacientes.procurar')}
        valor={busca}
        onChange={setBusca}
        dica={t('pacientes.dicaProcurar')}
        autoCapitalize="none"
      />

      <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
        {(
          [
            ['todos', t('pacientes.filtroTodos')],
            ['atencao', t('pacientes.filtroAtencao')],
            ['pendentes', t('pacientes.filtroPendentes')],
          ] as const
        ).map(([valor, rotulo]) => {
          const ativo = filtro === valor;
          return (
            <Pressable
              key={valor}
              onPress={() => setFiltro(valor)}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
              style={{
                paddingHorizontal: espaco.md,
                paddingVertical: espaco.sm,
                borderRadius: raio.cheio,
                backgroundColor: ativo ? cores.principalFraco : cores.neutroFraco,
                borderWidth: 1,
                borderColor: ativo ? cores.principal : cores.borda,
              }}
            >
              <Txt tipo="legenda" cor={ativo ? 'principal' : 'fraco'}>{rotulo}</Txt>
            </Pressable>
          );
        })}
      </Linha>

      {lista.length === 0 ? (
        <Vazio
          icone="people-outline"
          titulo={
            dados?.patients.length === 0
              ? t('pacientes.nenhumPacienteAinda')
              : t('pacientes.nadaNesteFiltro')
          }
          texto={
            dados?.patients.length === 0
              ? t('pacientes.textoSemPacientes')
              : t('pacientes.textoFiltroVazio')
          }
          acao={
            dados?.patients.length === 0
              ? aoCadastrar
                ? { titulo: t('pacientes.cadastrarPaciente'), onPress: aoCadastrar }
                : undefined
              : {
                  titulo: t('pacientes.verTodos'),
                  onPress: () => {
                    setFiltro('todos');
                    setBusca('');
                  },
                }
          }
        />
      ) : (
        <View style={{ gap: compacta ? espaco.sm : espaco.md }}>
          {lista.map((paciente) => {
            const aberto = paciente.id === selecionado;
            return (
              <Pressable
                key={paciente.id}
                onPress={() => aoAbrir(paciente.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: aberto }}
                accessibilityLabel={t('pacientes.abrirFicha', { nome: paciente.name })}
              >
                <Cartao
                  style={{
                    gap: espaco.sm,
                    // O aberto fica marcado: é o que impede a lista de virar
                    // uma pergunta ("de quem é a ficha ao lado?").
                    borderColor: aberto ? cores.principal : undefined,
                    backgroundColor: aberto ? cores.principalFraco : undefined,
                  }}
                >
                  <Linha style={{ gap: espaco.md }}>
                    <View
                      style={{
                        width: compacta ? 38 : 44,
                        height: compacta ? 38 : 44,
                        borderRadius: raio.cheio,
                        backgroundColor: aberto ? cores.cartao : cores.principalFraco,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Txt tipo="corpoForte" cor="principal">{iniciais(paciente.name)}</Txt>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt tipo="corpoForte" numberOfLines={1}>{paciente.name}</Txt>
                      <Txt tipo="legenda" cor="apagado" numberOfLines={1}>
                        {paciente.goal ?? t('pacientes.semObjetivo')}
                      </Txt>
                    </View>
                    {/*
                      A porcentagem à direita do nome, como número e não como
                      nota: é a adesão DESTE paciente ao plano DELE. A lista
                      continua ordenada por quem precisa de resposta e depois
                      por nome — nunca por este número (PRD: é proibido ranking
                      e comparação entre pacientes).
                    */}
                    {paciente.weekRate !== null ? (
                      <Txt tipo="corpoForte" cor="fraco">{`${paciente.weekRate}%`}</Txt>
                    ) : null}
                    {/* No painel não há para onde "entrar": a ficha já está ao lado. */}
                    {compacta ? null : (
                      <Ionicons name="chevron-forward" size={20} color={cores.textoApagado} />
                    )}
                  </Linha>

                  {paciente.weekRate !== null ? (
                    <ProgressBar
                      fracao={paciente.weekRate / 100}
                      rotulo={t('pacientes.adesaoNaSemana')}
                      frase={t('pacientes.adesaoDe', {
                        nome: primeiroNome(paciente.name),
                        taxa: paciente.weekRate,
                      })}
                    />
                  ) : (
                    <Txt tipo="legenda" cor="apagado">{t('pacientes.semAdesao')}</Txt>
                  )}

                  {/*
                    Uma linha só para o resto do estado. Antes eram duas; nada
                    foi retirado — o que havia em duas linhas cabe nesta, e o
                    que estava escrito ("45% na semana") virou a barra acima.
                  */}
                  <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                    {paciente.status === 'pending' ? (
                      <Etiqueta
                        texto={t('pacientes.pediuParaEntrar')}
                        cor={cores.aviso}
                        fundo={cores.avisoFraco}
                      />
                    ) : (
                      <EtiquetaDeAderencia estado={paciente.weekState} />
                    )}
                    {paciente.unreadMessages > 0 ? (
                      <Etiqueta
                        texto={t('pacientes.semRespostaEtiqueta', { n: paciente.unreadMessages })}
                        cor={cores.alerta}
                        fundo={cores.alertaFraco}
                      />
                    ) : null}
                    <Txt tipo="legenda" cor="apagado" style={{ flexShrink: 1 }}>
                      {paciente.lastActivityDate === null
                        ? t('pacientes.nuncaRegistrou')
                        : t('pacientes.ultimoRegistro', {
                            data: dataRelativa(paciente.lastActivityDate),
                          })}
                      {/* Pelo formatador, não interpolado à mão: solto, o número saía com
                          ponto — "69.1 kg" — numa tela em português (achado N5). */}
                      {paciente.lastWeightKg !== null
                        ? ` · ${pesoEmTexto(paciente.lastWeightKg)}`
                        : ''}
                    </Txt>
                  </Linha>
                </Cartao>
              </Pressable>
            );
          })}
        </View>
      )}
    </>
  );
}
