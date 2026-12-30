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
import { t, type Chave } from '@/i18n';
import { useToken } from '@/estado/sessao';
import { espaco, useCores } from '@/tema';

interface RespostaDoPlano {
  meals: RefeicaoDoPlano[];
  routine: TarefaDaRotina[];
}

/** O rascunho de uma refeição é texto, inclusive a kcal: o campo é texto. */
interface RascunhoDeRefeicao {
  /**
   * O id da refeição que já está no plano. É o que impede o salvamento de
   * criar linhas novas e deixar todo "Fiz ✓" do paciente órfão (achado B3):
   * com o id, a API atualiza a linha existente no lugar. Refeição acrescentada
   * aqui não tem id, e é isso que diz à API que ela é nova.
   */
  id: number | null;
  name: string;
  time: string;
  description: string;
  kcal: string;
  substitutions: string;
}

interface RascunhoDeTarefa {
  id: number | null;
  kind: TarefaDaRotina['kind'];
  label: string;
  target: string;
  unit: string;
}

const TIPOS: { valor: TarefaDaRotina['kind']; chave: Chave }[] = [
  { valor: 'water', chave: 'fichaPlano.tipoAgua' },
  { valor: 'exercise', chave: 'fichaPlano.tipoExercicio' },
  { valor: 'sleep', chave: 'fichaPlano.tipoSono' },
  { valor: 'supplement', chave: 'fichaPlano.tipoSuplemento' },
  { valor: 'other', chave: 'fichaPlano.tipoOutro' },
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
        id: refeicao.id,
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
        id: tarefa.id,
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
              id: refeicao.id,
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
      setRecado(t('fichaPlano.planoSalvo'));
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
              id: tarefa.id,
              kind: tarefa.kind,
              label: tarefa.label.trim(),
              target: paraNumero(tarefa.target),
              unit: tarefa.unit.trim() || null,
            })),
        },
      });
      await recarregar();
      setTarefas(null);
      setRecado(t('fichaPlano.rotinaSalva'));
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <Carregando texto={t('fichaPlano.carregando')} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela comBarraDeAbas={false} atualizando={atualizando} onAtualizar={recarregar}>
        <Botao titulo={t('ficha.voltarParaFicha')} variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">{t('fichaPlano.titulo')}</Txt>

        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">{t('fichaPlano.planoAlimentar')}</Txt>
            {refeicoes === null ? (
              <Botao titulo={t('fichaPlano.editar')} variante="texto" icone="create-outline" onPress={abrirPlano} />
            ) : null}
          </Linha>

          {refeicoes === null ? (
            (dados?.meals ?? []).length === 0 ? (
              <Txt tipo="legenda" cor="apagado">
                {t('fichaPlano.planoVazio')}
              </Txt>
            ) : (
              <View style={{ gap: espaco.md }}>
                {(dados?.meals ?? []).map((refeicao) => (
                  <View key={refeicao.id} style={{ gap: 2 }}>
                    <Linha style={{ justifyContent: 'space-between' }}>
                      <Txt tipo="corpoForte">{refeicao.name}</Txt>
                      <Txt tipo="legenda" cor="apagado">{refeicao.time ?? t('fichaPlano.semHorario')}</Txt>
                    </Linha>
                    {refeicao.description ? (
                      <Txt tipo="legenda" cor="fraco">{refeicao.description}</Txt>
                    ) : null}
                    {refeicao.substitutions ? (
                      <Txt tipo="legenda" cor="apagado">
                        {t('fichaPlano.troca', { texto: refeicao.substitutions })}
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
                    <Txt tipo="legenda" cor="apagado">{t('fichaPlano.refeicaoN', { n: indice + 1 })}</Txt>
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
                      ['name', 'fichaPlano.campoNome', 'fichaPlano.dicaNome'],
                      ['time', 'fichaPlano.campoHorario', 'fichaPlano.dicaHorario'],
                      ['description', 'fichaPlano.campoDescricao', 'fichaPlano.dicaDescricao'],
                      ['kcal', 'fichaPlano.campoKcal', 'fichaPlano.dicaKcal'],
                      ['substitutions', 'fichaPlano.campoTrocas', 'fichaPlano.dicaTrocas'],
                    ] as const
                  ).map(([chave, rotulo, dica]) => (
                    <Campo
                      key={chave}
                      rotulo={t(rotulo)}
                      valor={refeicao[chave]}
                      dica={t(dica)}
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
                titulo={t('fichaPlano.adicionarRefeicao')}
                variante="secundario"
                icone="add"
                desabilitado={refeicoes.length >= 40}
                onPress={() =>
                  setRefeicoes((atual) => [
                    ...(atual ?? []),
                    { id: null, name: '', time: '', description: '', kcal: '', substitutions: '' },
                  ])
                }
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo={t('fichaPlano.salvarPlano')} onPress={salvarPlano} carregando={salvando} />
                <Botao titulo={t('fichaPlano.cancelar')} variante="texto" onPress={() => setRefeicoes(null)} />
              </Linha>
              <Txt tipo="legenda" cor="apagado">
                {t('fichaPlano.avisoDoSalvar')}
              </Txt>
            </>
          )}
        </Cartao>

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">{t('fichaPlano.rotinaDoDia')}</Txt>
            {tarefas === null ? (
              <Botao titulo={t('fichaPlano.editar')} variante="texto" icone="create-outline" onPress={abrirRotina} />
            ) : null}
          </Linha>

          {tarefas === null ? (
            (dados?.routine ?? []).length === 0 ? (
              <Txt tipo="legenda" cor="apagado">
                {t('fichaPlano.rotinaVazia')}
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
                    <Txt tipo="legenda" cor="apagado">{t('fichaPlano.tarefaN', { n: indice + 1 })}</Txt>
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
                        titulo={t(tipo.chave)}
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
                    rotulo={t('fichaPlano.oQueFazer')}
                    valor={tarefa.label}
                    dica={t('fichaPlano.dicaOQueFazer')}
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
                        rotulo={t('fichaPlano.meta')}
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
                        rotulo={t('fichaPlano.unidade')}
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
                titulo={t('fichaPlano.adicionarTarefa')}
                variante="secundario"
                icone="add"
                desabilitado={tarefas.length >= 20}
                onPress={() =>
                  setTarefas((atual) => [
                    ...(atual ?? []),
                    { id: null, kind: 'other', label: '', target: '', unit: '' },
                  ])
                }
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo={t('fichaPlano.salvarRotina')} onPress={salvarRotina} carregando={salvando} />
                <Botao titulo={t('fichaPlano.cancelar')} variante="texto" onPress={() => setTarefas(null)} />
              </Linha>
            </>
          )}
        </Cartao>
      </Tela>
    </SafeAreaView>
  );
}
