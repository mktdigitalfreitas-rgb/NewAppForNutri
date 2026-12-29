import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { Refeicao } from '@/api/tipos';
import { Cartao, Linha, Txt } from '@/componentes/base';
import { ListaDeItens } from '@/componentes/nutrientes';
import { horaDe } from '@/formato';
import { MealCard } from '@/ui';
import { espaco } from '@/tema';
import { useFotoAutenticada } from '@/funcionalidades/fotos/foto-autenticada';
import { itensDoCartao } from '@/funcionalidades/fotos/itens-do-cartao';

/**
 * Uma refeição registrada, do jeito que ela aparece em TODAS as telas que a
 * mostram: Hoje, o diário do paciente e o diário do nutricionista.
 *
 * Por que um invólucro e não o `MealCard` direto na tela:
 *
 *  1. **A foto precisa de sessão.** `GET /photos/:arquivo` exige
 *     `Authorization`, e `MealCard` monta o `<Image/>` por dentro. O gancho
 *     `useFotoAutenticada` resolve isso, e gancho não pode ser chamado dentro
 *     de um `map` — então cada refeição precisa de um componente próprio.
 *  2. **O interruptor de calorias.** Com a exibição de calorias desligada
 *     (PRD §8, critério 10: "nenhum número em tela nenhuma"), o `MealCard`
 *     ainda imprimiria a coluna "— kcal". Enquanto ele não tiver um prop para
 *     isso (pedido ao designer no BOARD §5), esse caso fica no cartão simples,
 *     que não diz a palavra caloria em lugar nenhum.
 */
export function CartaoDeRefeicaoRegistrada({
  refeicao,
  token,
  mostrarCalorias = true,
  observacao,
  onPress,
  style,
  children,
}: {
  refeicao: Refeicao;
  token: string | null;
  mostrarCalorias?: boolean;
  /** Uma linha de contexto: comentário do nutricionista, lugar, humor. */
  observacao?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Comentários e botões que a tela desenha logo abaixo do cartão. */
  children?: React.ReactNode;
}) {
  const fotoUri = useFotoAutenticada(refeicao.photoFile, token);

  const corpo = mostrarCalorias ? (
    <MealCard
      titulo={refeicao.title}
      horario={refeicao.time ?? horaDe(refeicao.createdAt)}
      fotoUri={fotoUri}
      itens={itensDoCartao(refeicao.items)}
      kcal={refeicao.kcal}
      observacao={observacao}
      onPress={onPress}
      style={children ? { marginBottom: 0 } : style}
    />
  ) : (
    <Cartao onPress={onPress} style={{ gap: espaco.sm }}>
      <Linha style={{ justifyContent: 'space-between' }}>
        <Txt tipo="corpoForte">{refeicao.title}</Txt>
        <Txt tipo="legenda" cor="apagado">{refeicao.time ?? horaDe(refeicao.createdAt)}</Txt>
      </Linha>
      <ListaDeItens itens={refeicao.items} mostrarNutrientes={false} />
      {observacao ? <Txt tipo="legenda" cor="fraco">{observacao}</Txt> : null}
    </Cartao>
  );

  if (!children) return corpo;

  return (
    <View style={[{ gap: espaco.sm }, style]}>
      {corpo}
      {children}
    </View>
  );
}
