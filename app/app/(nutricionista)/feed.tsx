import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { ItemDoFeed } from '@/api/tipos';
import { Aviso, Campo, Carregando, Cartao, Etiqueta, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { EMOJIS_DE_REACAO } from '@/funcionalidades/feed/emojis';
import { inteiro, quandoFoi } from '@/formato';
import { t } from '@/i18n';
import { BotaoDeAjustes, Button, Chip, tato } from '@/ui';
import { espaco, raio, toque, useCores } from '@/tema';

const ICONES: Record<ItemDoFeed['kind'], keyof typeof Ionicons.glyphMap> = {
  meal: 'restaurant',
  meal_check: 'checkmark-circle',
  weight: 'scale',
  message: 'chatbubble',
  routine: 'water',
};

/** O que a tela sabe sobre um item além do que a API mandou. */
interface EstadoLocal {
  commentId: number | null;
  emoji: string | null;
  erro?: boolean;
}

/**
 * A linha do tempo de todos os pacientes — e, desde a spec 07, o lugar onde o
 * retorno acontece.
 *
 * Antes, reagir a uma refeição exigia sair do feed, abrir a ficha e achar a
 * refeição. Com 20 pacientes isso é a diferença entre dar retorno a todo mundo
 * e dar retorno a ninguém. Agora cada registro de refeição tem quatro emojis
 * de acolhimento e um "Escrever" embutido.
 *
 * A marcação "sem comentário" é informação para o profissional e não aparece
 * em lugar nenhum para o paciente.
 */
export default function Feed() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const buscar = useCallback(
    () => chamarApi<{ items: ItemDoFeed[] }>('/feed', { token }),
    [token],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const [local, setLocal] = useState<Record<number, EstadoLocal>>({});
  const [escrevendoEm, setEscrevendoEm] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [respostasProntas, setRespostasProntas] = useState<string[] | null>(null);

  function estadoDe(item: ItemDoFeed): EstadoLocal {
    return local[item.refId] ?? { commentId: item.commentId, emoji: item.commentEmoji };
  }

  async function reagir(item: ItemDoFeed, emoji: string) {
    const atual = estadoDe(item);
    tato.leve();

    // Tocar no mesmo emoji de novo desfaz — dentro da janela que a API aceita.
    if (atual.emoji === emoji && atual.commentId !== null) {
      setLocal((a) => ({ ...a, [item.refId]: { commentId: null, emoji: null } }));
      try {
        await chamarApi(
          `/patients/${item.patientId}/meals/${item.refId}/comments/${atual.commentId}`,
          { metodo: 'DELETE', token },
        );
      } catch {
        setLocal((a) => ({ ...a, [item.refId]: { ...atual, erro: true } }));
      }
      return;
    }

    // Otimista: o emoji aparece antes da resposta do servidor.
    setLocal((a) => ({ ...a, [item.refId]: { commentId: atual.commentId, emoji } }));
    try {
      const resposta = await chamarApi<{ comment: { id: number } }>(
        `/patients/${item.patientId}/meals/${item.refId}/comments`,
        { metodo: 'POST', token, corpo: { emoji } },
      );
      setLocal((a) => ({ ...a, [item.refId]: { commentId: resposta.comment.id, emoji } }));
    } catch {
      setLocal((a) => ({ ...a, [item.refId]: { ...atual, erro: true } }));
    }
  }

  async function abrirEscrita(item: ItemDoFeed) {
    setEscrevendoEm(item.refId);
    setTexto('');
    if (respostasProntas === null) {
      try {
        const r = await chamarApi<{ quickReplies: { body: string }[] }>('/quick-replies', { token });
        setRespostasProntas(r.quickReplies.map((q) => q.body));
      } catch {
        // Sem respostas prontas o campo aparece sozinho; não é erro de tela.
        setRespostasProntas([]);
      }
    }
  }

  async function enviarTexto(item: ItemDoFeed) {
    const corpo = texto.trim();
    if (corpo.length === 0) return;
    setEnviando(true);
    try {
      const resposta = await chamarApi<{ comment: { id: number } }>(
        `/patients/${item.patientId}/meals/${item.refId}/comments`,
        { metodo: 'POST', token, corpo: { body: corpo } },
      );
      setLocal((a) => ({
        ...a,
        [item.refId]: { commentId: resposta.comment.id, emoji: estadoDe(item).emoji },
      }));
      setEscrevendoEm(null);
      setTexto('');
      tato.sucesso();
    } catch {
      setLocal((a) => ({ ...a, [item.refId]: { ...estadoDe(item), erro: true } }));
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) return <Carregando texto={t('feed.carregando')} />;

  const itens = dados?.items ?? [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {t('feed.titulo')}
          </Txt>
          <BotaoDeAjustes
            rotulo={t('ajustes.abrir')}
            onPress={() => router.push('/(nutricionista)/ajustes')}
          />
        </Linha>
        {erro ? <Aviso texto={erro} /> : null}

        {itens.length === 0 ? (
          <Vazio
            icone="pulse-outline"
            titulo={t('feed.nadaAinda')}
            texto={t('feed.textoNadaAinda')}
          />
        ) : (
          <View style={{ gap: espaco.md }}>
            {itens.map((item) => {
              const estado = estadoDe(item);
              const comentado = item.hasComment > 0 || estado.commentId !== null;
              return (
                <Cartao key={`${item.kind}-${item.refId}`} style={{ gap: espaco.sm }}>
                  <Pressable
                    onPress={() => router.push(`/paciente/${item.patientId}/diario`)}
                    accessibilityRole="button"
                    accessibilityLabel={t('feed.abrirDiario', { nome: item.patientName })}
                  >
                    <Linha style={{ gap: espaco.md }}>
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: raio.cheio,
                          backgroundColor: cores.neutroFraco,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name={ICONES[item.kind]} size={18} color={cores.textoFraco} />
                      </View>
                      <View style={{ flex: 1, gap: espaco.hair }}>
                        <Txt tipo="corpoForte" numberOfLines={1}>{item.patientName}</Txt>
                        <Txt tipo="legenda" cor="fraco" numberOfLines={2}>
                          {item.title}
                          {item.detail ? ` — ${item.detail}` : ''}
                        </Txt>
                      </View>
                    </Linha>
                  </Pressable>

                  <Linha style={{ justifyContent: 'space-between' }}>
                    <Txt tipo="legenda" cor="apagado">
                      {quandoFoi(item.createdAt)}
                      {item.kcal !== null ? ` · ${inteiro(item.kcal)} kcal` : ''}
                    </Txt>
                    {item.kind === 'meal' && !comentado ? (
                      <Etiqueta
                        texto={t('feed.semComentario')}
                        cor={cores.aviso}
                        fundo={cores.avisoFraco}
                      />
                    ) : null}
                  </Linha>

                  {/* A linha de ação só existe para refeição: é o que se comenta. */}
                  {item.kind === 'meal' ? (
                    <View style={{ gap: espaco.sm }}>
                      <Linha gap={espaco.sm}>
                        {EMOJIS_DE_REACAO.map(({ emoji, rotulo }) => {
                          const escolhido = estado.emoji === emoji;
                          return (
                            <Pressable
                              key={emoji}
                              onPress={() => void reagir(item, emoji)}
                              accessibilityRole="button"
                              accessibilityState={{ selected: escolhido }}
                              accessibilityLabel={
                                escolhido
                                  ? t('feed.desfazerReacao', { nome: item.patientName })
                                  : t('feed.reagir', { rotulo, nome: item.patientName })
                              }
                              style={({ pressed }) => ({
                                width: toque.minimo,
                                height: toque.minimo,
                                borderRadius: raio.cheio,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: escolhido ? cores.principalFraco : 'transparent',
                                borderWidth: escolhido ? 1 : 0,
                                borderColor: cores.principal,
                                opacity: pressed ? 0.6 : 1,
                              })}
                            >
                              <Txt tipo="secao">{emoji}</Txt>
                            </Pressable>
                          );
                        })}
                        <View style={{ flex: 1 }} />
                        <Button
                          titulo={t('feed.escrever')}
                          variante="texto"
                          icone="create-outline"
                          onPress={() => void abrirEscrita(item)}
                        />
                      </Linha>

                      {estado.erro ? <Aviso texto={t('feed.naoEnviou')} /> : null}

                      {escrevendoEm === item.refId ? (
                        <View style={{ gap: espaco.sm }}>
                          {respostasProntas && respostasProntas.length > 0 ? (
                            <View
                              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm }}
                            >
                              {respostasProntas.map((resposta) => (
                                <Chip
                                  key={resposta}
                                  texto={resposta}
                                  onPress={() => setTexto(resposta)}
                                />
                              ))}
                            </View>
                          ) : null}
                          <Campo
                            rotulo={t('feed.escrever')}
                            valor={texto}
                            onChange={setTexto}
                            dica={t('feed.dicaDoCampo')}
                            multiline
                          />
                          <Linha gap={espaco.sm}>
                            <Button
                              titulo={t('feed.enviar')}
                              onPress={() => void enviarTexto(item)}
                              carregando={enviando}
                              desabilitado={texto.trim().length === 0}
                            />
                            <Button
                              titulo={t('feed.cancelar')}
                              variante="texto"
                              onPress={() => setEscrevendoEm(null)}
                            />
                          </Linha>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </Cartao>
              );
            })}
          </View>
        )}
      </Tela>
    </SafeAreaView>
  );
}
