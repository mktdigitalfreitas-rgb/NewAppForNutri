import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { Peso } from '@/api/tipos';
import { trechosDaTendencia } from '@/funcionalidades/peso/tendencia';
import { dataCurta, numero } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';
import { Linha, Txt } from './base';

/**
 * Gráfico de peso: a TENDÊNCIA em destaque, os pontos crus ao fundo.
 *
 * Desenhado à mão em SVG, sem biblioteca de gráficos: é uma linha com pontos,
 * e trazer uma dependência inteira para isso custaria mais em tamanho do app
 * do que resolve.
 *
 * Quatro escolhas que importam num app de nutrição:
 *
 *  - O eixo NÃO começa em zero. Numa faixa de 88 a 92 kg, começar no zero
 *    achata a linha num traço reto e esconde justamente a variação que o
 *    paciente quer ver.
 *  - A linha grossa é a tendência (média móvel, spec 09), e não o peso cru:
 *    é ela que diz para onde a coisa vai. Os pesos crus viram pontinhos
 *    discretos — continuam visíveis, porque esconder o número real seria
 *    pior, mas não são mais a leitura principal.
 *  - A linha de tendência é INTERROMPIDA depois de uma lacuna longa entre
 *    pesagens (`trendReset` vem da API): nada é desenhado sobre o vazio.
 *  - A linha da meta aparece pontilhada, sem seta nem cor de alarme. O
 *    gráfico informa; não cobra.
 */
export function GraficoDePeso({
  pesos,
  meta,
  altura = 180,
}: {
  pesos: Peso[];
  meta?: number | null;
  altura?: number;
}) {
  const cores = useCores();
  const [largura, setLargura] = useState(0);

  if (pesos.length === 0) return null;

  if (pesos.length === 1) {
    const unico = pesos[0]!;
    return (
      <View style={{ gap: espaco.xs }}>
        <Txt tipo="numero">{numero(unico.weightKg, 1)} kg</Txt>
        <Txt tipo="legenda" cor="apagado">
          {t('grafico.umRegistroSo', { data: dataCurta(unico.date) })}
        </Txt>
      </View>
    );
  }

  const margem = { esquerda: 38, direita: 12, cima: 12, baixo: 24 };
  const larguraDoDesenho = Math.max(0, largura - margem.esquerda - margem.direita);
  const alturaDoDesenho = altura - margem.cima - margem.baixo;

  const trechos = trechosDaTendencia(pesos);
  const valores = pesos.map((p) => p.weightKg);
  for (const trecho of trechos) {
    for (const ponto of trecho) valores.push(ponto.trendKg!);
  }
  if (meta != null) valores.push(meta);
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  // Uma folga de 5% impede que o ponto mais alto encoste na borda de cima.
  const folga = Math.max(0.5, (maximo - minimo) * 0.05);
  const piso = minimo - folga;
  const teto = maximo + folga;
  const faixa = teto - piso || 1;

  const x = (indice: number) =>
    margem.esquerda + (indice / (pesos.length - 1)) * larguraDoDesenho;
  const y = (valor: number) =>
    margem.cima + alturaDoDesenho - ((valor - piso) / faixa) * alturaDoDesenho;

  /** O índice de cada data no eixo, para a tendência cair no mesmo lugar. */
  const indiceDaData = new Map(pesos.map((p, i) => [p.date, i]));
  const caminhosDaTendencia = trechos
    .filter((trecho) => trecho.length > 1)
    .map((trecho) =>
      trecho
        .map((ponto, i) => {
          const indice = indiceDaData.get(ponto.date) ?? 0;
          return `${i === 0 ? 'M' : 'L'} ${x(indice).toFixed(1)} ${y(ponto.trendKg!).toFixed(1)}`;
        })
        .join(' '),
    );
  const temTendencia = caminhosDaTendencia.length > 0;

  const primeiro = pesos[0]!;
  const ultimo = pesos[pesos.length - 1]!;

  return (
    <View style={{ gap: espaco.sm }} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
      {largura > 0 ? (
        <Svg width={largura} height={altura}>
          {/* Linhas de referência e os valores do eixo */}
          {[teto, (teto + piso) / 2, piso].map((valor, i) => (
            <Line
              key={`grade-${i}`}
              x1={margem.esquerda}
              y1={y(valor)}
              x2={largura - margem.direita}
              y2={y(valor)}
              stroke={cores.borda}
              strokeWidth={1}
            />
          ))}
          {[teto, piso].map((valor, i) => (
            <SvgText
              key={`eixo-${i}`}
              x={margem.esquerda - 6}
              y={y(valor) + 4}
              fontSize={11}
              fill={cores.textoApagado}
              textAnchor="end"
            >
              {numero(valor, 1)}
            </SvgText>
          ))}

          {/* A meta, pontilhada: informa sem cobrar */}
          {meta != null ? (
            <Line
              x1={margem.esquerda}
              y1={y(meta)}
              x2={largura - margem.direita}
              y2={y(meta)}
              stroke={cores.principal}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          ) : null}

          {/* Os pesos crus: pequenos, ao fundo, sem linha ligando um ao outro */}
          {pesos.map((p, i) => (
            <Circle
              key={p.date}
              cx={x(i)}
              cy={y(p.weightKg)}
              r={temTendencia ? 2.5 : i === pesos.length - 1 ? 5 : 3}
              fill={temTendencia ? cores.textoApagado : cores.principal}
              opacity={temTendencia ? 0.55 : 1}
            />
          ))}

          {/* Sem tendência ainda (uma ou duas pesagens): liga os crus */}
          {!temTendencia ? (
            <Path
              d={pesos
                .map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.weightKg).toFixed(1)}`)
                .join(' ')}
              stroke={cores.principal}
              strokeWidth={2.5}
              fill="none"
            />
          ) : null}

          {/* A tendência, um traço por trecho: a lacuna fica vazia mesmo */}
          {caminhosDaTendencia.map((caminho, i) => (
            <Path
              key={`tendencia-${i}`}
              d={caminho}
              stroke={cores.principal}
              strokeWidth={3}
              strokeLinecap="round"
              fill="none"
            />
          ))}
        </Svg>
      ) : (
        <View style={{ height: altura }} />
      )}

      <Linha style={{ justifyContent: 'space-between' }}>
        <Txt tipo="legenda" cor="apagado">{dataCurta(primeiro.date)}</Txt>
        {meta != null ? (
          <Txt tipo="legenda" cor="principal">{t('grafico.meta', { valor: numero(meta, 1) })}</Txt>
        ) : null}
        <Txt tipo="legenda" cor="apagado">{dataCurta(ultimo.date)}</Txt>
      </Linha>

      {temTendencia ? (
        <Txt tipo="legenda" cor="apagado">{t('grafico.legendaTendencia')}</Txt>
      ) : null}
    </View>
  );
}

/**
 * O calendário de aderência: um quadradinho por dia.
 *
 * Cada quadrado leva a cor do estado E a data no rótulo de acessibilidade,
 * porque uma grade de cores é ilegível para quem não distingue verde de
 * vermelho — e é a informação principal da tela.
 */
export function CalendarioDeAderencia({
  dias,
}: {
  dias: { date: string; state: 'full' | 'partial' | 'missed' | 'no_data' }[];
}) {
  const cores = useCores();

  const corDo = (estado: string): string =>
    estado === 'full' ? cores.sucesso
    : estado === 'partial' ? cores.aviso
    : estado === 'missed' ? cores.alerta
    : cores.neutroFraco;

  const rotuloDo = (estado: string): string =>
    estado === 'full' ? 'em dia'
    : estado === 'partial' ? 'em parte'
    : estado === 'missed' ? 'fora do plano'
    : 'sem registro';

  return (
    <View style={{ gap: espaco.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        {dias.map((dia) => (
          <View
            key={dia.date}
            accessibilityLabel={`${dataCurta(dia.date)}: ${rotuloDo(dia.state)}`}
            style={{
              width: 18,
              height: 18,
              borderRadius: 4,
              backgroundColor: corDo(dia.state),
            }}
          />
        ))}
      </View>
      <Linha gap={espaco.md} style={{ flexWrap: 'wrap' }}>
        {(['full', 'partial', 'missed', 'no_data'] as const).map((estado) => (
          <Linha key={estado} gap={4}>
            <View
              style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: corDo(estado) }}
            />
            <Txt tipo="legenda" cor="apagado">{rotuloDo(estado)}</Txt>
          </Linha>
        ))}
      </Linha>
    </View>
  );
}
