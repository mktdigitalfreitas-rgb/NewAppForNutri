import { Ionicons } from '@expo/vector-icons';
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
import { useSessao, useToken } from '@/estado/sessao';
import { dataRelativa, iniciais, plural, primeiroNome } from '@/formato';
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

  if (carregando) return <Carregando texto="Carregando os seus pacientes…" />;

  const totalDeAlertas =
    (dados?.alerts.missing.length ?? 0) +
    (dados?.alerts.unanswered.length ?? 0) +
    (dados?.alerts.pending.length ?? 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <View style={{ gap: 2 }}>
          <Txt tipo="legenda" cor="apagado">
            {usuario ? `Olá, ${primeiroNome(usuario.name)}` : 'Olá'}
          </Txt>
          <Txt tipo="titulo">Pacientes</Txt>
        </View>

        {erro ? <Aviso texto={erro} /> : null}

        {dados && totalDeAlertas > 0 ? (
          <Cartao style={{ gap: espaco.sm, borderColor: cores.aviso }}>
            <Linha style={{ gap: espaco.sm }}>
              <Ionicons name="alert-circle" size={20} color={cores.aviso} />
              <Txt tipo="corpoForte">Precisa de você hoje</Txt>
            </Linha>
            {dados.alerts.pending.length > 0 ? (
              <Txt tipo="legenda" cor="fraco">
                {plural(dados.alerts.pending.length, 'pessoa pediu', 'pessoas pediram')} para entrar
                com o seu código.
              </Txt>
            ) : null}
            {dados.alerts.unanswered.length > 0 ? (
              <Txt tipo="legenda" cor="fraco">
                {plural(dados.alerts.unanswered.length, 'paciente', 'pacientes')} com mensagem sem
                resposta.
              </Txt>
            ) : null}
            {dados.alerts.missing.length > 0 ? (
              <Txt tipo="legenda" cor="fraco">
                {plural(dados.alerts.missing.length, 'paciente', 'pacientes')} sem registrar nada há
                dias.
              </Txt>
            ) : null}
            <Botao
              titulo="Ver só quem precisa"
              variante="secundario"
              onPress={() => setFiltro('atencao')}
            />
          </Cartao>
        ) : null}

        <Campo
          rotulo="Procurar"
          valor={busca}
          onChange={setBusca}
          dica="nome do paciente"
          autoCapitalize="none"
        />

        <Linha style={{ gap: espaco.sm }}>
          {(
            [
              ['todos', 'Todos'],
              ['atencao', 'Precisam de atenção'],
              ['pendentes', 'Pedidos de entrada'],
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
            titulo={dados?.patients.length === 0 ? 'Nenhum paciente ainda' : 'Nada neste filtro'}
            texto={
              dados?.patients.length === 0
                ? 'Cadastre o primeiro paciente, ou passe o seu Código do Profissional para ele se cadastrar sozinho.'
                : 'Troque o filtro ou limpe a busca para ver os outros.'
            }
            acao={
              dados?.patients.length === 0
                ? {
                    titulo: 'Cadastrar paciente',
                    onPress: () => router.push('/(nutricionista)/novo-paciente'),
                  }
                : { titulo: 'Ver todos', onPress: () => { setFiltro('todos'); setBusca(''); } }
            }
          />
        ) : (
          <View style={{ gap: espaco.md }}>
            {lista.map((paciente) => (
              <Pressable
                key={paciente.id}
                onPress={() => router.push(`/(nutricionista)/paciente/${paciente.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir a ficha de ${paciente.name}`}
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
                        {paciente.goal ?? 'sem objetivo anotado'}
                      </Txt>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={cores.textoApagado} />
                  </Linha>

                  <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                    {paciente.status === 'pending' ? (
                      <Etiqueta texto="pediu para entrar" cor={cores.aviso} fundo={cores.avisoFraco} />
                    ) : (
                      <EtiquetaDeAderencia estado={paciente.weekState} />
                    )}
                    {paciente.weekRate !== null ? (
                      <Txt tipo="legenda" cor="fraco">{paciente.weekRate}% na semana</Txt>
                    ) : null}
                    {paciente.unreadMessages > 0 ? (
                      <Etiqueta
                        texto={`${paciente.unreadMessages} sem resposta`}
                        cor={cores.alerta}
                        fundo={cores.alertaFraco}
                      />
                    ) : null}
                  </Linha>

                  <Txt tipo="legenda" cor="apagado">
                    {paciente.lastActivityDate === null
                      ? 'nunca registrou nada'
                      : `último registro ${dataRelativa(paciente.lastActivityDate)}`}
                    {paciente.lastWeightKg !== null ? ` · ${paciente.lastWeightKg} kg` : ''}
                  </Txt>
                </Cartao>
              </Pressable>
            ))}
          </View>
        )}

        <Botao
          titulo="Cadastrar paciente"
          icone="person-add"
          onPress={() => router.push('/(nutricionista)/novo-paciente')}
        />
      </Tela>
    </SafeAreaView>
  );
}
