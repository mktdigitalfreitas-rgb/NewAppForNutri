import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { Refeicao } from '@/api/tipos';
import { Aviso, Botao, Carregando, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { CartaoDeRefeicaoRegistrada } from '@/funcionalidades/diario/cartao-refeicao-registrada';
import { SegmentoDaCasa } from '@/funcionalidades/diario/segmento-da-casa';
import { useExigeChave } from '@/funcionalidades/conta/chave-obrigatoria';
import { useRecurso } from '@/estado/recurso';
import {
  AvisoDeRemocao,
  useRemocaoComRecibo,
} from '@/funcionalidades/remocoes/usar-remocao';
import { useSessao, useToken } from '@/estado/sessao';
import { dataRelativa, somarDias, hoje } from '@/formato';
import { t } from '@/i18n';
import { BotaoDeAjustes } from '@/ui';
import { espaco, raio, useCores } from '@/tema';

interface Resposta {
  from: string;
  to: string;
  meals: Refeicao[];
}

/**
 * O diário: o que foi registrado, agrupado por dia.
 *
 * Cada refeição é um `MealCard` do design system, montado pelo invólucro
 * `CartaoDeRefeicaoRegistrada` — que é quem resolve a foto autenticada
 * (`/photos/:arquivo` exige sessão: o endereço não é público) e o interruptor
 * de calorias. Os comentários continuam aqui, logo abaixo do cartão, porque
 * são conversa entre as duas pessoas e não parte da refeição.
 */
export default function Diario() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  // Com o diário desligado não há esta tela: antes quem a fechava era o
  // `href: null` da aba, que sumiu junto com a barra antiga.
  useExigeChave(useSessao().chaves?.diaryEnabled, '/(paciente)/progresso');

  const ate = hoje();
  const de = somarDias(ate, -29);

  const buscar = useCallback(
    () => chamarApi<Resposta>(`/me/diary?from=${de}&to=${ate}`, { token }),
    [token, de, ate],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);
  const remocao = useRemocaoComRecibo(token);

  const porDia = useMemo(() => {
    const mapa = new Map<string, Refeicao[]>();
    for (const refeicao of dados?.meals ?? []) {
      const lista = mapa.get(refeicao.date) ?? [];
      lista.push(refeicao);
      mapa.set(refeicao.date, lista);
    }
    return [...mapa.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [dados]);

  // A exibição de calorias é um interruptor por paciente (PRD §8, critério
  // 10). O diário não busca os ajustes: quando está desligado, a API devolve
  // as refeições SEM `kcal` — é esse o sinal que a tela lê.
  const mostrarCalorias = (dados?.meals ?? []).some((refeicao) => refeicao.kcal !== undefined);

  if (carregando) return <Carregando />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      {/*
        O "Desfazer" da refeição removida. O aviso fica no topo e NÃO some
        sozinho enquanto houver o que trazer de volta: um desfazer de três
        segundos não existe para quem lê devagar.
      */}
      <AvisoDeRemocao
        estado={remocao}
        aoDesfazer={(recibo) => void remocao.desfazer(recibo, recarregar)}
      />
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        {/*
          O cabeçalho da casa (Rodada 7): o Diário é uma das duas faces de
          "Progresso" na barra de navegação, e o segmento abaixo é a porta
          entre elas. O botão de Conversa está aqui pelo mesmo motivo que está
          nas outras telas de destino: ela saiu da barra de abas.
        */}
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {t('diario.titulo')}
          </Txt>
          <Linha gap={espaco.sm}>
            <Botao
              titulo={t('diario.registrar')}
              icone="add"
              onPress={() => router.push('/(paciente)/registrar')}
            />
            <BotaoDeAjustes
            rotulo={t('ajustes.abrir')}
            onPress={() => router.push('/(paciente)/ajustes')}
          />
          </Linha>
        </Linha>
        <SegmentoDaCasa face="diario" />

        {erro ? <Aviso texto={erro} /> : null}

        {porDia.length === 0 ? (
          <Vazio
            icone="book-outline"
            titulo={t('diario.nadaRegistrado')}
            texto={t('diario.textoNadaRegistrado')}
            acao={{ titulo: t('diario.registrarAgora'), onPress: () => router.push('/(paciente)/registrar') }}
          />
        ) : (
          porDia.map(([data, refeicoes]) => (
            <View key={data} style={{ gap: espaco.md }}>
              <Txt tipo="secao">{dataRelativa(data)}</Txt>
              {refeicoes.map((refeicao) => (
                <CartaoDeRefeicaoRegistrada
                  key={refeicao.id}
                  refeicao={refeicao}
                  token={token}
                  mostrarCalorias={mostrarCalorias}
                >
                  {refeicao.comments.length > 0 ? (
                    <View style={{ gap: espaco.sm }}>
                      {refeicao.comments.map((comentario) => (
                        <Linha
                          key={comentario.id}
                          gap={espaco.sm}
                          style={{
                            backgroundColor:
                              comentario.authorRole === 'nutritionist'
                                ? cores.principalFraco
                                : cores.neutroFraco,
                            borderRadius: raio.sm,
                            padding: espaco.sm,
                            alignItems: 'flex-start',
                          }}
                        >
                          <Txt>{comentario.emoji ?? '💬'}</Txt>
                          <View style={{ flex: 1, gap: 2 }}>
                            {comentario.body ? (
                              <Txt tipo="legenda">{comentario.body}</Txt>
                            ) : null}
                            <Txt tipo="legenda" cor="apagado">
                              {comentario.authorRole === 'nutritionist'
                                ? t('diario.doSeuNutricionista')
                                : t('diario.voce')}
                            </Txt>
                          </View>
                        </Linha>
                      ))}
                    </View>
                  ) : null}
                  {/*
                    Remover a refeição. `DELETE /me/meals/:id` devolve o
                    recibo, e é ele que sustenta o "Desfazer" do aviso lá em
                    cima — a rota existia e nenhuma tela a chamava.
                  */}
                  <Botao
                    titulo={t('removidos.removerRefeicao')}
                    variante="texto"
                    icone="trash-outline"
                    carregando={remocao.ocupado}
                    onPress={() =>
                      void remocao.remover(`/me/meals/${refeicao.id}`, recarregar)
                    }
                  />
                </CartaoDeRefeicaoRegistrada>
              ))}
            </View>
          ))
        )}

        <Botao
          titulo={t('removidos.abrir')}
          variante="texto"
          icone="time-outline"
          onPress={() => router.push('/(paciente)/removidos')}
        />
      </Tela>
    </SafeAreaView>
  );
}
