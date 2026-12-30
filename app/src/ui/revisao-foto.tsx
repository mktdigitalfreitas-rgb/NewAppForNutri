import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import { Image, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { curva, duracao, espaco, molaSuave, raio, toque, useCores, useMovimento } from '@/tema';
import { Txt } from '@/componentes/base';
import { Button } from './botao';
import { Card } from './cartao';
import { EmptyState } from './vazio';
import { Skeleton } from './esqueleto';
import { kcalComOrigem, type ItemDeRefeicao } from './cartao-refeicao';
import { MacroChips, type ChipDeMacro } from './chips-de-macro';

/**
 * Quanto a análise confia no item. Três níveis, em palavras.
 *
 * Por que não porcentagem: "87% de confiança" soa a medida exata e não é. Três
 * níveis dizem a mesma coisa sem fingir precisão, e são o que a pessoa precisa
 * para decidir o que conferir primeiro.
 */
export type Confianca = 'alta' | 'media' | 'baixa';

export type ItemAnalisado = ItemDeRefeicao & {
  id: string;
  confianca?: Confianca;
};

const textoDeConfianca: Record<Confianca, string> = {
  alta: 'Reconhecido com clareza',
  media: 'Confira a porção',
  baixa: 'Pode estar errado',
};

function SeloDeConfianca({ nivel }: { nivel: Confianca }) {
  const cores = useCores();
  // Cor é reforço, nunca o único sinal: o texto diz a mesma coisa (1.4.1).
  const cor =
    nivel === 'alta' ? cores.textoApagado
    : nivel === 'media' ? cores.aviso
    : cores.acento;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons
        name={nivel === 'alta' ? 'checkmark-circle-outline' : 'help-circle-outline'}
        size={13}
        color={cor}
      />
      <Txt tipo="legenda" style={{ color: cor }}>{textoDeConfianca[nivel]}</Txt>
    </View>
  );
}

/**
 * As etiquetas de alimento SOBRE a foto.
 *
 * Por que sobre a foto e não só na lista: a pergunta de quem está nesta tela é
 * "ele viu o que eu comi?". Ver "Arroz · 120 g" em cima do prato responde isso
 * antes de qualquer leitura de lista.
 *
 * Decisões:
 *  1. Pílula OPACA (a mesma cor de cartão), não vidro: sobre uma foto
 *     qualquer, translúcido não garante contraste — e aqui há texto.
 *  2. No máximo quatro, com "+N" no fim. A foto some atrás de oito etiquetas,
 *     e a lista completa está logo abaixo.
 *  3. Escondidas do leitor de tela: são a mesma informação da lista, e ouvir
 *     tudo duas vezes é pior do que não ouvir a segunda.
 */
function EtiquetasSobreAFoto({ itens }: { itens: ItemAnalisado[] }) {
  const cores = useCores();
  const TETO = 4;
  const visiveis = itens.slice(0, TETO);
  const restantes = itens.length - visiveis.length;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        left: espaco.md,
        right: espaco.md,
        bottom: espaco.md,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: espaco.sm,
      }}
    >
      {visiveis.map((item) => (
        <View
          key={item.id}
          style={{
            backgroundColor: cores.cartao,
            borderRadius: raio.cheio,
            paddingHorizontal: espaco.md,
            paddingVertical: espaco.xs,
            maxWidth: '100%',
          }}
        >
          <Txt tipo="legenda" numberOfLines={1}>
            {item.medida ? `${item.nome} · ${item.medida}` : item.nome}
          </Txt>
        </View>
      ))}
      {restantes > 0 ? (
        <View
          style={{
            backgroundColor: cores.cartao,
            borderRadius: raio.cheio,
            paddingHorizontal: espaco.md,
            paddingVertical: espaco.xs,
          }}
        >
          <Txt tipo="legenda" cor="apagado">{`+${restantes}`}</Txt>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A foto que CRESCE para a revisão — Rodada 6.
 *
 * **O problema que ela resolve.** A pergunta de quem acabou de fotografar o
 * prato é "será que pegou?". Quando a tela troca e a foto reaparece do nada, a
 * pessoa não tem como saber se é *aquela* foto — e a resposta dela a essa
 * dúvida é fotografar de novo, o que vira registro duplicado no diário do
 * nutricionista. Crescer no lugar é a forma mais barata de dizer "é esta, e ela
 * chegou aqui".
 *
 * **O que isto é, com honestidade.** Não é transição de elemento compartilhado:
 * a foto vem de um seletor nativo em tela cheia, que não é um elemento desta
 * árvore, então não existe um "de onde" para crescer. O que existe é a chegada
 * da foto no quadro onde ela vai viver — escala de 92% a 100% com mola suave e
 * a opacidade junto. É a "versão barata declarada de antemão" da proposta §5.4,
 * e é a que cabe no orçamento de 60 fps: `transform` e `opacity` na thread de
 * UI, sem animar leiaute, sem animar a imagem por quadro.
 *
 * **Movimento reduzido**: sem escala nenhuma, só um aparecimento de 140 ms.
 * HIG, *Accessibility*: "Replacing transitions in x-, y-, and z-axes with fades
 * to avoid motion". Com o movimento reduzido do Reanimated, `molaSuave` já salta
 * para o valor final — a escala é aplicada em um quadro, sem salto visível.
 *
 * Anima uma vez por foto: trocar de item na lista não faz a foto pular.
 */
function FotoQueChega({
  uri,
  children,
}: {
  uri: string;
  children?: ReactNode;
}) {
  const movimento = useMovimento();
  const escala = useSharedValue(movimento.reduzido ? 1 : 0.92);
  const opacidade = useSharedValue(0);
  const jaAnimou = useRef<string | null>(null);

  useEffect(() => {
    if (jaAnimou.current === uri) return;
    jaAnimou.current = uri;
    opacidade.value = 0;
    escala.value = movimento.reduzido ? 1 : 0.92;
    opacidade.value = withTiming(1, movimento.tempo(duracao.rapido, curva.saida));
    escala.value = withSpring(1, movimento.mola(molaSuave));
  }, [uri, escala, opacidade, movimento]);

  const animado = useAnimatedStyle(() => ({
    opacity: opacidade.value,
    transform: [{ scale: escala.value }],
  }));

  return <Animated.View style={animado}>{children}</Animated.View>;
}

/** Foto em análise: respiro lento na própria foto, nada de varredura de ficção científica. */
function FotoEmAnalise({ uri }: { uri: string }) {
  const movimento = useMovimento();
  const opacidade = useSharedValue(1);

  useEffect(() => {
    if (movimento.reduzido) {
      opacidade.value = 1;
      return;
    }
    opacidade.value = withRepeat(
      withSequence(
        withTiming(0.62, movimento.tempo(900, curva.suave)),
        withTiming(1, movimento.tempo(900, curva.suave)),
      ),
      -1,
      false,
    );
  }, [opacidade, movimento]);

  const animado = useAnimatedStyle(() => ({ opacity: opacidade.value }));

  return (
    <Animated.View style={animado}>
      <Image
        source={{ uri }}
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: raio.xl }}
      />
    </Animated.View>
  );
}

function LinhaDeItem({
  item,
  onEditar,
  onRemover,
}: {
  item: ItemAnalisado;
  onEditar?: (id: string) => void;
  onRemover?: (id: string) => void;
}) {
  const cores = useCores();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaco.sm,
        paddingVertical: espaco.sm,
        borderBottomWidth: 1,
        borderBottomColor: cores.borda,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ajustar ${item.nome}${item.medida ? `, ${item.medida}` : ''}${
          item.kcal !== undefined ? `, ${Math.round(item.kcal)} calorias estimadas` : ''
        }${item.confianca ? `. ${textoDeConfianca[item.confianca]}` : ''}`}
        onPress={onEditar ? () => onEditar(item.id) : undefined}
        style={{ flex: 1, minHeight: toque.minimo, justifyContent: 'center', gap: 2 }}
      >
        <Txt tipo="corpoForte" numberOfLines={2}>{item.nome}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.sm, flexWrap: 'wrap' }}>
          {item.medida ? <Txt tipo="legenda" cor="fraco">{item.medida}</Txt> : null}
          {item.kcal !== undefined ? (
            <Txt tipo="legenda" cor="fraco">{kcalComOrigem(item.kcal, item.origem)}</Txt>
          ) : null}
          {item.confianca ? <SeloDeConfianca nivel={item.confianca} /> : null}
        </View>
      </Pressable>

      {onEditar ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ajustar ${item.nome}`}
          onPress={() => onEditar(item.id)}
          hitSlop={8}
          style={{ width: toque.minimo, height: toque.minimo, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="create-outline" size={19} color={cores.principal} />
        </Pressable>
      ) : null}

      {onRemover ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tirar ${item.nome} da lista`}
          onPress={() => onRemover(item.id)}
          hitSlop={8}
          style={{ width: toque.minimo, height: toque.minimo, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="close" size={19} color={cores.textoApagado} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * PhotoReview — revisar o que a análise da foto encontrou, antes de salvar.
 *
 * É a tela onde o app admite, por escrito, que o número é estimativa (PRD §5).
 * Três regras de texto, nesta ordem de importância:
 *
 *  1. **Diz o que é antes de pedir qualquer coisa.** O aviso de estimativa vem
 *     acima da lista, não num rodapé em cinza. Quem lê só o topo já sabe.
 *  2. **Nunca culpa a foto nem a pessoa.** "Não reconheci os alimentos" e não
 *     "foto ruim". O sujeito do erro é o app.
 *  3. **O botão diz o que vai acontecer**: "Salvar no diário", não "Confirmar".
 *
 * Sem rede e sem regra de negócio: tudo entra por props. Quem analisa, guarda
 * e corrige é a tela.
 */
export function PhotoReview({
  fotoUri,
  itens,
  estado = 'pronto',
  kcalTotal,
  macros,
  mensagemDeErro,
  onEditarItem,
  onRemoverItem,
  onAdicionarItem,
  onSalvar,
  onDescartar,
  onTentarDeNovo,
  salvando = false,
  style,
}: {
  fotoUri?: string;
  itens: ItemAnalisado[];
  /** `analisando` → esqueleto; `erro` → caminho de volta; `pronto` → a lista. */
  estado?: 'analisando' | 'pronto' | 'erro';
  /** Total já somado pela tela. Sem ele, o componente soma o que tem. */
  kcalTotal?: number;
  /** Proteína, carboidrato e gordura já formatados pela tela. */
  macros?: ChipDeMacro[];
  mensagemDeErro?: string;
  onEditarItem?: (id: string) => void;
  onRemoverItem?: (id: string) => void;
  onAdicionarItem?: () => void;
  onSalvar?: () => void;
  onDescartar?: () => void;
  onTentarDeNovo?: () => void;
  salvando?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();

  const total =
    kcalTotal ?? itens.reduce((soma, item) => soma + (item.kcal ?? 0), 0);
  const haEstimativa = itens.some((item) => item.origem === 'ia');

  return (
    <View style={[{ gap: espaco.lg }, style]}>
      {fotoUri ? (
        estado === 'analisando' ? (
          <FotoEmAnalise uri={fotoUri} />
        ) : (
          <FotoQueChega uri={fotoUri}>
            <View>
              <Image
                source={{ uri: fotoUri }}
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: raio.xl, backgroundColor: cores.neutroFraco }}
              />
              {estado === 'pronto' && itens.length > 0 ? (
                <EtiquetasSobreAFoto itens={itens} />
              ) : null}
            </View>
          </FotoQueChega>
        )
      ) : null}

      {estado === 'analisando' ? (
        <View
          accessibilityLiveRegion="polite"
          accessibilityLabel="Analisando a foto. Isto leva alguns segundos."
          style={{ gap: espaco.md }}
        >
          <Txt tipo="secao">Analisando a foto…</Txt>
          <Txt tipo="corpo" cor="fraco">
            Leva alguns segundos. Você vai poder corrigir tudo antes de salvar.
          </Txt>
          <Skeleton largura="70%" altura={18} />
          <Skeleton largura="85%" altura={18} />
          <Skeleton largura="55%" altura={18} />
        </View>
      ) : estado === 'erro' ? (
        <EmptyState
          figura="nuvem"
          titulo="Não consegui analisar agora"
          texto={
            mensagemDeErro ??
            'Pode ter sido a conexão. A foto continua aqui — você pode tentar de novo ou escrever os alimentos à mão.'
          }
          acao={onTentarDeNovo ? { titulo: 'Tentar de novo', onPress: onTentarDeNovo } : undefined}
          extra={
            onAdicionarItem ? (
              <Button titulo="Escrever à mão" variante="texto" onPress={onAdicionarItem} />
            ) : null
          }
        />
      ) : itens.length === 0 ? (
        <EmptyState
          figura="prato"
          titulo="Não reconheci os alimentos"
          texto="Acontece com pratos misturados e com pouca luz. Escreva o que você comeu — leva menos de um minuto."
          acao={onAdicionarItem ? { titulo: 'Escrever o que comi', onPress: onAdicionarItem } : undefined}
          extra={
            onTentarDeNovo ? (
              <Button titulo="Tentar outra foto" variante="texto" onPress={onTentarDeNovo} />
            ) : null
          }
        />
      ) : (
        <>
          {/* O aviso vem ANTES da lista, de propósito. */}
          <Card>
            <View style={{ flexDirection: 'row', gap: espaco.md }}>
              <Ionicons name="sparkles-outline" size={20} color={cores.principal} />
              <View style={{ flex: 1, gap: espaco.xs }}>
                <Txt tipo="corpoForte">Confira antes de salvar</Txt>
                <Txt tipo="corpo" cor="fraco" style={{ lineHeight: 22 }}>
                  Estes valores são uma estimativa a partir da foto. Porções e
                  ingredientes escondidos costumam sair errados. O que você
                  ajustar aqui é o que vai para o diário.
                </Txt>
              </View>
            </View>
          </Card>

          <View>
            {itens.map((item) => (
              <LinhaDeItem
                key={item.id}
                item={item}
                onEditar={onEditarItem}
                onRemover={onRemoverItem}
              />
            ))}

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: espaco.md,
              }}
            >
              <Txt tipo="corpoForte">{haEstimativa ? 'Total estimado' : 'Total'}</Txt>
              <Txt tipo="numero" style={{ fontSize: 24 }}>
                {haEstimativa ? '≈ ' : ''}
                {Math.round(total)} kcal
              </Txt>
            </View>

            {/*
              Os macros em pílulas, logo abaixo do total: junto do número a que
              pertencem, e sem barra — não há meta por refeição, e barra sem
              meta sugere um limite que ninguém combinou.
            */}
            {macros && macros.length > 0 ? (
              <MacroChips macros={macros} style={{ paddingTop: espaco.sm }} />
            ) : null}
          </View>

          {onAdicionarItem ? (
            <Button titulo="Adicionar item" variante="suave" icone="add" onPress={onAdicionarItem} />
          ) : null}

          {onSalvar ? (
            <Button
              titulo="Salvar no diário"
              largura="cheia"
              carregando={salvando}
              onPress={onSalvar}
            />
          ) : null}

          {onDescartar ? (
            <Button titulo="Descartar esta foto" variante="texto" onPress={onDescartar} />
          ) : null}
        </>
      )}
    </View>
  );
}
