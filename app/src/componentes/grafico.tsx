import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { dataCurta, numero } from '@/formato';
import { espaco, useCores } from '@/tema';
import { Linha, Txt } from './base';

/**
 * Gráfico de linha do peso.
 *
 * Desenhado à mão em SVG, sem biblioteca de gráficos: é uma linha com pontos,
 * e trazer uma dependência inteira para isso custaria mais em tamanho do app
 * do que resolve.
 *
 * Duas escolhas que importam num app de nutrição:
 *
 *  - O eixo NÃO começa em zero. Numa faixa de 88 a 92 kg, começar no zero
 *    achata a linha num traço reto e esconde justamente a variação que o
 *    paciente quer ver.
 *  - A linha da meta aparece pontilhada, sem seta nem cor de alarme. O
 *    gráfico informa; não cobra.
 */
export function GraficoDePeso({
  pesos,
  meta,
  altura = 180,
}: {
  pesos: { date: string; weightKg: number }[];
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
          em {dataCurta(unico.date)} — registre de novo para ver a linha do tempo
        </Txt>
      </View>
    );
  }

  const margem = { esquerda: 38, direita: 12, cima: 12, baixo: 24 };
  const larguraDoDesenho = Math.max(0, largura - margem.esquerda - margem.direita);
  const alturaDoDesenho = altura - margem.cima - margem.baixo;

  const valores = pesos.map((p) => p.weightKg);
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

  const caminho = pesos
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.weightKg).toFixed(1)}`)
    .join(' ');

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

          <Path d={caminho} stroke={cores.principal} strokeWidth={2.5} fill="none" />

          {pesos.map((p, i) => (
            <Circle
              key={p.date}
              cx={x(i)}
              cy={y(p.weightKg)}
              r={i === pesos.length - 1 ? 5 : 3}
              fill={cores.principal}
            />
          ))}
        </Svg>
      ) : (
        <View style={{ height: altura }} />
      )}

      <Linha style={{ justifyContent: 'space-between' }}>
        <Txt tipo="legenda" cor="apagado">{dataCurta(primeiro.date)}</Txt>
        {meta != null ? (
          <Txt tipo="legenda" cor="principal">meta {numero(meta, 1)} kg</Txt>
        ) : null}
        <Txt tipo="legenda" cor="apagado">{dataCurta(ultimo.date)}</Txt>
      </Linha>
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
