import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Refeicao } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Campo,
  Cartao,
  Carregando,
  Etiqueta,
  Linha,
  Tela,
  Txt,
  Vazio,
} from '@/componentes/base';
import { ListaDeItens, Nutrientes } from '@/componentes/nutrientes';
import { useRecurso } from '@/estado/recurso';
import { EMOJIS_DE_REACAO } from '@/funcionalidades/feed/emojis';
import { t } from '@/i18n';
import { useToken } from '@/estado/sessao';
import { dataLonga, quandoFoi } from '@/formato';
import { espaco, raio, toque, useCores } from '@/tema';

interface RespostaDoDiario {
  from: string;
  to: string;
  meals: Refeicao[];
}

interface RespostaPronta {
  id: number;
  body: string;
}


/**
 * O diário do paciente como o profissional o lê.
 *
 * Aqui os nutrientes aparecem SEMPRE, mesmo que o paciente tenha a chave de
 * calorias desligada: aquela chave existe para poupar o paciente de números,
 * não para esconder dados de quem o acompanha.
 *
 * O comentário é o "feedback em 1 toque" do PRD: um emoji já é um comentário
 * válido na API, e é o que o profissional consegue dar entre duas consultas.
 */
export default function DiarioDoPaciente() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [dias, setDias] = useState(14);

  const buscar = useCallback(
    () => chamarApi<RespostaDoDiario>(`/patients/${id}/diary?days=${dias}`, { token }),
    [token, id, dias],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const buscarRespostas = useCallback(
    () => chamarApi<{ quickReplies: RespostaPronta[] }>('/quick-replies', { token }),
    [token],
  );
  const respostas = useRecurso(buscarRespostas);

  const [comentando, setComentando] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);

  async function comentar(refeicaoId: number, corpo: { body?: string; emoji?: string }) {
    setEnviando(true);
    setErroDaAcao(null);
    try {
      await chamarApi(`/patients/${id}/meals/${refeicaoId}/comments`, {
        metodo: 'POST',
        token,
        corpo,
      });
      setTexto('');
      setComentando(null);
      await recarregar();
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) return <Carregando texto={t('fichaDiario.carregando')} />;

  // Agrupadas por dia, da mais recente para a mais antiga: é como se lê um
  // diário quando se quer saber o que aconteceu desde a última consulta.
  const porDia = new Map<string, Refeicao[]>();
  for (const refeicao of dados?.meals ?? []) {
    const lista = porDia.get(refeicao.date) ?? [];
    lista.push(refeicao);
    porDia.set(refeicao.date, lista);
  }
  const datas = [...porDia.keys()].sort().reverse();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Botao titulo={t('ficha.voltarParaFicha')} variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">{t('fichaDiario.titulo')}</Txt>

        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}

        <Linha style={{ gap: espaco.sm }}>
          {[7, 14, 30].map((opcao) => (
            <Pressable
              key={opcao}
              onPress={() => setDias(opcao)}
              accessibilityRole="button"
              accessibilityState={{ selected: dias === opcao }}
              style={{
                paddingHorizontal: espaco.md,
                paddingVertical: espaco.sm,
                borderRadius: raio.cheio,
                backgroundColor: dias === opcao ? cores.principalFraco : cores.neutroFraco,
                borderWidth: 1,
                borderColor: dias === opcao ? cores.principal : cores.borda,
              }}
            >
              <Txt tipo="legenda" cor={dias === opcao ? 'principal' : 'fraco'}>
                {t('fichaDiario.nDias', { n: opcao })}
              </Txt>
            </Pressable>
          ))}
        </Linha>

        {datas.length === 0 ? (
          <Vazio
            icone="book-outline"
            titulo={t('fichaDiario.nadaRegistrado')}
            texto={t('fichaDiario.textoNadaRegistrado')}
            acao={{
              titulo: t('fichaDiario.abrirConversa'),
              onPress: () => router.push(`/paciente/${id}/conversa`),
            }}
          />
        ) : (
          datas.map((data) => (
            <View key={data} style={{ gap: espaco.md }}>
              <Txt tipo="secao">{dataLonga(data)}</Txt>

              {(porDia.get(data) ?? []).map((refeicao) => {
                const comentarioDele = refeicao.comments.some(
                  (comentario) => comentario.authorRole === 'nutritionist',
                );
                return (
                  <Cartao key={refeicao.id} style={{ gap: espaco.md }}>
                    <Linha style={{ justifyContent: 'space-between' }}>
                      <Txt tipo="corpoForte">{refeicao.title}</Txt>
                      <Txt tipo="legenda" cor="apagado">{refeicao.time ?? ''}</Txt>
                    </Linha>

                    {refeicao.description ? (
                      <Txt tipo="legenda" cor="fraco">{refeicao.description}</Txt>
                    ) : null}

                    <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                      {refeicao.origin === 'photo_ai' ? (
                        <Etiqueta texto="pela foto" cor={cores.aviso} fundo={cores.avisoFraco} />
                      ) : null}
                      {refeicao.hungerBefore !== null ? (
                        <Txt tipo="legenda" cor="apagado">
                          fome antes {refeicao.hungerBefore}/5
                        </Txt>
                      ) : null}
                      {refeicao.mood ? (
                        <Txt tipo="legenda" cor="apagado">humor: {refeicao.mood}</Txt>
                      ) : null}
                    </Linha>

                    <Nutrientes
                      totais={{
                        kcal: refeicao.kcal,
                        protein_g: refeicao.proteinG,
                        carb_g: refeicao.carbG,
                        fat_g: refeicao.fatG,
                      }}
                    />
                    <ListaDeItens itens={refeicao.items} mostrarNutrientes />

                    {refeicao.comments.length > 0 ? (
                      <View style={{ gap: espaco.sm }}>
                        {refeicao.comments.map((comentario) => (
                          <View
                            key={comentario.id}
                            style={{
                              backgroundColor:
                                comentario.authorRole === 'nutritionist'
                                  ? cores.principalFraco
                                  : cores.neutroFraco,
                              borderRadius: raio.sm,
                              padding: espaco.md,
                              gap: 2,
                            }}
                          >
                            <Txt tipo="legenda" cor="apagado">
                              {comentario.authorRole === 'nutritionist' ? 'você' : 'o paciente'} ·{' '}
                              {quandoFoi(comentario.createdAt)}
                            </Txt>
                            <Txt>
                              {[comentario.emoji, comentario.body]
                                .filter((parte) => parte)
                                .join(' ')}
                            </Txt>
                          </View>
                        ))}
                      </View>
                    ) : null}

                    {comentando === refeicao.id ? (
                      <View style={{ gap: espaco.sm }}>
                        {(respostas.dados?.quickReplies ?? []).length > 0 ? (
                          <View style={{ gap: espaco.xs }}>
                            <Txt tipo="legenda" cor="apagado">respostas prontas</Txt>
                            <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                              {(respostas.dados?.quickReplies ?? []).map((resposta) => (
                                <Pressable
                                  key={resposta.id}
                                  onPress={() => setTexto(resposta.body)}
                                  accessibilityRole="button"
                                  style={{
                                    paddingHorizontal: espaco.md,
                                    paddingVertical: espaco.sm,
                                    borderRadius: raio.cheio,
                                    backgroundColor: cores.neutroFraco,
                                    maxWidth: '100%',
                                  }}
                                >
                                  <Txt tipo="legenda" numberOfLines={1}>{resposta.body}</Txt>
                                </Pressable>
                              ))}
                            </Linha>
                          </View>
                        ) : null}
                        <Campo
                          rotulo={t('fichaDiario.comentario')}
                          valor={texto}
                          onChange={setTexto}
                          dica={t('fichaDiario.dicaComentario')}
                          multiline
                          maxLength={2000}
                        />
                        <Linha style={{ gap: espaco.sm }}>
                          <Botao
                            titulo={t('fichaDiario.enviar')}
                            onPress={() => void comentar(refeicao.id, { body: texto.trim() })}
                            carregando={enviando}
                            desabilitado={texto.trim().length === 0}
                          />
                          <Botao
                            titulo={t('fichaDiario.cancelar')}
                            variante="texto"
                            onPress={() => {
                              setComentando(null);
                              setTexto('');
                            }}
                          />
                        </Linha>
                      </View>
                    ) : (
                      <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                        {EMOJIS_DE_REACAO.map(({ emoji, rotulo }) => (
                          <Pressable
                            key={emoji}
                            onPress={() => void comentar(refeicao.id, { emoji })}
                            disabled={enviando}
                            accessibilityRole="button"
                            accessibilityLabel={t('fichaDiario.comentarCom', { rotulo })}
                            style={{
                              // 44 é o mínimo do WCAG 2.5.8 e do PRD §4;
                              // estava 40 (pedido do designer, BOARD §5).
                              width: toque.minimo,
                              height: toque.minimo,
                              borderRadius: raio.cheio,
                              backgroundColor: cores.neutroFraco,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Txt>{emoji}</Txt>
                          </Pressable>
                        ))}
                        <Botao
                          titulo={comentarioDele ? t('fichaDiario.comentarDeNovo') : t('fichaDiario.escrever')}
                          variante="texto"
                          onPress={() => {
                            setComentando(refeicao.id);
                            setTexto('');
                          }}
                        />
                      </Linha>
                    )}
                  </Cartao>
                );
              })}
            </View>
          ))
        )}
      </Tela>
    </SafeAreaView>
  );
}
