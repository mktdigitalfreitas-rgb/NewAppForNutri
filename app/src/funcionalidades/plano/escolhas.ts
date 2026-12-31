/**
 * As escolhas do paciente dentro do plano: qual variante do dia, e qual
 * equivalente em cada linha.
 *
 * **Elas vivem no aparelho, e só nele.** O plano é da nutricionista; escolher
 * o arroz em vez da batata não é prescrição nova e não tem por que viajar
 * para o servidor. Mandar isso para a API criaria duas coisas ruins de uma
 * vez: um registro do que a pessoa come escolhido por item (que ninguém
 * pediu) e uma tela que precisa de internet para abrir — justamente a tela
 * que a spec 02 mandou funcionar na fila do mercado.
 *
 * A consequência honesta é que trocar de celular perde as escolhas. É o preço
 * certo: sem escolha gravada vale a primeira alternativa, que é a que a
 * nutricionista escreveu primeiro, e no PDF real é sempre a mais comum.
 */
import { useCallback, useEffect, useState } from 'react';
import { gravarGuardado, lerGuardado } from '@/estado/guardado';
import type { EscolhasDoPaciente } from '@/ui/equivalentes';

export interface EscolhasGravadas {
  /** Id da variante do dia, em texto — o mesmo id que o seletor usa. */
  variante?: string | null;
  /** Item do plano → equivalente escolhido. */
  itens: Record<string, string>;
}

const VAZIO: EscolhasGravadas = { itens: {} };

export function chaveDasEscolhas(usuarioId: number): string {
  return `plano.escolhas.v1.${usuarioId}`;
}

/**
 * Normaliza o que veio do disco.
 *
 * Arquivo de versão antiga, meio gravado ou mexido à mão não pode derrubar a
 * tela do plano: o pior caso aceitável é perder as escolhas, nunca ficar sem
 * plano. Daí a conferência campo a campo em vez de confiar no `JSON.parse`.
 */
export function normalizarEscolhas(bruto: unknown): EscolhasGravadas {
  if (typeof bruto !== 'object' || bruto === null) return VAZIO;
  const registro = bruto as Record<string, unknown>;
  const itens: Record<string, string> = {};
  const crus = registro.itens;
  if (typeof crus === 'object' && crus !== null) {
    for (const [chave, valor] of Object.entries(crus as Record<string, unknown>)) {
      if (typeof valor === 'string' && valor.length > 0) itens[chave] = valor;
    }
  }
  const variante = registro.variante;
  return { variante: typeof variante === 'string' ? variante : null, itens };
}

/** As escolhas de linha, no formato que `@/ui` espera. */
export function escolhasDeItens(gravadas: EscolhasGravadas): EscolhasDoPaciente {
  return gravadas.itens;
}

/**
 * Lê, grava e devolve as escolhas.
 *
 * `prontas` existe para a tela não desenhar a primeira alternativa e trocar
 * sozinha um instante depois, que para quem olha parece defeito. Enquanto o
 * disco não respondeu, o plano aparece inteiro — só o seletor espera.
 */
export function useEscolhasDoPlano(usuarioId: number | null) {
  const [escolhas, setEscolhas] = useState<EscolhasGravadas>(VAZIO);
  const [prontas, setProntas] = useState(false);

  useEffect(() => {
    let ativo = true;
    if (usuarioId === null) {
      setEscolhas(VAZIO);
      setProntas(false);
      return;
    }
    void (async () => {
      const bruto = await lerGuardado<unknown>(chaveDasEscolhas(usuarioId));
      if (!ativo) return;
      setEscolhas(normalizarEscolhas(bruto));
      setProntas(true);
    })();
    return () => {
      ativo = false;
    };
  }, [usuarioId]);

  const guardar = useCallback(
    (proximas: EscolhasGravadas) => {
      setEscolhas(proximas);
      if (usuarioId === null) return;
      // Gravação sem `await` de propósito: a tela já mostrou a escolha, e
      // esperar o disco para desenhar faria a folha fechar com atraso.
      void gravarGuardado(chaveDasEscolhas(usuarioId), proximas);
    },
    [usuarioId],
  );

  const escolherVariante = useCallback(
    (variante: string) => guardar({ ...escolhas, variante }),
    [escolhas, guardar],
  );

  const escolherEquivalente = useCallback(
    (itemId: string, equivalenteId: string) =>
      guardar({ ...escolhas, itens: { ...escolhas.itens, [itemId]: equivalenteId } }),
    [escolhas, guardar],
  );

  return { escolhas, prontas, escolherVariante, escolherEquivalente };
}
