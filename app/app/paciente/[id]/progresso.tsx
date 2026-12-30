import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { DiaDeAderencia, Medida, Peso } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Cartao,
  Carregando,
  Linha,
  Tela,
  Txt,
  Vazio,
} from '@/componentes/base';
import { CalendarioDeAderencia, GraficoDePeso } from '@/componentes/grafico';
import { leituraDePeso, variacaoDaTendencia } from '@/funcionalidades/peso/tendencia';
import { useRecurso } from '@/estado/recurso';
import { t, type Chave } from '@/i18n';
import { useToken } from '@/estado/sessao';
import { dataCurta, numero, variacao } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

interface RespostaDoProgresso {
  from: string;
  to: string;
  startWeightKg: number | null;
  targetWeightKg: number | null;
  weights: Peso[];
  measurements: Medida[];
  adherence: DiaDeAderencia[];
}

const MEDIDAS: { campo: keyof Medida; chave: Chave }[] = [
  { campo: 'waist_cm', chave: 'fichaProgresso.cintura' },
  { campo: 'hip_cm', chave: 'fichaProgresso.quadril' },
  { campo: 'arm_cm', chave: 'fichaProgresso.braco' },
  { campo: 'chest_cm', chave: 'fichaProgresso.peito' },
  { campo: 'thigh_cm', chave: 'fichaProgresso.coxa' },
];

export default function ProgressoDoPaciente() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [dias, setDias] = useState(90);

  const buscar = useCallback(
    () => chamarApi<RespostaDoProgresso>(`/patients/${id}/progress?days=${dias}`, { token }),
    [token, id, dias],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  if (carregando) return <Carregando texto={t('fichaProgresso.carregando')} />;

  const pesos = dados?.weights ?? [];
  const primeiro = pesos[0];
  const ultimo = pesos[pesos.length - 1];
  /**
   * A tendência é a MESMA conta do lado do paciente (spec 09), e aqui ela
   * aparece sempre: a chave `show_weight` poupa o paciente de números, não
   * cega quem acompanha.
   */
  const leitura = leituraDePeso(pesos);
  const tendencia7 = variacaoDaTendencia(pesos, 7);
  const tendencia30 = variacaoDaTendencia(pesos, 30);
  const medidas = [...(dados?.measurements ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const ultimaMedida = medidas[0];
  const penultimaMedida = medidas[1];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela comBarraDeAbas={false} atualizando={atualizando} onAtualizar={recarregar}>
        <Botao titulo={t('ficha.voltarParaFicha')} variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">{t('fichaProgresso.titulo')}</Txt>

        {erro ? <Aviso texto={erro} /> : null}

        <Linha style={{ gap: espaco.sm }}>
          {[30, 90, 180].map((opcao) => (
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
                {t('fichaProgresso.nDias', { n: opcao })}
              </Txt>
            </Pressable>
          ))}
        </Linha>

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('fichaProgresso.aderencia')}</Txt>
          {(dados?.adherence ?? []).length === 0 ? (
            <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.semDias')}</Txt>
          ) : (
            <CalendarioDeAderencia dias={dados?.adherence ?? []} />
          )}
        </Cartao>

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('fichaProgresso.peso')}</Txt>
          {pesos.length === 0 ? (
            <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.semPeso')}</Txt>
          ) : (
            <>
              <GraficoDePeso pesos={pesos} meta={dados?.targetWeightKg} />
              {leitura.tendenciaKg != null ? (
                <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                  <View style={{ gap: 2 }}>
                    <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.tendenciaAtual')}</Txt>
                    <Txt tipo="corpoForte">{numero(leitura.tendenciaKg, 1)} kg</Txt>
                  </View>
                  {leitura.ultimoPesoKg != null ? (
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.ultimaPesagem')}</Txt>
                      <Txt tipo="corpoForte">{numero(leitura.ultimoPesoKg, 1)} kg</Txt>
                    </View>
                  ) : null}
                  {tendencia7 != null ? (
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.tendencia7')}</Txt>
                      <Txt tipo="corpoForte">{variacao(tendencia7)}</Txt>
                    </View>
                  ) : null}
                  {tendencia30 != null ? (
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.tendencia30')}</Txt>
                      <Txt tipo="corpoForte">{variacao(tendencia30)}</Txt>
                    </View>
                  ) : null}
                </Linha>
              ) : null}
              {primeiro && ultimo && pesos.length > 1 ? (
                <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                  <View style={{ gap: 2 }}>
                    <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.noPeriodo')}</Txt>
                    <Txt tipo="corpoForte">
                      {variacao(ultimo.weightKg - primeiro.weightKg)}
                    </Txt>
                  </View>
                  {dados?.startWeightKg != null ? (
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.desdeOInicio')}</Txt>
                      <Txt tipo="corpoForte">
                        {variacao(ultimo.weightKg - dados.startWeightKg)}
                      </Txt>
                    </View>
                  ) : null}
                  <View style={{ gap: 2 }}>
                    <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.registros')}</Txt>
                    <Txt tipo="corpoForte">{pesos.length}</Txt>
                  </View>
                </Linha>
              ) : null}
            </>
          )}
        </Cartao>

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('fichaProgresso.medidas')}</Txt>
          {!ultimaMedida ? (
            <Txt tipo="legenda" cor="apagado">{t('fichaProgresso.semMedidas')}</Txt>
          ) : (
            <>
              <Txt tipo="legenda" cor="apagado">
                {t('fichaProgresso.ultimaEm', { data: dataCurta(ultimaMedida.date) })}
                {penultimaMedida
                  ? t('fichaProgresso.comparadoCom', {
                      data: dataCurta(penultimaMedida.date),
                    })
                  : ''}
              </Txt>
              {MEDIDAS.map((medida) => {
                const agora = ultimaMedida[medida.campo];
                if (typeof agora !== 'number') return null;
                const antes = penultimaMedida?.[medida.campo];
                return (
                  <Linha key={String(medida.campo)} style={{ justifyContent: 'space-between' }}>
                    <Txt>{t(medida.chave)}</Txt>
                    <Linha style={{ gap: espaco.sm }}>
                      <Txt tipo="corpoForte">{numero(agora, 1)} cm</Txt>
                      {typeof antes === 'number' && antes !== agora ? (
                        <Txt tipo="legenda" cor="apagado">{variacao(agora - antes, 'cm')}</Txt>
                      ) : null}
                    </Linha>
                  </Linha>
                );
              })}
              {ultimaMedida.notes ? (
                <Txt tipo="legenda" cor="fraco">{ultimaMedida.notes}</Txt>
              ) : null}
            </>
          )}
        </Cartao>

        {pesos.length === 0 && !ultimaMedida && (dados?.adherence ?? []).length === 0 ? (
          <Vazio
            icone="trending-up-outline"
            titulo={t('fichaProgresso.nadaAinda')}
            texto={t('fichaProgresso.textoNadaAinda')}
          />
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}
