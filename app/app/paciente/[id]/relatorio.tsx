import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { Relatorio } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Cartao,
  Carregando,
  EtiquetaDeAderencia,
  Linha,
  Tela,
  Txt,
} from '@/componentes/base';
import { CalendarioDeAderencia } from '@/componentes/grafico';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { dataCurta, inteiro, numero, plural, variacao } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

/**
 * O resumo de consulta.
 *
 * Uma tela só, para abrir com a pessoa na frente: o que aconteceu no
 * período, sem navegar por cinco telas. Os alimentos mais registrados estão
 * aqui porque dão uma conversa concreta — "você almoçou arroz e frango 18
 * vezes" rende mais que "67% de aderência".
 */
export default function ResumoDeConsulta() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [dias, setDias] = useState(30);

  const buscar = useCallback(
    () => chamarApi<Relatorio>(`/patients/${id}/report?days=${dias}`, { token }),
    [token, id, dias],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  if (carregando) return <Carregando texto="Montando o resumo…" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Botao titulo="Ficha" variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <View style={{ gap: 2 }}>
          <Txt tipo="titulo">Resumo de consulta</Txt>
          {dados ? (
            <Txt tipo="legenda" cor="apagado">
              {dados.patient.name} · {dataCurta(dados.period.from)} a {dataCurta(dados.period.to)}
            </Txt>
          ) : null}
        </View>

        {erro ? <Aviso texto={erro} /> : null}

        <Linha style={{ gap: espaco.sm }}>
          {[15, 30, 90].map((opcao) => (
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
                {opcao} dias
              </Txt>
            </Pressable>
          ))}
        </Linha>

        {dados ? (
          <>
            <Cartao style={{ gap: espaco.md }}>
              <Linha style={{ justifyContent: 'space-between' }}>
                <Txt tipo="secao">Aderência</Txt>
                <EtiquetaDeAderencia estado={dados.adherence.state} />
              </Linha>
              <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">no período</Txt>
                  <Txt tipo="numero">
                    {dados.adherence.rate === null ? '—' : `${dados.adherence.rate}%`}
                  </Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">refeições registradas</Txt>
                  <Txt tipo="numero">{dados.mealsLogged}</Txt>
                </View>
              </Linha>
              <CalendarioDeAderencia dias={dados.adherence.days} />
            </Cartao>

            <Cartao style={{ gap: espaco.md }}>
              <Txt tipo="secao">Energia</Txt>
              <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">média por dia registrado</Txt>
                  <Txt tipo="secao">
                    {dados.averageKcal === null ? '—' : `${inteiro(dados.averageKcal)} kcal`}
                  </Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">meta</Txt>
                  <Txt tipo="secao">
                    {dados.kcalGoal === null ? '—' : `${inteiro(dados.kcalGoal)} kcal`}
                  </Txt>
                </View>
              </Linha>
              {dados.averageKcal !== null && dados.kcalGoal !== null ? (
                <Txt tipo="legenda" cor="fraco">
                  {dados.averageKcal > dados.kcalGoal
                    ? `${inteiro(dados.averageKcal - dados.kcalGoal)} kcal acima da meta, na média.`
                    : `${inteiro(dados.kcalGoal - dados.averageKcal)} kcal abaixo da meta, na média.`}
                  {' '}A média conta só os dias com registro — dias em branco não entram como zero.
                </Txt>
              ) : null}
            </Cartao>

            <Cartao style={{ gap: espaco.md }}>
              <Txt tipo="secao">Peso</Txt>
              {dados.weight === null ? (
                <Txt tipo="legenda" cor="apagado">Nenhum peso registrado no período.</Txt>
              ) : (
                <>
                  <Txt tipo="numero">{variacao(dados.weight.deltaKg)}</Txt>
                  <Txt tipo="legenda" cor="fraco">
                    de {numero(dados.weight.firstKg, 1)} kg em {dataCurta(dados.weight.firstDate)}{' '}
                    para {numero(dados.weight.lastKg, 1)} kg em {dataCurta(dados.weight.lastDate)}
                  </Txt>
                </>
              )}
              {dados.lastMeasurement ? (
                <Txt tipo="legenda" cor="apagado">
                  última medida em {dataCurta(dados.lastMeasurement.date)}
                  {dados.lastMeasurement.waist_cm !== null
                    ? ` · cintura ${numero(dados.lastMeasurement.waist_cm, 1)} cm`
                    : ''}
                </Txt>
              ) : null}
            </Cartao>

            {dados.topFoods.length > 0 ? (
              <Cartao style={{ gap: espaco.sm }}>
                <Txt tipo="secao">O que ele mais come</Txt>
                <Txt tipo="legenda" cor="apagado">
                  Contado por quantas refeições trazem o item, no período.
                </Txt>
                {dados.topFoods.map((alimento) => (
                  <Linha key={alimento.name} style={{ justifyContent: 'space-between' }}>
                    <Txt style={{ flex: 1, textTransform: 'capitalize' }} numberOfLines={1}>
                      {alimento.name}
                    </Txt>
                    <Txt tipo="legenda" cor="fraco">
                      {plural(alimento.times, 'vez', 'vezes')}
                    </Txt>
                  </Linha>
                ))}
              </Cartao>
            ) : null}

            <Cartao style={{ gap: espaco.sm }}>
              <Txt tipo="secao">Para a consulta</Txt>
              <Txt tipo="legenda" cor="fraco">
                {dados.adherence.rate === null
                  ? 'Sem dados de aderência: vale perguntar o que travou o registro antes de mudar o plano.'
                  : dados.adherence.rate >= 80
                    ? 'Aderência alta. Dá para apertar o plano ou trabalhar variedade.'
                    : dados.adherence.rate >= 40
                      ? 'Aderência parcial. Vale descobrir QUAL refeição falha — em geral é sempre a mesma.'
                      : 'Aderência baixa. Antes de cobrar, verifique se o plano cabe na rotina dele.'}
              </Txt>
              {dados.patient.privateNotes ? (
                <>
                  <Txt tipo="legenda" cor="apagado">suas anotações privadas</Txt>
                  <Txt tipo="legenda">{dados.patient.privateNotes}</Txt>
                </>
              ) : null}
            </Cartao>
          </>
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}
