import { View } from 'react-native';
import type { ItemDaRefeicao, Totais } from '@/api/tipos';
import { gramas, inteiro, numero } from '@/formato';
import { espaco, raio, useCores } from '@/tema';
import { Etiqueta, Linha, Txt } from './base';

/**
 * Os nutrientes de uma refeição ou de um dia.
 *
 * O componente devolve `null` quando a caloria não veio. Essa é a forma de
 * cumprir a decisão do PRD no app: com a exibição de calorias desligada, a
 * API OMITE o campo, e o componente simplesmente não existe na árvore — não
 * há caixa vazia, nem traço, nem espaço reservado.
 *
 * Por isso o `kcal` é opcional no tipo: o compilador não deixa uma tela nova
 * ler o número sem antes tratar a ausência dele.
 */
export function Nutrientes({
  totais,
  compacto = false,
}: {
  totais: Partial<Pick<Totais, 'kcal' | 'protein_g' | 'carb_g' | 'fat_g'>> | undefined;
  compacto?: boolean;
}) {
  if (!totais || totais.kcal === undefined) return null;

  if (compacto) {
    return (
      <Txt tipo="legenda" cor="apagado">
        {inteiro(totais.kcal)} kcal
        {totais.protein_g !== undefined ? ` · ${numero(totais.protein_g, 0)} g de proteína` : ''}
      </Txt>
    );
  }

  const macros: [string, number | undefined][] = [
    ['Proteína', totais.protein_g],
    ['Carboidrato', totais.carb_g],
    ['Gordura', totais.fat_g],
  ];

  return (
    <View style={{ gap: espaco.sm }}>
      <Linha gap={espaco.xs} style={{ alignItems: 'baseline' }}>
        <Txt tipo="numero">{inteiro(totais.kcal)}</Txt>
        <Txt tipo="legenda" cor="apagado">kcal</Txt>
      </Linha>
      <Linha gap={espaco.lg}>
        {macros.map(([nome, valor]) =>
          valor === undefined ? null : (
            <View key={nome} style={{ gap: 2 }}>
              <Txt tipo="corpoForte">{numero(valor, 0)} g</Txt>
              <Txt tipo="legenda" cor="apagado">{nome}</Txt>
            </View>
          ),
        )}
      </Linha>
    </View>
  );
}

/**
 * Barra de progresso até a meta.
 *
 * Passa de 100% sem quebrar o desenho, e a barra não vira vermelha ao
 * exceder: num app de nutrição, pintar de vermelho quem passou da meta é
 * julgar a pessoa pela tela. O aviso é a cor de atenção, e só a partir de
 * 115%.
 */
export function BarraDaMeta({
  valor,
  meta,
  rotulo,
  unidade = 'kcal',
}: {
  valor: number;
  meta: number | null | undefined;
  rotulo: string;
  unidade?: string;
}) {
  const cores = useCores();
  if (!meta) return null;

  const fracao = valor / meta;
  const cor = fracao > 1.15 ? cores.aviso : cores.principal;

  return (
    <View style={{ gap: espaco.xs }}>
      <Linha style={{ justifyContent: 'space-between' }}>
        <Txt tipo="legenda" cor="fraco">{rotulo}</Txt>
        <Txt tipo="legenda" cor="fraco">
          {inteiro(valor)} de {inteiro(meta)} {unidade}
        </Txt>
      </Linha>
      <View
        style={{
          height: 8,
          borderRadius: raio.cheio,
          backgroundColor: cores.neutroFraco,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: `${Math.min(100, Math.max(0, fracao * 100))}%`,
            height: '100%',
            backgroundColor: cor,
            borderRadius: raio.cheio,
          }}
        />
      </View>
    </View>
  );
}

/**
 * A lista de itens de uma refeição, cada um dizendo DE ONDE veio o número.
 *
 * É a promessa central da análise de foto virando interface: o que casou com
 * a tabela oficial não leva etiqueta; o que é estimativa da IA leva, e em
 * cor de atenção. Esconder essa diferença seria apresentar um chute com a
 * mesma autoridade de uma publicação.
 */
export function ListaDeItens({
  itens,
  mostrarNutrientes,
}: {
  itens: ItemDaRefeicao[];
  mostrarNutrientes: boolean;
}) {
  const cores = useCores();
  if (itens.length === 0) return null;

  return (
    <View style={{ gap: espaco.sm }}>
      {itens.map((item, indice) => (
        <Linha key={`${item.name}-${indice}`} style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Linha gap={espaco.sm}>
              <Txt tipo="corpo" numberOfLines={1} style={{ flexShrink: 1 }}>
                {item.name}
              </Txt>
              {item.source === 'ia' ? (
                <Etiqueta texto="estimativa" cor={cores.aviso} fundo={cores.avisoFraco} />
              ) : null}
            </Linha>
            <Txt tipo="legenda" cor="apagado">{gramas(item.grams)}</Txt>
          </View>
          {mostrarNutrientes && item.kcal !== undefined ? (
            <Txt tipo="corpoForte" cor="fraco">{inteiro(item.kcal)} kcal</Txt>
          ) : null}
        </Linha>
      ))}
    </View>
  );
}
