import { useEffect } from 'react';
import { Platform } from 'react-native';
import { marca } from '@/tema';

/**
 * O título da aba do navegador — a camada 2 do quadro `papeis`.
 *
 * **Por que isto importa mais do que parece.** No celular é um app, uma conta,
 * e a tela inteira é diferente. No navegador o dono tem duas abas parecidas, o
 * mesmo endereço e a mesma cor — e um clique errado é anotar na pessoa errada
 * ou mandar mensagem como quem não é. Com o título escrito, "Pacientes · Ana
 * (nutri)" e "Hoje · Marcos" ficam distinguíveis sem um clique sequer.
 *
 * Custo quase zero e é o que mais evita erro no dia a dia — por isso entrou
 * junto da camada 1 (a identidade no rodapé do trilho), enquanto a camada 3
 * (trocar de conta com um clique) ficou de fora: duas sessões vivas no mesmo
 * navegador é a maior fonte possível de dado trocado.
 *
 * No nativo não faz nada. Nem tenta: não há aba nenhuma.
 */
export function useTituloDaPagina(partes: readonly (string | null | undefined)[]): void {
  // A dependência é o texto já montado: uma lista nova a cada render faria o
  // efeito rodar a cada quadro.
  const escritas = partes.filter((p): p is string => !!p && p.length > 0);
  const titulo = escritas.length > 0 ? `${escritas.join(' · ')} — ${marca.nome}` : marca.nome;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof document === 'undefined') return;
    document.title = titulo;
  }, [titulo]);
}
