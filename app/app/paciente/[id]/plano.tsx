import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { RefeicaoDoPlano, TarefaDaRotina } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Campo,
  Cartao,
  Carregando,
  Linha,
  Tela,
  Txt,
} from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { espaco, useCores } from '@/tema';

interface RespostaDoPlano {
  meals: RefeicaoDoPlano[];
  routine: TarefaDaRotina[];
}

/** O rascunho de uma refeição é texto, inclusive a kcal: o campo é texto. */
interface RascunhoDeRefeicao {
  name: string;
  time: string;
  description: string;
  kcal: string;
  substitutions: string;
}

interface RascunhoDeTarefa {
  kind: TarefaDaRotina['kind'];
  label: string;
  target: string;
  unit: string;
}

const TIPOS: { valor: TarefaDaRotina['kind']; rotulo: string }[] = [
  { valor: 'water', rotulo: 'Água' },
  { valor: 'exercise', rotulo: 'Exercício' },
  { valor: 'sleep', rotulo: 'Sono' },
  { valor: 'supplement', rotulo: 'Suplemento' },
  { valor: 'other', rotulo: 'Outro' },
];

function paraNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

/**
 * Editor do plano alimentar e da rotina.
 *
 * O plano é salvo INTEIRO de uma vez, e não refeição por refeição. É o que a
 * API faz, e por um motivo: salvando aos pedaços, haveria um instante em que
 * o paciente abriria o app e veria metade do plano antigo com metade do novo.
 *
 * A consequência para esta tela é que "Cancelar" devolve o plano anterior sem
 * ter tocado no servidor, e "Salvar" é um só.
 */
export default function PlanoDoPaciente() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const buscar = useCallback(
    () => chamarApi<RespostaDoPlano>(`/patients/${id}/plan`, { token }),
    [token, id],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const [refeicoes, setRefeicoes] = useState<RascunhoDeRefeicao[] | null>(null);
  const [tarefas, setTarefas] = useState<RascunhoDeTarefa[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);

  function abrirPlano() {
    setRefeicoes(
      (dados?.meals ?? []).map((refeicao) => ({
        name: refeicao.name,
        time: refeicao.time ?? '',
        description: refeicao.description ?? '',
        kcal: refeicao.kcal === null || refeicao.kcal === undefined ? '' : String(refeicao.kcal),
        substitutions: refeicao.substitutions ?? '',
      })),
    );
    setRecado(null);
    setErroDaAcao(null);
  }

  function abrirRotina() {
    setTarefas(
      (dados?.routine ?? []).map((tarefa) => ({
        kind: tarefa.kind,
        label: tarefa.label,
        target: tarefa.target === null || tarefa.target === undefined ? '' : String(tarefa.target),
        unit: tarefa.unit ?? '',
      })),
    );
    setRecado(null);
    setErroDaAcao(null);
  }

  async function salvarPlano() {
    if (!refeicoes) return;
    setSalvando(true);
    setErroDaAcao(null);
    try {
      await chamarApi(`/patients/${id}/plan`, {
        metodo: 'PUT',
        token,
        corpo: {
          meals: refeicoes
            .filter((refeicao) => refeicao.name.trim().length > 0)
            .map((refeicao) => ({
              name: refeicao.name.trim(),
              time: refeicao.time.trim() || null,
              description: refeicao.description.trim() || null,
              kcal: paraNumero(refeicao.kcal),
              substitutions: refeicao.substitutions.trim() || null,
            })),
        },
      });
      await recarregar();
      setRefeicoes(null);
      setRecado('Plano salvo. O paciente já vê o novo.');
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  async function salvarRotina() {
    if (!tarefas) return;
    setSalvando(true);
    setErroDaAcao(null);
    try {
      await chamarApi(`/patients/${id}/routine`, {
        metodo: 'PUT',
        token,
        corpo: {
          tasks: tarefas
            .filter((tarefa) => tarefa.label.trim().length > 0)
            .map((tarefa) => ({
              kind: tarefa.kind,
              label: tarefa.label.trim(),
              target: paraNumero(tarefa.target),
              unit: tarefa.unit.trim() || null,
            })),
        },
      });
      await recarregar();
      setTarefas(null);
      setRecado('Rotina salva.');
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <Carregando texto="Carregando o plano…" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Botao titulo="Ficha" variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">Plano e rotina</Txt>

        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">Plano alimentar</Txt>
            {refeicoes === null ? (
              <Botao titulo="Editar" variante="texto" icone="create-outline" onPress={abrirPlano} />
            ) : null}
          </Linha>

          {refeicoes === null ? (
            (dados?.meals ?? []).length === 0 ? (
              <Txt tipo="legenda" cor="apagado">
                Nenhuma refeição no plano. Enquanto estiver vazio, o paciente registra livre, sem
                nada marcado para cumprir.
              </Txt>
            ) : (
              <View style={{ gap: espaco.md }}>
                {(dados?.meals ?? []).map((refeicao) => (
                  <View key={refeicao.id} style={{ gap: 2 }}>
                    <Linha style={{ justifyContent: 'space-between' }}>
                      <Txt tipo="corpoForte">{refeicao.name}</Txt>
                      <Txt tipo="legenda" cor="apagado">{refeicao.time ?? 'sem horário'}</Txt>
                    </Linha>
                    {refeicao.description ? (
                      <Txt tipo="legenda" cor="fraco">{refeicao.description}</Txt>
                    ) : null}
                    {refeicao.substitutions ? (
                      <Txt tipo="legenda" cor="apagado">
                        troca: {refeicao.substitutions}
                      </Txt>
                    ) : null}
                  </View>
                ))}
              </View>
            )
          ) : (
            <>
              {refeicoes.map((refeicao, indice) => (
                <Cartao key={indice} style={{ gap: espaco.md, backgroundColor: cores.fundo }}>
                  <Linha style={{ justifyContent: 'space-between' }}>
                    <Txt tipo="legenda" cor="apagado">refeição {indice + 1}</Txt>
                    <Botao
                      titulo="Tirar"
                      variante="texto"
                      onPress={() =>
                        setRefeicoes((atual) =>
                          (atual ?? []).filter((_, i) => i !== indice),
                        )
                      }
                    />
                  </Linha>
                  {(
                    [
                      ['name', 'Nome', 'Café da manhã'],
                      ['time', 'Horário', '07:30'],
                      ['description', 'O que comer', '2 ovos, 1 fatia de pão integral'],
                      ['kcal', 'kcal (opcional)', '420'],
                      ['substitutions', 'Trocas possíveis', 'tapioca no lugar do pão'],
                    ] as const
                  ).map(([chave, rotulo, dica]) => (
                    <Campo
                      key={chave}
                      rotulo={rotulo}
                      valor={refeicao[chave]}
                      dica={dica}
                      multiline={chave === 'description' || chave === 'substitutions'}
                      keyboardType={chave === 'kcal' ? 'number-pad' : 'default'}
                      onChange={(valor) =>
                        setRefeicoes((atual) =>
                          (atual ?? []).map((item, i) =>
                            i === indice ? { ...item, [chave]: valor } : item,
                          ),
                        )
                      }
                    />
                  ))}
                </Cartao>
              ))}
              <Botao
                titulo="Adicionar refeição"
                variante="secundario"
                icone="add"
                desabilitado={refeicoes.length >= 40}
                onPress={() =>
                  setRefeicoes((atual) => [
                    ...(atual ?? []),
                    { name: '', time: '', description: '', kcal: '', substitutions: '' },
                  ])
                }
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo="Salvar plano" onPress={salvarPlano} carregando={salvando} />
                <Botao titulo="Cancelar" variante="texto" onPress={() => setRefeicoes(null)} />
              </Linha>
              <Txt tipo="legenda" cor="apagado">
                Salvar substitui o plano inteiro. A kcal da refeição só aparece para o paciente se
                a chave de calorias dele estiver ligada.
              </Txt>
            </>
          )}
        </Cartao>

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">Rotina do dia</Txt>
            {tarefas === null ? (
              <Botao titulo="Editar" variante="texto" icone="create-outline" onPress={abrirRotina} />
            ) : null}
          </Linha>

          {tarefas === null ? (
            (dados?.routine ?? []).length === 0 ? (
              <Txt tipo="legenda" cor="apagado">
                Nenhuma tarefa. Água, caminhada e suplemento são as mais usadas.
              </Txt>
            ) : (
              <View style={{ gap: espaco.sm }}>
                {(dados?.routine ?? []).map((tarefa) => (
                  <Linha key={tarefa.id} style={{ justifyContent: 'space-between' }}>
                    <Txt>{tarefa.label}</Txt>
                    <Txt tipo="legenda" cor="apagado">
                      {tarefa.target === null || tarefa.target === undefined
                        ? '—'
                        : `${tarefa.target} ${tarefa.unit ?? ''}`.trim()}
                    </Txt>
                  </Linha>
                ))}
              </View>
            )
          ) : (
            <>
              {tarefas.map((tarefa, indice) => (
                <Cartao key={indice} style={{ gap: espaco.md, backgroundColor: cores.fundo }}>
                  <Linha style={{ justifyContent: 'space-between' }}>
                    <Txt tipo="legenda" cor="apagado">tarefa {indice + 1}</Txt>
                    <Botao
                      titulo="Tirar"
                      variante="texto"
                      onPress={() =>
                        setTarefas((atual) => (atual ?? []).filter((_, i) => i !== indice))
                      }
                    />
                  </Linha>
                  <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                    {TIPOS.map((tipo) => (
                      <Botao
                        key={tipo.valor}
                        titulo={tipo.rotulo}
                        variante={tarefa.kind === tipo.valor ? 'principal' : 'secundario'}
                        onPress={() =>
                          setTarefas((atual) =>
                            (atual ?? []).map((item, i) =>
                              i === indice ? { ...item, kind: tipo.valor } : item,
                            ),
                          )
                        }
                      />
                    ))}
                  </Linha>
                  <Campo
                    rotulo="O que fazer"
                    valor={tarefa.label}
                    dica="Beber água"
                    onChange={(valor) =>
                      setTarefas((atual) =>
                        (atual ?? []).map((item, i) =>
                          i === indice ? { ...item, label: valor } : item,
                        ),
                      )
                    }
                  />
                  <Linha style={{ gap: espaco.sm }}>
                    <View style={{ flex: 1 }}>
                      <Campo
                        rotulo="Meta"
                        valor={tarefa.target}
                        dica="2"
                        keyboardType="decimal-pad"
                        onChange={(valor) =>
                          setTarefas((atual) =>
                            (atual ?? []).map((item, i) =>
                              i === indice ? { ...item, target: valor } : item,
                            ),
                          )
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Campo
                        rotulo="Unidade"
                        valor={tarefa.unit}
                        dica="litros"
                        onChange={(valor) =>
                          setTarefas((atual) =>
                            (atual ?? []).map((item, i) =>
                              i === indice ? { ...item, unit: valor } : item,
                            ),
                          )
                        }
                      />
                    </View>
                  </Linha>
                </Cartao>
              ))}
              <Botao
                titulo="Adicionar tarefa"
                variante="secundario"
                icone="add"
                desabilitado={tarefas.length >= 20}
                onPress={() =>
                  setTarefas((atual) => [
                    ...(atual ?? []),
                    { kind: 'other', label: '', target: '', unit: '' },
                  ])
                }
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo="Salvar rotina" onPress={salvarRotina} carregando={salvando} />
                <Botao titulo="Cancelar" variante="texto" onPress={() => setTarefas(null)} />
              </Linha>
            </>
          )}
        </Cartao>
      </Tela>
    </SafeAreaView>
  );
}
