import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { EstadoDeAderencia } from '@/api/tipos';
import { espaco, fonte, raio, tetoDeMoldura, toque, useCores } from '@/tema';
import { tato } from './tato';

export type DiaDaFaixa = {
  /** Chave e ordem. Formato livre: a faixa não interpreta data. */
  chave: string;
  estado: EstadoDeAderencia;
  /** Uma letra sob a marca ("S", "T"…). Opcional. */
  inicial?: string;
  /** Nome acessível do dia inteiro: "Terça, 23: em dia". Sem isto, só a chave. */
  rotulo?: string;
  /** Destaca o dia de hoje com um anel. */
  hoje?: boolean;
};

/**
 * Faixa de aderência — catorze dias, e **não** um mês.
 *
 * POR QUE catorze. Uma grade de trinta quadrados com muitos "fora do plano" é
 * um mural de culpa, e isso contraria a doutrina de retenção saudável do
 * projeto inteiro. Duas semanas mostram ritmo (que é o que a pessoa e a
 * nutricionista precisam ver) sem transformar a tela num histórico de falhas.
 * O mês, para quem quiser, fica atrás de um toque — e não é esta peça.
 *
 * **Nada aqui conta sequência.** Não existe "você perdeu a corrente", não
 * existe chama, nada zera. A corrente já saiu da tela "Hoje" por decisão de
 * produto (spec 04) e não vai voltar pela porta dos fundos.
 *
 * **Forma antes de cor** (regra "cor nunca sozinha"): cada estado tem um
 * DESENHO diferente, e quem não distingue as cores lê a faixa do mesmo jeito.
 *
 *   em dia        → disco cheio
 *   em parte      → disco pela metade
 *   fora do plano → só o contorno
 *   sem registro  → um traço fino
 *
 * **Por que não as cores de `aparenciaDaAderencia`.** Lá, "fora do plano" é
 * `alerta` e "em parte" é `aviso`, e funciona: é UM dia, com a palavra escrita
 * ao lado. Catorze pontos vermelhos e âmbar lado a lado seriam outra coisa —
 * um painel de alarme sobre a vida de alguém. Aqui a cor é uma só (`principal`
 * para o que foi cumprido, `bordaForte` neutro para o resto) e quem carrega a
 * informação é a forma. Contraste de todos os quatro medido em DESIGN.md.
 */
export function AdherenceStrip({
  dias,
  aoTocarDia,
  style,
}: {
  /** Em ordem cronológica. Mais de 14 e a faixa mostra os 14 últimos. */
  dias: DiaDaFaixa[];
  aoTocarDia?: (chave: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const visiveis = dias.slice(-14);

  return (
    <View
      accessibilityRole="list"
      style={[{ flexDirection: 'row', gap: espaco.hair, alignItems: 'flex-end' }, style]}
    >
      {visiveis.map((dia) => {
        const conteudo = (
          <View style={{ alignItems: 'center', gap: espaco.xs, paddingVertical: espaco.sm }}>
            <Marca estado={dia.estado} hoje={dia.hoje ?? false} cores={cores} />
            {dia.inicial ? (
              <Text
                maxFontSizeMultiplier={tetoDeMoldura.faixa}
                numberOfLines={1}
                style={[fonte.legenda, { color: cores.textoApagado, fontSize: 11 }]}
              >
                {dia.inicial}
              </Text>
            ) : null}
          </View>
        );

        if (!aoTocarDia) {
          return (
            <View
              key={dia.chave}
              style={{ flex: 1 }}
              accessible
              accessibilityLabel={dia.rotulo ?? dia.chave}
            >
              {conteudo}
            </View>
          );
        }

        return (
          <Pressable
            key={dia.chave}
            accessibilityRole="button"
            accessibilityLabel={dia.rotulo ?? dia.chave}
            onPress={() => {
              tato.leve();
              aoTocarDia(dia.chave);
            }}
            // O alvo é a coluna inteira: 14 colunas em 360 px dão ~24 px de
            // largura cada, abaixo do mínimo — por isso a altura compensa e o
            // `hitSlop` cobre o resto.
            hitSlop={{ top: 6, bottom: 6 }}
            style={{ flex: 1, minHeight: toque.minimo, justifyContent: 'center' }}
          >
            {conteudo}
          </Pressable>
        );
      })}
    </View>
  );
}

const TAMANHO = 18;

function Marca({
  estado,
  hoje,
  cores,
}: {
  estado: EstadoDeAderencia;
  hoje: boolean;
  cores: ReturnType<typeof useCores>;
}) {
  const anelDeHoje: ViewStyle = hoje
    ? {
        borderWidth: 2,
        borderColor: cores.principal,
        borderRadius: raio.cheio,
        padding: 2,
      }
    : { padding: 2 };

  return (
    <View style={anelDeHoje} accessible={false}>
      <View
        style={{
          width: TAMANHO,
          height: TAMANHO,
          borderRadius: raio.cheio,
          alignItems: 'center',
          justifyContent: 'flex-end',
          overflow: 'hidden',
          backgroundColor: estado === 'full' ? cores.principal : 'transparent',
          // Só "em parte" e "fora do plano" têm contorno: "sem registro" é um
          // traço solto de propósito, para não parecer um dia vazio acusado.
          borderWidth:
            estado === 'partial' || estado === 'missed' ? StyleSheet.hairlineWidth * 2 : 0,
          borderColor: estado === 'partial' ? cores.principal : cores.bordaForte,
        }}
      >
        {/* "Em parte": a metade de baixo preenchida. É a forma que informa. */}
        {estado === 'partial' ? (
          <View style={{ width: '100%', height: '50%', backgroundColor: cores.principal }} />
        ) : null}
        {/* "Sem registro": um traço, nem disco nem contorno fechado. */}
        {estado === 'no_data' ? (
          <View
            style={{
              position: 'absolute',
              top: TAMANHO / 2 - 1,
              left: 3,
              right: 3,
              height: 2,
              borderRadius: 1,
              backgroundColor: cores.bordaForte,
            }}
          />
        ) : null}
      </View>
    </View>
  );
}
