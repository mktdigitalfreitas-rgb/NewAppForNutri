import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { DiaDeAderencia, Marco, Medida, Peso } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Campo,
  Carregando,
  Cartao,
  Linha,
  Separador,
  Tela,
  Txt,
  Vazio,
} from '@/componentes/base';
import { CalendarioDeAderencia, GraficoDePeso } from '@/componentes/grafico';
import { SegmentoDaCasa } from '@/funcionalidades/diario/segmento-da-casa';
import { FaixaDeMarcos } from '@/funcionalidades/marcos/cartao-marco';
import { leituraDePeso, variacaoDaTendencia } from '@/funcionalidades/peso/tendencia';
import { useRecurso } from '@/estado/recurso';
import {
  AvisoDeRemocao,
  useRemocaoComRecibo,
} from '@/funcionalidades/remocoes/usar-remocao';
import { useToken } from '@/estado/sessao';
import {
  dataCurta,
  dataRelativa,
  diaDaSemana,
  hoje,
  nomeDoDiaDaSemana,
  numero,
  plural,
  variacao,
} from '@/formato';
import { t, tn } from '@/i18n';
import { aparenciaDaAderencia, espaco, useCores } from '@/tema';
import { AdherenceStrip, BotaoDeAjustes } from '@/ui';

interface Resposta {
  from: string;
  to: string;
  adherence: DiaDeAderencia[];
  /** Dias seguidos: informação secundária, sem cor de alerta (spec 04). */
  streak?: number;
  /** Ausente quando a chave de marcos está desligada. */
  milestones?: { conquistados: Marco[]; proximo: string | null };
  /** Ausentes quando a chave de peso está desligada. */
  weights?: Peso[];
  targetWeightKg?: number | null;
  measurements?: Medida[];
}

/**
 * Progresso: aderência do mês, peso e medidas.
 *
 * As seções de peso e de medidas só existem quando a API as manda, o que
 * depende das chaves daquele paciente. Para quem o nutricionista decidiu
 * poupar da balança, não há gráfico de peso nem campo para registrar — e não
 * há aviso dizendo que foi desativado, porque isso também é falar de peso.
 */
export default function Progresso() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const ate = hoje();
  const buscar = useCallback(
    () => chamarApi<Resposta>(`/me/progress?days=30&to=${ate}`, { token }),
    [token, ate],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const remocao = useRemocaoComRecibo(token);
  const [mesAberto, setMesAberto] = useState(false);
  const [peso, setPeso] = useState('');
  const [salvandoPeso, setSalvandoPeso] = useState(false);
  const [erroDoPeso, setErroDoPeso] = useState<string | null>(null);

  async function registrarPeso() {
    const valor = Number(peso.replace(',', '.'));
    if (!Number.isFinite(valor) || valor < 20 || valor > 400) {
      setErroDoPeso(t('progresso.pesoInvalido'));
      return;
    }
    setSalvandoPeso(true);
    setErroDoPeso(null);
    try {
      await chamarApi('/me/weight', {
        metodo: 'POST',
        token,
        // A data é a do APARELHO: o dia é o do paciente.
        corpo: { date: hoje(), weightKg: valor },
      });
      setPeso('');
      await recarregar();
    } catch (e) {
      setErroDoPeso(mensagemDoErro(e));
    } finally {
      setSalvandoPeso(false);
    }
  }

  if (carregando) return <Carregando />;

  const pesos = dados?.weights ?? [];
  const leitura = leituraDePeso(pesos);
  const variacao7 = variacaoDaTendencia(pesos, 7);
  const variacao30 = variacaoDaTendencia(pesos, 30);
  const comRegistro = (dados?.adherence ?? []).filter((d) => d.hasAnyRecord).length;
  /*
    A FAIXA DE 14 DIAS no lugar da grade do mês (design, Rodada 5).

    Trinta quadrados, muitos deles "fora do plano", são um mural de culpa — e
    a doutrina do projeto inteiro é contra isso. Duas semanas mostram ritmo,
    que é o que a pessoa e a nutricionista precisam ver. O mês não sumiu:
    ficou atrás de um toque, para quem quiser.
  */
  const ultimos14 = (dados?.adherence ?? []).slice(-14);
  const comRegistro14 = ultimos14.filter((d) => d.hasAnyRecord).length;
  const faixa = ultimos14.map((d) => ({
    chave: d.date,
    estado: d.state,
    inicial: nomeDoDiaDaSemana(diaDaSemana(d.date), 'curto').slice(0, 1).toUpperCase(),
    rotulo: `${dataCurta(d.date)}: ${aparenciaDaAderencia(d.state, cores).rotulo.toLowerCase()}`,
    hoje: d.date === ate,
  }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      {/* O "Desfazer" da pesagem removida. Fica acima de tudo, no topo. */}
      <AvisoDeRemocao
        estado={remocao}
        aoDesfazer={(recibo) => void remocao.desfazer(recibo, recarregar)}
      />
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        {/*
          O cabeçalho da casa (Rodada 7): o título, o botão de Conversa — que
          saiu da barra de abas — e, logo abaixo, o segmento que troca entre as
          duas faces da mesma casa, Diário e Evolução.
        */}
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {t('progresso.titulo')}
          </Txt>
          <BotaoDeAjustes
            rotulo={t('ajustes.abrir')}
            onPress={() => router.push('/(paciente)/ajustes')}
          />
        </Linha>
        <SegmentoDaCasa face="evolucao" />
        {erro ? <Aviso texto={erro} /> : null}

        {/* Aderência: a faixa de 14 dias, e o mês atrás de um toque */}
        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('progresso.ultimas2Semanas')}</Txt>
          <Txt tipo="legenda" cor="fraco">
            {t('progresso.diasComRegistro14', { dias: plural(comRegistro14, 'dia') })}
          </Txt>
          <AdherenceStrip dias={faixa} />
          <Botao
            titulo={mesAberto ? t('progresso.esconderOMes') : t('progresso.verOMes')}
            variante="texto"
            onPress={() => setMesAberto((antes) => !antes)}
          />
          {mesAberto ? (
            <>
              <Txt tipo="legenda" cor="fraco">
                {t('progresso.diasComRegistro', { dias: plural(comRegistro, 'dia') })}
              </Txt>
              <CalendarioDeAderencia dias={dados?.adherence ?? []} />
            </>
          ) : null}
          {/*
            Os dias seguidos, em corpo de legenda e sem cor de alerta: a
            contagem interrompida não é um problema a ser anunciado (spec 04).
          */}
          {dados?.streak ? (
            <Txt tipo="legenda" cor="apagado">{tn('hoje.diasSeguidos', dados.streak)}</Txt>
          ) : null}
        </Cartao>

        {/* O que já foi construído, e no máximo um próximo marco (spec 04). */}
        {dados?.milestones ? (
          <FaixaDeMarcos
            conquistados={dados.milestones.conquistados}
            proximo={dados.milestones.proximo}
          />
        ) : null}

        {/* Peso — a seção inteira depende da chave */}
        {dados?.weights !== undefined ? (
          <Cartao style={{ gap: espaco.lg }}>
            <Txt tipo="secao">{t('progresso.peso')}</Txt>

            {pesos.length === 0 ? (
              <Txt cor="fraco">{t('progresso.semPeso')}</Txt>
            ) : (
              <>
                {/*
                  A leitura principal é a TENDÊNCIA (spec 09). O peso cru não
                  some: fica logo abaixo, em corpo menor, com a data. Quem
                  comeu sal ontem vê o pico no pontinho do gráfico, não no
                  número grande da tela.
                */}
                {leitura.estado === 'pronta' && leitura.tendenciaKg != null ? (
                  <View style={{ gap: 2 }}>
                    <Txt tipo="numero">{numero(leitura.tendenciaKg, 1)} kg</Txt>
                    <Txt tipo="legenda" cor="apagado">{t('progresso.tendencia')}</Txt>
                    {leitura.ultimoPesoKg != null && leitura.ultimaData ? (
                      <Txt tipo="legenda" cor="fraco">
                        {t('progresso.pesoEm', {
                          data: dataCurta(leitura.ultimaData),
                          valor: numero(leitura.ultimoPesoKg, 1),
                        })}
                      </Txt>
                    ) : null}
                  </View>
                ) : (
                  <View style={{ gap: espaco.xs }}>
                    {leitura.ultimoPesoKg != null ? (
                      <Txt tipo="numero">{numero(leitura.ultimoPesoKg, 1)} kg</Txt>
                    ) : null}
                    <Txt tipo="legenda" cor="fraco">
                      {t('progresso.tendenciaCalculando')}
                    </Txt>
                  </View>
                )}

                <GraficoDePeso pesos={pesos} meta={dados.targetWeightKg ?? null} />

                {/*
                  Variação da tendência, só o número com sinal: sem
                  percentual, sem seta e sem cor de julgamento (spec 09).
                */}
                {variacao7 != null || variacao30 != null ? (
                  <Linha gap={espaco.xl}>
                    {variacao7 != null ? (
                      <View style={{ gap: 2 }}>
                        <Txt tipo="corpoForte">{variacao(variacao7)}</Txt>
                        <Txt tipo="legenda" cor="apagado">{t('progresso.tendencia7')}</Txt>
                      </View>
                    ) : null}
                    {variacao30 != null ? (
                      <View style={{ gap: 2 }}>
                        <Txt tipo="corpoForte">{variacao(variacao30)}</Txt>
                        <Txt tipo="legenda" cor="apagado">{t('progresso.tendencia30')}</Txt>
                      </View>
                    ) : null}
                  </Linha>
                ) : null}

                {leitura.estado === 'pronta' ? (
                  <View style={{ gap: 2 }}>
                    <Txt tipo="corpoForte">{t('progresso.porQueTendencia')}</Txt>
                    <Txt tipo="legenda" cor="fraco">{t('progresso.porQueTendenciaTexto')}</Txt>
                  </View>
                ) : null}
              </>
            )}

            <Separador />
            {erroDoPeso ? <Aviso texto={erroDoPeso} /> : null}
            <Campo
              rotulo={t('progresso.registrarPesoDeHoje')}
              valor={peso}
              onChange={setPeso}
              dica="72,4"
              keyboardType="decimal-pad"
              ajuda={t('progresso.ajudaPeso')}
            />
            <Botao
              titulo={t('progresso.salvarPeso')}
              onPress={registrarPeso}
              carregando={salvandoPeso}
              desabilitado={peso.trim().length === 0}
            />

            {/*
              Remover a pesagem: `DELETE /me/weights/:date`.

              Ela sai pela DATA e não por um id, porque é assim que a pessoa
              pensa nela ("a de terça estava errada, subi na balança vestido")
              e porque só existe uma por dia. A remoção não é definitiva: o
              aviso no topo traz de volta, e "Removidos recentemente" guarda a
              porta por 72 horas. Por isso aqui não há caixa de confirmação —
              duas perguntas para uma ação reversível é uma a mais.
            */}
            {leitura.ultimaData ? (
              <Botao
                titulo={t('removidos.removerPesagem', {
                  data: dataCurta(leitura.ultimaData),
                })}
                variante="texto"
                icone="trash-outline"
                carregando={remocao.ocupado}
                onPress={() =>
                  void remocao.remover(`/me/weights/${leitura.ultimaData}`, recarregar)
                }
              />
            ) : null}
            <Botao
              titulo={t('removidos.abrir')}
              variante="texto"
              icone="time-outline"
              onPress={() => router.push('/(paciente)/removidos')}
            />
          </Cartao>
        ) : null}

        {/* Medidas — idem */}
        {dados?.measurements !== undefined ? (
          <Cartao style={{ gap: espaco.md }}>
            <Linha style={{ justifyContent: 'space-between' }}>
              <Txt tipo="secao">{t('progresso.medidas')}</Txt>
              <Botao
                titulo={t('progresso.registrar')}
                variante="texto"
                onPress={() => router.push('/(paciente)/medidas')}
              />
            </Linha>
            {dados.measurements.length === 0 ? (
              <Txt cor="fraco">{t('progresso.semMedidas')}</Txt>
            ) : (
              [...dados.measurements]
                .reverse()
                .slice(0, 5)
                .map((medida) => (
                  <View key={medida.id} style={{ gap: 2 }}>
                    <Txt tipo="corpoForte">{dataRelativa(medida.date)}</Txt>
                    <Txt tipo="legenda" cor="fraco">
                      {[
                        medida.waist_cm != null ? `cintura ${numero(medida.waist_cm, 1)} cm` : null,
                        medida.hip_cm != null ? `quadril ${numero(medida.hip_cm, 1)} cm` : null,
                        medida.arm_cm != null ? `braço ${numero(medida.arm_cm, 1)} cm` : null,
                        medida.chest_cm != null ? `peito ${numero(medida.chest_cm, 1)} cm` : null,
                        medida.thigh_cm != null ? `coxa ${numero(medida.thigh_cm, 1)} cm` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Txt>
                    {medida.notes ? (
                      <Txt tipo="legenda" cor="apagado">{medida.notes}</Txt>
                    ) : null}
                  </View>
                ))
            )}
          </Cartao>
        ) : null}

        {dados?.weights === undefined && dados?.measurements === undefined ? (
          <Vazio
            icone="trending-up-outline"
            titulo={t('progresso.semNumerosTitulo')}
            texto={t('progresso.semNumerosTexto')}
          />
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}
