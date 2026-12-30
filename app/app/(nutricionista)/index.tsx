import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  Tela,
  Txt,
  Vazio,
} from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useMarcoDeConteudo } from '@/estado/abertura';
import { useSessao, useToken } from '@/estado/sessao';
import { dataRelativa, iniciais, peso, primeiroNome } from '@/formato';
import { t, tn } from '@/i18n';
import { BotaoDeAjustes, ProgressBar } from '@/ui';
import { espaco, raio, useCores } from '@/tema';

interface RespostaDaLista {
  patients: LinhaDePaciente[];
  alerts: Alertas;
  date: string;
}

type Filtro = 'todos' | 'atencao' | 'pendentes';

/**
 * A lista de pacientes, que é a tela inicial do profissional.
 *
 * Ela abre no que precisa de atenção, não em ordem alfabética: quem sumiu,
 * quem está esperando resposta e quem pediu para entrar sobem para cima. É
 * por isso que ele abre o app no meio do dia.
 *
 * Os alertas vêm calculados pela API, e não contados aqui: o critério de
 * "sumiu" é uma regra do sistema, e três aparelhos com três contas diferentes
 * mostrariam três listas diferentes.
 */
export default function Pacientes() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { usuario } = useSessao();

  const buscar = useCallback(
    () => chamarApi<RespostaDaLista>('/patients', { token }),
    [token],
  );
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

  if (carregando) return <Carregando texto={t('pacientes.carregando')} />;

  const totalDeAlertas =
    (dados?.alerts.missing.length ?? 0) +
    (dados?.alerts.unanswered.length ?? 0) +
    (dados?.alerts.pending.length ?? 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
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

        <Linha style={{ gap: espaco.sm }}>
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
                ? {
                    titulo: t('pacientes.cadastrarPaciente'),
                    onPress: () => router.push('/(nutricionista)/novo-paciente'),
                  }
                : {
                    titulo: t('pacientes.verTodos'),
                    onPress: () => { setFiltro('todos'); setBusca(''); },
                  }
            }
          />
        ) : (
          <View style={{ gap: espaco.md }}>
            {lista.map((paciente) => (
              <Pressable
                key={paciente.id}
                onPress={() => router.push(`/paciente/${paciente.id}`)}
                accessibilityRole="button"
                accessibilityLabel={t('pacientes.abrirFicha', { nome: paciente.name })}
              >
                <Cartao style={{ gap: espaco.sm }}>
                  <Linha style={{ gap: espaco.md }}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: raio.cheio,
                        backgroundColor: cores.principalFraco,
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
                    <Ionicons name="chevron-forward" size={20} color={cores.textoApagado} />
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
                      <Etiqueta texto={t('pacientes.pediuParaEntrar')} cor={cores.aviso} fundo={cores.avisoFraco} />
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
                      {paciente.lastWeightKg !== null ? ` · ${peso(paciente.lastWeightKg)}` : ''}
                    </Txt>
                  </Linha>
                </Cartao>
              </Pressable>
            ))}
          </View>
        )}

        <Botao
          titulo={t('pacientes.cadastrarPaciente')}
          icone="person-add"
          onPress={() => router.push('/(nutricionista)/novo-paciente')}
        />
      </Tela>
    </SafeAreaView>
  );
}
