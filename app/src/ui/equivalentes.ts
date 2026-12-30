/**
 * O "ou" do plano alimentar — a estrutura, e a conta de quando ele aparece.
 *
 * **O que o plano real é, e o app ainda não sabia.** O dono mandou o PDF de um
 * plano de verdade. Ele não é uma lista de refeições: é um plano com QUATRO
 * variantes do dia ("Dia a dia opção 1", "Dia a dia opção 2", "2 refs
 * (jejum)", "Dia de ref livre") e, dentro de cada refeição, **cada linha é um
 * conjunto de alternativas ligadas por "ou"**:
 *
 * > 2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g) **ou** 4
 * > colheres de arroz cheias, picada de batata-inglesa assada (240 g) **ou** 4
 * > unidades pequenas de batata cozida (280 g) **ou** 4 fatias médias de
 * > batata doce cozida (280 g) **ou** 6 fatias pequenas de batata doce assada
 * > (240 g) **ou** 1 pegador de macarrão cozido (110 g)
 *
 * Seis alternativas, numa linha só, numa refeição que tem quatro linhas. O
 * almoço inteiro escrito assim passa de 600 caracteres. Imprimir isso no
 * celular é o "paredão" que o app não pode virar.
 *
 * **A decisão de desenho, e o porquê.** A tela mostra UMA alternativa por
 * linha — a escolhida — e nada mais. As outras ficam atrás de um toque, numa
 * folha, onde são uma lista de alvos grandes em vez de um parágrafo. O que
 * sustenta isso é a memória: a escolha de ontem é a sugestão de hoje. Quem
 * come arroz todo dia vê "arroz" todo dia e nunca abre a folha; quem alterna
 * abre uma linha, escolhe, e volta.
 *
 * Três coisas que esta decisão NÃO pode custar, e por isso estão aqui como
 * regra e não como estilo:
 *
 *  1. **O "ou" tem de ser visível sem abrir nada.** Uma linha que parece uma
 *     ordem ("coma 170 g de arroz") quando na verdade é uma escolha entre seis
 *     é pior que o paredão: tira do paciente a liberdade que a nutricionista
 *     escreveu. Daí {@link quantasAlternativas} e o texto "ou mais 5" coladas
 *     na linha, sempre.
 *  2. **Escolher não altera o plano.** A escolha é do paciente, vive no
 *     aparelho dele e não vira prescrição nova. O plano é da nutricionista.
 *  3. **Nada se perde por não escolher.** Sem escolha gravada, vale a primeira
 *     alternativa — que é a que a nutricionista escreveu primeiro, e no PDF
 *     real é sempre a mais comum.
 *
 * Sem React e sem React Native de propósito: é a parte que dá para testar.
 *
 * Observado em apps de planejamento alimentar (App Store, dez/2026) e usado
 * como confirmação, não como fonte: a troca acontece **no item**, não no
 * plano; e as alternativas aparecem por revelação progressiva, nunca de uma
 * vez. Nenhum código ou arte de terceiro foi copiado.
 */

/**
 * Uma alternativa de uma linha do plano. "2 fatias médias de pão de forma
 * integral (50 g)" é uma; o "ou" que vem depois separa a próxima.
 */
export type Equivalente = {
  /** Identidade estável, para a escolha do paciente sobreviver à recarga. */
  id: string;
  /** O alimento, como a nutricionista escreveu. */
  texto: string;
  /**
   * A quantidade, quando o leitor conseguiu separá-la do texto ("170 g").
   * Opcional porque nem toda linha tem: "SALADA A VONTADE" não tem.
   */
  medida?: string | null;
};

/** Uma linha da refeição: um conjunto de equivalentes ligados por "ou". */
export type ItemDoPlano = {
  id: string;
  equivalentes: readonly Equivalente[];
  /**
   * Linha sem escolha e sem medida — "SALADA A VONTADE", "REFEIÇÃO LIVRE".
   * Existe como campo, e não como `equivalentes.length === 1`, porque as duas
   * coisas são diferentes: uma linha de alternativa única ainda é uma
   * quantidade a respeitar; "à vontade" é a ausência dela.
   */
  aVontade?: boolean;
};

/**
 * As escolhas do paciente, por item. Chave = `ItemDoPlano.id`.
 *
 * Um objeto simples, e não uma classe: quem grava é o estado do app, que é do
 * agente funcional. Daqui saem só as contas.
 */
export type EscolhasDoPaciente = Readonly<Record<string, string | undefined>>;

/**
 * A alternativa em vigor nesta linha.
 *
 * Ordem de precedência: o que o paciente escolheu → a primeira que a
 * nutricionista escreveu. Uma escolha gravada que não existe mais (o plano
 * mudou, o item foi reescrito) é tratada como ausente, nunca como erro: o
 * plano novo manda, em silêncio.
 */
export function equivalenteEmVigor(
  item: ItemDoPlano,
  escolhas: EscolhasDoPaciente = {},
): Equivalente | null {
  if (item.equivalentes.length === 0) return null;
  const escolhido = escolhas[item.id];
  return (
    item.equivalentes.find((equivalente) => equivalente.id === escolhido) ??
    item.equivalentes[0] ??
    null
  );
}

/** Quantas alternativas a linha oferece. 1 = não há o que escolher. */
export function quantasAlternativas(item: ItemDoPlano): number {
  return item.equivalentes.length;
}

/**
 * Quantas alternativas estão ESCONDIDAS atrás da que aparece.
 *
 * É o número de "ou mais 5". Zero significa que a linha não tem afordância de
 * troca nenhuma — e não ter afordância quando não há escolha é tão importante
 * quanto tê-la quando há: um botão que abre uma lista de um item só ensina a
 * pessoa a não tocar no botão.
 */
export function quantasEscondidas(item: ItemDoPlano): number {
  return Math.max(0, item.equivalentes.length - 1);
}

/** `true` quando a linha é uma escolha de verdade. */
export function temEscolha(item: ItemDoPlano): boolean {
  return !item.aVontade && item.equivalentes.length > 1;
}

/**
 * A linha foi DECIDIDA pelo paciente, ou está no padrão?
 *
 * Serve a uma diferença visual pequena e honesta: a linha no padrão mostra a
 * sugestão da nutricionista, a decidida mostra a da pessoa. O que isto NÃO
 * pode virar é pendência — não existe "faltam 3 escolhas", não existe
 * contador, não existe cor de alerta. Escolher é opcional por desenho.
 */
export function foiDecidida(item: ItemDoPlano, escolhas: EscolhasDoPaciente = {}): boolean {
  const escolhido = escolhas[item.id];
  return (
    escolhido !== undefined &&
    item.equivalentes.some((equivalente) => equivalente.id === escolhido)
  );
}

/**
 * O texto de uma alternativa numa linha só: alimento e medida.
 *
 * A medida vai DEPOIS do alimento e entre parênteses, como no PDF, porque é
 * assim que a nutricionista escreveu e o paciente vai comparar a tela com o
 * papel que recebeu. Onde não há medida, não se inventa.
 */
export function textoDoEquivalente(equivalente: Equivalente): string {
  const medida = equivalente.medida?.trim();
  return medida ? `${equivalente.texto} (${medida})` : equivalente.texto;
}

/**
 * Uma variante do dia: "Dia a dia opção 1", "2 refs (jejum)", "Dia de ref
 * livre".
 *
 * `resumo` é o que cabe debaixo do nome no seletor — "4 refeições", "2
 * refeições" —, e é opcional porque quem o calcula é quem tem os dados.
 */
export type VarianteDoDia = {
  id: string;
  nome: string;
  resumo?: string | null;
};

/**
 * A variante que vale agora.
 *
 * Mesma precedência da linha: a escolhida, senão a primeira. E a mesma
 * tolerância: uma escolha que não existe mais no plano novo some sem alarde.
 */
export function varianteEmVigor(
  variantes: readonly VarianteDoDia[],
  escolhida?: string | null,
): VarianteDoDia | null {
  if (variantes.length === 0) return null;
  return variantes.find((variante) => variante.id === escolhida) ?? variantes[0] ?? null;
}
