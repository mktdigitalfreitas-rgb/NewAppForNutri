import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import {
  Aviso,
  Botao,
  Carregando,
  Cartao,
  Linha,
  Separador,
  Tela,
  Txt,
} from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { ACOES, motivoEmPalavras, type Resumo } from '@/funcionalidades/carteira/resumo';
import { dataCurta, hoje, somarDias } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * O resumo semanal da carteira (spec 08).
 *
 * Três blocos, nesta ordem: quem precisa de você (com o MOTIVO e a AÇÃO ao
 * lado de cada nome), quem está indo bem (só nomes, para render um recado
 * positivo) e os números da semana.
 *
 * O que esta tela não é, e o código mostra: não há posição, nota, pontuação,
 * percentual por paciente, "melhor" ou "pior". A ordem é de urgência de
 * cuidado, e o cabeçalho diz isso em palavras — uma lista ordenada de
 * pacientes é um placar a um passo de distância, e esse passo não se dá.
 */
export default function ResumoDaSemana() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const [semana, setSemana] = useState<string | null>(null);

  const buscar = useCallback(
    () =>
      chamarApi<{ digest: Resumo }>(
        semana ? `/digests/latest?week=${semana}` : '/digests/latest',
        { token },
      ),
    [token, semana],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  if (carregando) return <Carregando texto={t('resumoDaCarteira.carregando')} />;

  const resumo = dados?.digest;
  const numeros = resumo?.numbers;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Botao
          titulo={t('comum.voltar')}
          variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <View style={{ gap: espaco.xs }}>
          <Txt tipo="titulo">{t('resumoDaCarteira.titulo')}</Txt>
          <Txt cor="fraco">{t('resumoDaCarteira.subtitulo')}</Txt>
          {resumo ? (
            <Txt tipo="legenda" cor="apagado">
              {t('resumoDaCarteira.periodo', {
                de: dataCurta(resumo.weekStart),
                ate: dataCurta(resumo.weekEnd),
              })}
            </Txt>
          ) : null}
        </View>

        {erro ? <Aviso texto={erro} /> : null}

        {/* Navegação entre semanas: o resumo de quatro semanas atrás abre. */}
        <Linha style={{ justifyContent: 'space-between' }}>
          <Botao
            titulo={t('resumoDaCarteira.semanaAnterior')}
            variante="texto"
            icone="chevron-back"
            onPress={() => setSemana(somarDias(resumo?.weekStart ?? hoje(), -7))}
          />
          {resumo && resumo.weekEnd < hoje() ? (
            <Botao
              titulo={t('resumoDaCarteira.semanaSeguinte')}
              variante="texto"
              onPress={() => setSemana(somarDias(resumo.weekStart, 7))}
            />
          ) : null}
        </Linha>

        {resumo?.firstWeek ? (
          <Txt tipo="legenda" cor="fraco">{t('resumoDaCarteira.primeiraSemana')}</Txt>
        ) : null}

        {/* 1. Quem precisa de você — com motivo e ação, nunca só o nome. */}
        {!resumo?.firstWeek ? (
          <Cartao style={{ gap: espaco.md }}>
            <Txt tipo="secao">{t('resumoDaCarteira.precisamDeAtencao')}</Txt>
            {(resumo?.needsAttention ?? []).length === 0 ? (
              <Txt cor="fraco">{t('resumoDaCarteira.ninguemPrecisando')}</Txt>
            ) : (
              (resumo?.needsAttention ?? []).map((item) => (
                <View key={`${item.patientId}-${item.reason}`} style={{ gap: espaco.xs }}>
                  <Pressable
                    onPress={() => router.push(`/paciente/${item.patientId}` as never)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name}: ${motivoEmPalavras(item)}`}
                  >
                    <Txt tipo="corpoForte">{item.name}</Txt>
                    <Txt tipo="legenda" cor="fraco">{motivoEmPalavras(item)}</Txt>
                  </Pressable>
                  <Botao
                    titulo={t(ACOES[item.action].rotulo)}
                    variante="texto"
                    onPress={() =>
                      router.push(ACOES[item.action].destino(item.patientId) as never)
                    }
                    style={{ alignSelf: 'flex-start' }}
                  />
                  <Separador />
                </View>
              ))
            )}
          </Cartao>
        ) : null}

        {/* 2. Indo bem — só nomes, para um recado de reconhecimento. */}
        {!resumo?.firstWeek ? (
          <Cartao style={{ gap: espaco.sm }}>
            <Txt tipo="secao">{t('resumoDaCarteira.indoBem')}</Txt>
            <Txt tipo="legenda" cor="fraco">{t('resumoDaCarteira.indoBemAjuda')}</Txt>
            {(resumo?.doingWell ?? []).length === 0 ? (
              <Txt tipo="legenda" cor="apagado">{t('resumoDaCarteira.semIndoBem')}</Txt>
            ) : (
              (resumo?.doingWell ?? []).map((pessoa) => (
                <Pressable
                  key={pessoa.patientId}
                  onPress={() => router.push(`/paciente/${pessoa.patientId}/conversa` as never)}
                  accessibilityRole="button"
                  accessibilityLabel={pessoa.name}
                >
                  <Linha gap={espaco.sm}>
                    <Ionicons name="chatbubble-outline" size={16} color={cores.textoApagado} />
                    <Txt>{pessoa.name}</Txt>
                  </Linha>
                </Pressable>
              ))
            )}
          </Cartao>
        ) : null}

        {/* 3. Números da semana — da carteira, nunca por pessoa. */}
        <Cartao style={{ gap: espaco.sm }}>
          <Txt tipo="secao">{t('resumoDaCarteira.numeros')}</Txt>
          {numeros ? (
            <View style={{ gap: espaco.xs }}>
              {[
                [numeros.activePatients, t('resumoDaCarteira.pacientesAtivos')],
                [numeros.patientsWithRecords, t('resumoDaCarteira.comRegistro')],
                [numeros.recordsReceived, t('resumoDaCarteira.registrosRecebidos')],
                [numeros.responsesGiven, t('resumoDaCarteira.retornosDados')],
                [numeros.photoAnalyses, t('resumoDaCarteira.analisesDeFoto')],
              ].map(([valor, rotulo]) => (
                <Linha key={String(rotulo)} style={{ justifyContent: 'space-between' }}>
                  <Txt cor="fraco">{rotulo}</Txt>
                  <Txt tipo="corpoForte">{valor}</Txt>
                </Linha>
              ))}
            </View>
          ) : null}
        </Cartao>
      </Tela>
    </SafeAreaView>
  );
}
