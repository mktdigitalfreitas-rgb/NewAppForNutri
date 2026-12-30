import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import { espaco, raio, toque, useCores } from '@/tema';
import { Txt } from '@/componentes/base';
import { Card } from './cartao';
import { Skeleton } from './esqueleto';

/**
 * De onde veio o número de calorias de um item. Isto NÃO é detalhe técnico: é
 * a informação que separa "o app sabe" de "o app chutou", e o PRD §5 exige que
 * a pessoa consiga distinguir as duas coisas sem abrir nada.
 */
export type OrigemDoItem = 'taco' | 'ia' | 'manual';

export type ItemDeRefeicao = {
  nome: string;
  /** Porção como a pessoa lê: "1 concha", "120 g". */
  medida?: string;
  kcal?: number;
  origem: OrigemDoItem;
};

/** Vocabulário de origem, num lugar só — o mesmo texto no cartão e no leitor de tela. */
export const origemDoItem: Record<OrigemDoItem, { curto: string; longo: string; icone: 'checkmark-circle' | 'sparkles' | 'create' }> = {
  // "Tabela TACO" é o nome próprio da fonte oficial brasileira: dizer o nome
  // vale mais do que dizer "verificado", porque a pessoa pode conferir.
  taco: { curto: 'TACO', longo: 'Valor da Tabela TACO', icone: 'checkmark-circle' },
  // "Estimativa" e não "aproximado", "cerca de" ou "IA achou": uma palavra,
  // comum, e que já diz que o número pode estar errado.
  ia: { curto: 'Estimativa', longo: 'Estimativa da análise de foto', icone: 'sparkles' },
  manual: { curto: 'Você informou', longo: 'Valor informado por você', icone: 'create' },
};

/** `≈` só onde o número é estimado. Em todo o app, sem exceção. */
export function kcalComOrigem(kcal: number, origem: OrigemDoItem): string {
  return `${origem === 'ia' ? '≈ ' : ''}${Math.round(kcal)} kcal`;
}

function EtiquetaDeOrigem({ origem }: { origem: OrigemDoItem }) {
  const cores = useCores();
  const { curto, icone } = origemDoItem[origem];

  // TACO ganha a cor da marca (é dado conferível); estimativa e manual ficam
  // em neutro. Âmbar e vermelho estão reservados para orientação sobre a meta
  // — a origem de um número nunca é um alerta.
  const cor = origem === 'taco' ? cores.principal : cores.textoApagado;
  const fundo = origem === 'taco' ? cores.principalFraco : cores.neutroFraco;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        backgroundColor: fundo,
        borderRadius: raio.cheio,
        paddingHorizontal: espaco.sm,
        paddingVertical: 2,
      }}
    >
      <Ionicons name={icone} size={11} color={cor} />
      <Txt tipo="micro" style={{ color: cor }}>{curto}</Txt>
    </View>
  );
}

function Miniatura({ uri, origem }: { uri?: string; origem?: OrigemDoItem }) {
  const cores = useCores();
  const lado = 64;

  if (!uri) {
    return (
      <View
        style={{
          width: lado,
          height: lado,
          borderRadius: raio.md,
          backgroundColor: cores.neutroFraco,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name={origem === 'ia' ? 'sparkles-outline' : 'restaurant-outline'}
          size={22}
          color={cores.textoApagado}
        />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      // A foto é ilustração do que o texto já diz. Descrevê-la ("foto de um
      // prato") só acrescenta ruído a quem usa leitor de tela.
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: lado, height: lado, borderRadius: raio.md, backgroundColor: cores.neutroFraco }}
    />
  );
}

/**
 * MealCard — uma refeição registrada, na lista do diário.
 *
 * Três decisões que não são estéticas:
 *
 *  1. **A origem aparece no cartão, não escondida no detalhe.** Um número de
 *     tabela e um número estimado por foto não valem a mesma coisa, e misturar
 *     os dois sem dizer é o jeito mais rápido de a pessoa perder a confiança
 *     no app inteiro quando descobrir.
 *  2. **Nada anima aqui.** É item de lista (`The Flat List Rule`): contagem de
 *     número e mola por cartão derrubam o fps da rolagem no Android
 *     intermediário, que é o alvo. O movimento fica no toque.
 *  3. **O cartão é UM alvo para o leitor de tela**, com uma frase inteira. Oito
 *     nós soltos por refeição transformam o diário num labirinto.
 */
export function MealCard({
  titulo,
  horario,
  fotoUri,
  itens,
  kcal,
  observacao,
  carregando = false,
  onPress,
  style,
}: {
  /** "Almoço", "Café da manhã". */
  titulo: string;
  /** Já formatado pela tela: "12:40". */
  horario?: string;
  fotoUri?: string;
  itens: ItemDeRefeicao[];
  /** Total da refeição. Quando falta, o cartão não inventa: mostra um traço. */
  kcal?: number;
  /** Uma linha da pessoa ou do nutricionista. */
  observacao?: string;
  carregando?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();

  if (carregando) {
    return (
      <Card style={style}>
        <View style={{ flexDirection: 'row', gap: espaco.md, alignItems: 'center' }}>
          <Skeleton largura={64} altura={64} />
          <View style={{ flex: 1, gap: espaco.sm }}>
            <Skeleton largura="55%" altura={18} />
            <Skeleton largura="80%" altura={13} />
          </View>
        </View>
      </Card>
    );
  }

  const visiveis = itens.slice(0, 3);
  const restantes = itens.length - visiveis.length;

  // Se todos os itens vêm da mesma fonte, uma etiqueta no topo basta; se vêm de
  // fontes diferentes, a etiqueta desce para cada item — senão o cartão diria
  // "TACO" sobre um total que é metade estimativa.
  const origens = Array.from(new Set(itens.map((i) => i.origem)));
  const origemUnica = origens.length === 1 ? origens[0] : undefined;
  const totalEstimado = origens.includes('ia');

  const total =
    kcal === undefined
      ? '—'
      : `${totalEstimado ? '≈ ' : ''}${Math.round(kcal)}`;

  const frase = [
    titulo,
    horario ? `às ${horario}` : null,
    kcal === undefined
      ? 'sem total de calorias'
      : `${totalEstimado ? 'cerca de ' : ''}${Math.round(kcal)} calorias`,
    itens.length ? `${itens.length} ${itens.length === 1 ? 'item' : 'itens'}: ${itens.map((i) => i.nome).join(', ')}` : 'sem itens',
    origemUnica ? origemDoItem[origemUnica].longo : 'Origens diferentes por item',
    observacao,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Card onPress={onPress} rotulo={frase} style={style}>
      <View style={{ gap: espaco.md }} importantForAccessibility="no-hide-descendants">
        <View style={{ flexDirection: 'row', gap: espaco.md, alignItems: 'center' }}>
          <Miniatura uri={fotoUri} origem={origemUnica} />

          <View style={{ flex: 1, gap: espaco.hair }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.sm, flexWrap: 'wrap' }}>
              <Txt tipo="corpoForte" numberOfLines={1}>{titulo}</Txt>
              {origemUnica ? <EtiquetaDeOrigem origem={origemUnica} /> : null}
            </View>
            {horario ? <Txt tipo="legenda" cor="apagado">{horario}</Txt> : null}
          </View>

          <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
            <Txt tipo="numero" style={{ fontSize: 24 }}>{total}</Txt>
            <Txt tipo="legenda" cor="apagado">kcal</Txt>
          </View>
        </View>

        {visiveis.length ? (
          <View style={{ gap: espaco.xs }}>
            {visiveis.map((item, i) => (
              <View
                key={`${item.nome}-${i}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.sm }}
              >
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: raio.cheio,
                    backgroundColor: item.origem === 'taco' ? cores.principal : cores.bordaForte,
                  }}
                />
                <Txt tipo="legenda" cor="fraco" numberOfLines={1} style={{ flex: 1 }}>
                  {item.nome}
                  {item.medida ? ` · ${item.medida}` : ''}
                </Txt>
                {item.kcal !== undefined ? (
                  <Txt tipo="legenda" cor="apagado">{kcalComOrigem(item.kcal, item.origem)}</Txt>
                ) : null}
                {origemUnica ? null : <EtiquetaDeOrigem origem={item.origem} />}
              </View>
            ))}
            {restantes > 0 ? (
              <Txt tipo="legenda" cor="apagado">
                + {restantes} {restantes === 1 ? 'item' : 'itens'}
              </Txt>
            ) : null}
          </View>
        ) : null}

        {observacao ? (
          <Txt tipo="legenda" cor="fraco" style={{ lineHeight: 19 }}>{observacao}</Txt>
        ) : null}

        {totalEstimado ? (
          <Txt tipo="legenda" cor="apagado">
            O total é uma estimativa. Toque para ajustar.
          </Txt>
        ) : null}
      </View>
    </Card>
  );
}

/** Altura usada pelo cartão em lista, para `getItemLayout` de lista virtualizada. */
export const alturaDoMealCard = toque.grande * 2 + espaco.xxl;
