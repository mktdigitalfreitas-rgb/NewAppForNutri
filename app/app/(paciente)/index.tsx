import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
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
} from '@/componentes/base';
import { BarraDaMeta, ListaDeItens } from '@/componentes/nutrientes';
import { CartaoDeAgua } from '@/funcionalidades/agua/cartao-agua';
import { ConviteDeLembretes } from '@/funcionalidades/lembretes/convite';
import { useRecurso } from '@/estado/recurso';
import { useSessao, useToken } from '@/estado/sessao';
import { dataRelativa, hoje as hojeNoAparelho, inteiro, primeiroNome } from '@/formato';
import { t, tn } from '@/i18n';
import { aparenciaDaAderencia, espaco, raio, useCores } from '@/tema';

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

  const buscar = useCallback(
    () => chamarApi<TelaDeHoje>(`/me/today?date=${data}`, { token }),
    [token, data],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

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

  if (carregando) return <Carregando />;
  if (!dados) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
        <Tela>
          <Aviso texto={erro ?? t('hoje.naoCarregou')} />
          <Botao titulo={t('comum.tentarDeNovo')} onPress={recarregar} variante="secundario" />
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

  const resumo = aparenciaDaAderencia(dados.adherence.state, cores);
  const cumpridas = dados.plan.filter((r) => otimista[r.id] ?? r.done).length;
  const ehHoje = data === hojeNoAparelho();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        {/* Cabeçalho */}
        <View style={{ gap: espaco.xs }}>
          <Txt tipo="titulo">
            {ehHoje
              ? t('comum.olaNome', { nome: primeiroNome(usuario?.name ?? '') })
              : dataRelativa(data)}
          </Txt>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt cor="fraco">{dataRelativa(data)}</Txt>
            {dados.streak > 0 ? (
              <Linha gap={espaco.xs}>
                <Ionicons name="flame" size={16} color={cores.principal} />
                <Txt tipo="legenda" cor="principal">
                  {tn('hoje.diasSeguidos', dados.streak)}
                </Txt>
              </Linha>
            ) : null}
          </Linha>
        </View>

        {erro ? <Aviso texto={erro} /> : null}

        {/* Convite para ligar os lembretes. Some depois de respondido. */}
        {ehHoje ? <ConviteDeLembretes /> : null}

        {/* Resumo do dia */}
        <Cartao style={{ gap: espaco.md }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">{t('hoje.seuDia')}</Txt>
            <EtiquetaDeAderencia estado={dados.adherence.state} />
          </Linha>
          <Txt tipo="legenda" cor="fraco">{resumo.explicacao}</Txt>

          <Linha gap={espaco.xl}>
            <View style={{ gap: 2 }}>
              <Txt tipo="numero">
                {cumpridas}
                <Txt tipo="corpo" cor="apagado">{` / ${dados.plan.length}`}</Txt>
              </Txt>
              <Txt tipo="legenda" cor="apagado">{t('hoje.refeicoesDoPlano')}</Txt>
            </View>
            {/* O bloco de calorias só existe se a API mandou o número. */}
            {dados.totals ? (
              <View style={{ gap: 2 }}>
                <Txt tipo="numero">{inteiro(dados.totals.kcal)}</Txt>
                <Txt tipo="legenda" cor="apagado">{t('hoje.kcalRegistradas')}</Txt>
              </View>
            ) : null}
          </Linha>

          {dados.totals && dados.goals?.kcal ? (
            <BarraDaMeta
              valor={dados.totals.kcal}
              meta={dados.goals.kcal}
              rotulo={t('hoje.metaDoDia')}
            />
          ) : null}
        </Cartao>

        {/* O plano do dia */}
        <View style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('hoje.planoDeHoje')}</Txt>
          {dados.plan.length === 0 ? (
            <Cartao>
              <Txt cor="fraco">{t('hoje.semPlano')}</Txt>
            </Cartao>
          ) : (
            dados.plan.map((refeicao) => {
              const feito = otimista[refeicao.id] ?? refeicao.done ?? false;
              return (
                <Cartao key={refeicao.id} style={{ gap: espaco.sm }}>
                  <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Linha gap={espaco.sm}>
                        <Txt tipo="corpoForte">{refeicao.name}</Txt>
                        {refeicao.time ? (
                          <Txt tipo="legenda" cor="apagado">{refeicao.time}</Txt>
                        ) : null}
                      </Linha>
                      {refeicao.description ? (
                        <Txt tipo="legenda" cor="fraco">{refeicao.description}</Txt>
                      ) : null}
                      {/* A kcal planejada também respeita a chave. */}
                      {refeicao.kcal != null ? (
                        <Txt tipo="legenda" cor="apagado">
                          {t('hoje.kcalPrevistas', { kcal: inteiro(refeicao.kcal) })}
                        </Txt>
                      ) : null}
                    </View>

                    <Pressable
                      onPress={() => void marcar(refeicao)}
                      disabled={marcandoRefeicao === refeicao.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: feito }}
                      accessibilityLabel={
                        feito
                          ? t('hoje.desmarcar', { refeicao: refeicao.name })
                          : t('hoje.marcarComoFeita', { refeicao: refeicao.name })
                      }
                      style={({ pressed }) => ({
                        width: 48,
                        height: 48,
                        borderRadius: raio.cheio,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: feito ? cores.principal : cores.neutroFraco,
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <Ionicons
                        name={feito ? 'checkmark' : 'add'}
                        size={24}
                        color={feito ? cores.principalTexto : cores.textoFraco}
                      />
                    </Pressable>
                  </Linha>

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
                </Cartao>
              );
            })
          )}
        </View>

        {/* Registrar */}
        {dados.settings.diaryEnabled ? (
          <Linha gap={espaco.md}>
            <Botao
              titulo={t('hoje.tirarFoto')}
              icone="camera"
              onPress={() => router.push('/(paciente)/analisar-foto')}
              style={{ flex: 1 }}
            />
            <Botao
              titulo={t('hoje.registrar')}
              icone="create-outline"
              variante="secundario"
              onPress={() => router.push('/(paciente)/registrar')}
              style={{ flex: 1 }}
            />
          </Linha>
        ) : null}

        {/* O que foi registrado hoje */}
        {dados.meals.length > 0 ? (
          <View style={{ gap: espaco.md }}>
            <Txt tipo="secao">{t('hoje.registradoHoje')}</Txt>
            {dados.meals.map((refeicao) => (
              <Cartao key={refeicao.id} style={{ gap: espaco.sm }}>
                <Linha style={{ justifyContent: 'space-between' }}>
                  <Txt tipo="corpoForte">{refeicao.title}</Txt>
                  {refeicao.kcal !== undefined ? (
                    <Txt tipo="corpoForte" cor="fraco">{inteiro(refeicao.kcal)} kcal</Txt>
                  ) : null}
                </Linha>
                <ListaDeItens
                  itens={refeicao.items}
                  mostrarNutrientes={dados.settings.showCalories}
                />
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
                    <Txt>{comentario.emoji ?? '💬'}</Txt>
                    <View style={{ flex: 1, gap: 2 }}>
                      {comentario.body ? (
                        <Txt tipo="legenda" style={{ flex: 1 }}>{comentario.body}</Txt>
                      ) : null}
                      <Txt tipo="legenda" cor="apagado">{t('hoje.doSeuNutricionista')}</Txt>
                    </View>
                  </Linha>
                ))}
              </Cartao>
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
    </SafeAreaView>
  );
}

function somarUmDia(data: string, dias: number): string {
  const [ano = '0', mes = '1', dia = '1'] = data.split('-');
  const d = new Date(Number(ano), Number(mes) - 1, Number(dia) + dias);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const g = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${g}`;
}
