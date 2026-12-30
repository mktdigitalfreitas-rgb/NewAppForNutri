import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { RefeicaoDoPlano, TarefaDaRotina } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Etiqueta, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecursoComCache } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { dataHoraCurta, inteiro, nomeDoDiaDaSemana } from '@/formato';
import { t } from '@/i18n';
import { BotaoDeAjustes } from '@/ui';
import { espaco, useCores } from '@/tema';

interface Resposta {
  meals: RefeicaoDoPlano[];
  routine: TarefaDaRotina[];
}

/** Acima disto, a tarja de desatualizado fica mais visível (spec 02). */
const HORAS_ATE_FICAR_VELHO = 24;

/**
 * "Meu plano": o plano completo, não só o de hoje.
 *
 * Fica GUARDADO NO APARELHO (spec 02, PRD §2.3-1b). O lugar em que o plano é
 * mais necessário — o restaurante, o metrô, a fila do mercado — é justamente
 * onde a internet falha. A tela mostra primeiro o que está guardado e busca a
 * versão nova em paralelo; sem rede, fica o conteúdo com uma tarja dizendo de
 * quando ele é. Sumir com o plano é o defeito que isto conserta, então nunca
 * há expiração silenciosa: a tarja é a proteção, não o apagamento.
 *
 * As refeições sem dia da semana valem todos os dias, e as que têm um dia
 * aparecem com a etiqueta dele.
 */
export default function Plano() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const buscar = useCallback(() => chamarApi<Resposta>('/me/plan', { token }), [token]);
  const { dados, origem, guardadoEm, erro, semRede, carregando, atualizando, recarregar } =
    useRecursoComCache<Resposta>('plano.cache', buscar);

  // Só há indicador de carregamento quando NÃO há nada para mostrar.
  if (carregando && !dados) return <Carregando />;

  const horasDeIdade =
    guardadoEm ? (Date.now() - new Date(guardadoEm).getTime()) / 3_600_000 : null;
  const mostrandoCache = origem === 'cache' && semRede;
  const velho = horasDeIdade !== null && horasDeIdade >= HORAS_ATE_FICAR_VELHO;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        {/*
          A Conversa saiu da barra de abas (Rodada 7) e está aqui, no
          cabeçalho de toda tela de destino, com ponto quando há mensagem
          nova. Ver `src/funcionalidades/conversa/botao-de-conversa.tsx`.
        */}
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {t('plano.titulo')}
          </Txt>
          <BotaoDeAjustes
            rotulo={t('ajustes.abrir')}
            onPress={() => router.push('/(paciente)/ajustes')}
          />
        </Linha>

        {mostrandoCache && guardadoEm ? (
          <Aviso
            texto={t(velho ? 'plano.offlineAntigo' : 'plano.offlineRecente', {
              data: dataHoraCurta(guardadoEm),
            })}
            tipo="atencao"
          />
        ) : null}
        {/* Erro que não é falta de rede, e sem nada guardado para mostrar. */}
        {erro && !mostrandoCache && !dados ? <Aviso texto={erro} /> : null}

        {!dados ? (
          <Vazio
            icone="cloud-offline-outline"
            titulo={t('plano.semCacheOffline')}
            texto={t('plano.textoSemCacheOffline')}
            acao={{ titulo: t('comum.tentarDeNovo'), onPress: recarregar }}
          />
        ) : dados.meals.length === 0 ? (
          <Vazio
            icone="restaurant-outline"
            titulo={t('plano.naoMontado')}
            texto={t('plano.textoNaoMontado')}
          />
        ) : (
          <View style={{ gap: espaco.md }}>
            {dados.meals.map((refeicao) => (
              <Cartao key={refeicao.id} style={{ gap: espaco.sm }}>
                <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: espaco.hair }}>
                    <Linha gap={espaco.sm}>
                      <Txt tipo="corpoForte">{refeicao.name}</Txt>
                      {refeicao.time ? (
                        <Txt tipo="legenda" cor="apagado">{refeicao.time}</Txt>
                      ) : null}
                    </Linha>
                    {refeicao.kcal != null ? (
                      <Txt tipo="legenda" cor="apagado">
                        {t('plano.kcalPrevistas', { kcal: inteiro(refeicao.kcal) })}
                      </Txt>
                    ) : null}
                  </View>
                  {refeicao.weekday != null ? (
                    <Etiqueta
                      texto={nomeDoDiaDaSemana(refeicao.weekday)}
                      cor={cores.principal}
                      fundo={cores.principalFraco}
                    />
                  ) : null}
                </Linha>

                {refeicao.description ? <Txt cor="fraco">{refeicao.description}</Txt> : null}

                {refeicao.substitutions ? (
                  <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
                    <Ionicons
                      name="swap-horizontal"
                      size={16}
                      color={cores.textoApagado}
                      style={{ marginTop: espaco.hair }}
                    />
                    <View style={{ flex: 1, gap: espaco.hair }}>
                      <Txt tipo="legenda" cor="apagado">{t('plano.podeTrocarPor')}</Txt>
                      <Txt tipo="legenda" cor="fraco">{refeicao.substitutions}</Txt>
                    </View>
                  </Linha>
                ) : null}
              </Cartao>
            ))}
          </View>
        )}

        {dados && dados.routine.length > 0 ? (
          <View style={{ gap: espaco.md }}>
            <Txt tipo="secao">{t('plano.rotinaCombinada')}</Txt>
            {dados.routine.map((tarefa) => (
              <Cartao key={tarefa.id}>
                <Linha style={{ justifyContent: 'space-between' }}>
                  <Txt tipo="corpo">{tarefa.label}</Txt>
                  {tarefa.target != null ? (
                    <Txt tipo="legenda" cor="apagado">
                      {inteiro(tarefa.target)} {tarefa.unit ?? ''}
                    </Txt>
                  ) : null}
                </Linha>
              </Cartao>
            ))}
          </View>
        ) : null}

        <Botao titulo={t('plano.atualizar')} onPress={recarregar} variante="texto" />
      </Tela>
    </SafeAreaView>
  );
}
