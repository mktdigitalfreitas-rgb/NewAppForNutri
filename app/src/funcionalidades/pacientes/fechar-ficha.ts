import type { useRouter } from 'expo-router';

type Roteador = ReturnType<typeof useRouter>;

/**
 * Fechar a ficha de um paciente — pelo botão, pelo Esc, por onde for.
 *
 * `router.back()` sozinho não basta e o defeito só aparece no caso que mais
 * importa: quem abre a ficha por um **link colado** não tem para onde voltar,
 * porque a pilha nasceu ali. O botão ficava inerte exatamente para quem chegou
 * de fora. Com o desvio, fechar sempre devolve a lista.
 */
export function fecharFicha(router: Roteador): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(nutricionista)');
}
