import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { chamarApi } from '@/api/cliente';
import type { DiaDeAderencia } from '@/api/tipos';
import { Botao, Cartao, Linha, Txt } from '@/componentes/base';
import { useDepoisDaAbertura } from '@/estado/abertura';
import { useToken } from '@/estado/sessao';
import { dataCurta, diaDaSemana, hoje as hojeNoAparelho, nomeDoDiaDaSemana } from '@/formato';
import { t, tn } from '@/i18n';
import { aparenciaDaAderencia, espaco, useCores } from '@/tema';
import { AdherenceStrip, Skeleton, type DiaDaFaixa } from '@/ui';

interface Resposta {
  adherence: DiaDeAderencia[];
  streak?: number;
}

/**
 * "Sua semana" — a faixa dos sete dias, na coluna de acompanhamento de "Hoje".
 *
 * **Só existe no computador** (quadro `pac` do desenho): é a informação que no
 * celular mora em Progresso, e que na tela larga cabe ao lado do dia. Ver a
 * causa (o que registrei hoje) e o efeito (como foi a semana) na mesma tela é
 * a leitura que o celular não comporta — e no celular ela continua onde
 * estava, sem um pixel a mais.
 *
 * **Por que a busca é daqui e não de `/me/today`.** Acrescentar a semana à
 * resposta de "Hoje" faria TODO celular pagar, em toda abertura, por uma
 * coluna que só o monitor desenha. Aqui o pedido sai depois da marca
 * `primeiro-conteudo` (`useDepoisDaAbertura`), isto é, com o dia já na tela:
 * não entra no caminho da abertura nem do lado largo.
 *
 * Os quatro estados estão tratados: carregando (esqueleto, nunca um buraco),
 * vazio (a frase que diz que ainda não há registro), erro/sem rede (uma linha
 * discreta e um "tentar de novo" — nunca um alarme vermelho por uma faixa
 * secundária) e pronto.
 */
export function CartaoDaSemana() {
  const cores = useCores();
  const token = useToken();
  const podeBuscar = useDepoisDaAbertura();

  const [dados, setDados] = useState<Resposta | null>(null);
  const [erro, setErro] = useState(false);
  const [carregando, setCarregando] = useState(true);

  const ate = hojeNoAparelho();
  const buscar = useCallback(async () => {
    if (!token) return;
    setErro(false);
    try {
      setDados(await chamarApi<Resposta>(`/me/progress?days=7&to=${ate}`, { token }));
    } catch {
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }, [token, ate]);

  useEffect(() => {
    if (!podeBuscar) return;
    void buscar();
  }, [podeBuscar, buscar]);

  const dias: DiaDaFaixa[] = (dados?.adherence ?? []).map((dia) => ({
    chave: dia.date,
    estado: dia.state,
    inicial: nomeDoDiaDaSemana(diaDaSemana(dia.date), 'curto').slice(0, 1).toUpperCase(),
    rotulo: `${dataCurta(dia.date)}: ${aparenciaDaAderencia(dia.state, cores).rotulo.toLowerCase()}`,
    hoje: dia.date === ate,
  }));

  return (
    <Cartao style={{ gap: espaco.md }}>
      <Txt tipo="secao">{t('hoje.suaSemana')}</Txt>

      {carregando ? (
        <View style={{ gap: espaco.sm }}>
          <Skeleton largura="100%" altura={44} />
          <Skeleton largura="60%" altura={13} />
        </View>
      ) : erro ? (
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center', gap: espaco.sm }}>
          <Txt tipo="legenda" cor="fraco" style={{ flexShrink: 1 }}>
            {t('hoje.semanaNaoCarregou')}
          </Txt>
          <Botao titulo={t('comum.tentarDeNovo')} variante="texto" onPress={() => void buscar()} />
        </Linha>
      ) : dias.length === 0 ? (
        <Txt tipo="legenda" cor="fraco">{t('hoje.semanaSemRegistro')}</Txt>
      ) : (
        <>
          <AdherenceStrip dias={dias} />
          <Txt tipo="legenda" cor="apagado">
            {t('hoje.diasDaSemanaComRegistro', {
              dias: (dados?.adherence ?? []).filter((dia) => dia.hasAnyRecord).length,
            })}
          </Txt>
          {/* A corrente, sem cor de alerta e sem chama (spec 04). */}
          {dados?.streak ? (
            <Txt tipo="legenda" cor="apagado">{tn('hoje.diasSeguidos', dados.streak)}</Txt>
          ) : null}
        </>
      )}
    </Cartao>
  );
}
