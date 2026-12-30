import { IconButton } from './botao-de-icone';

/**
 * A engrenagem do canto superior direito.
 *
 * **O pedido do dono:** "ele me mostrou uma tela com uma engrenagem, e opções
 * de configurações, acessibilidade, etc, adicione isso. Coloque ela no lugar do
 * ícone do chat que hoje está no canto superior direito."
 *
 * O chat desocupou este canto e voltou para a barra de baixo, como ele pediu
 * no mesmo recado. A troca é boa por si: um ícone de cabeçalho é o lugar certo
 * para o que se usa raramente e se procura quando se precisa (ajustar o tema,
 * aumentar o contraste, sair do app) — e é o lugar errado para a conversa com a
 * nutricionista, que é das coisas mais usadas do app e por isso merece um
 * destino com rótulo.
 *
 * Um componente de três linhas existe por dois motivos: a escolha do ícone e do
 * rótulo acessível fica num lugar só, e nenhuma tela precisa lembrar qual
 * variante de `IconButton` combina com um cabeçalho (é `moldura`: o botão
 * flutua sobre conteúdo que rola, então precisa de superfície própria).
 */
export function BotaoDeAjustes({ rotulo, onPress }: { rotulo: string; onPress: () => void }) {
  return (
    <IconButton icone="settings-outline" variante="moldura" rotulo={rotulo} onPress={onPress} />
  );
}
