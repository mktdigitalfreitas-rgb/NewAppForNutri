/**
 * As regras puras do envio de PDF: teto, nome e base64.
 *
 * Separadas de `escolher-pdf.ts` porque aquele arquivo importa
 * `expo-document-picker` e `expo-file-system` no topo, e os dois exigem o
 * ambiente do aparelho (`__DEV__`, módulos nativos) já na carga. Com tudo
 * num arquivo só, o runner de nó não consegue sequer importar o módulo — e
 * nenhuma destas decisões, que são as que erram, teria teste.
 */

/**
 * O mesmo teto do servidor (`TETO_DO_ARQUIVO`, em plano-importado.ts).
 *
 * Repetido aqui de propósito: sem isto, um PDF de 40 MB vira 54 MB de JSON
 * que sobe inteiro por uma rede de celular antes de o servidor dizer não. A
 * verificação do servidor continua sendo a que vale; esta só evita a espera.
 */
export const TETO_DO_ARQUIVO = 8 * 1024 * 1024;

export type PdfEscolhido =
  | { tipo: 'cancelado' }
  | { tipo: 'grande'; bytes: number }
  | { tipo: 'nao_e_pdf' }
  | { tipo: 'ilegivel' }
  | { tipo: 'ok'; nome: string; base64: string; bytes: number };

/** O nome do arquivo cabe em 160 caracteres na API; o resto é cortado aqui. */
export function nomeCurto(nome: string): string {
  const limpo = nome.trim() || 'plano.pdf';
  return limpo.length <= 160 ? limpo : `${limpo.slice(0, 150)}.pdf`;
}

/** `true` quando o arquivo se declara PDF pelo tipo ou pela extensão. */
export function pareceSerPdf(nome: string, mimeType?: string): boolean {
  if (mimeType && mimeType.toLowerCase().includes('pdf')) return true;
  return nome.toLowerCase().endsWith('.pdf');
}

/** Tira o prefixo `data:application/pdf;base64,` quando ele vem junto. */
export function semCabecalhoDeDados(base64: string): string {
  return base64.replace(/^data:[^,]*,/, '');
}

