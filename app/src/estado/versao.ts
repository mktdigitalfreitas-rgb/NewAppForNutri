/**
 * Que versão este aparelho está rodando — em português, para o rodapé do
 * Perfil.
 *
 * Por que isso existe, e não é enfeite:
 *
 *  1. É a prova visível de que uma atualização pelo ar chegou. Sem ela, a
 *     única forma de saber se uma publicação pegou é adivinhar.
 *  2. Quando alguém relata um problema, o profissional consegue perguntar
 *     "o que aparece no rodapé do seu Perfil?" e saber se o aparelho está
 *     com o pacote da instalação ou com uma atualização, e qual.
 *  3. O identificador curto casa com o manifesto publicado no servidor.
 *
 * A LEITURA dos valores (expo-updates, expo-constants) fica em
 * `versao-instalada.ts`, que fala com o aparelho. AQUI só mora a regra de
 * como isso vira frase — função pura, testada em `versao.test.ts`, como em
 * `rota-inicial.ts` e `acesso.ts`. No navegador a biblioteca de atualizações
 * não roda, e a regra tem de continuar dando uma frase válida: por isso todo
 * campo abaixo aceita ausência.
 */
import { t } from '@/i18n';

export interface DadosDaVersao {
  /** A versão do `app.json` ("1.0.0"). Ausente se não der para ler. */
  versaoDoApp?: string | null;
  /**
   * As atualizações pelo ar estão valendo neste aparelho? É `false` no
   * navegador e durante o desenvolvimento — nesses casos só a versão do app
   * é verdade, e o resto não deve ser afirmado.
   */
  atualizacoesAtivas?: boolean;
  /** Está rodando o pacote que veio dentro do APK (e não um baixado)? */
  pacoteDaInstalacao?: boolean;
  /** Quando a atualização em uso foi publicada. */
  publicadaEm?: Date | null;
  /** O identificador completo da atualização; mostramos só o começo. */
  identificador?: string | null;
}

export interface TextoDaVersao {
  /** "Versão 1.0.0" — sempre presente. */
  versao: string;
  /**
   * "Atualização de 30/12/2026 · código a1b2c3d4" ou "Conteúdo original da
   * instalação". `null` quando não há nada honesto a dizer (navegador).
   */
  origem: string | null;
}

/** Quantos caracteres do identificador cabem sem virar ruído. */
const TAMANHO_DO_CODIGO = 8;

/** "30/12/2026", no fuso do aparelho — é a data que a pessoa reconhece. */
export function dataDaAtualizacao(quando: Date | null | undefined): string | null {
  if (!(quando instanceof Date) || Number.isNaN(quando.getTime())) return null;
  const dia = String(quando.getDate()).padStart(2, '0');
  const mes = String(quando.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${quando.getFullYear()}`;
}

/**
 * O começo do identificador, só com o que serve para casar com o manifesto.
 * Um UUID inteiro no rodapé é ruído; oito caracteres bastam para conferir.
 */
export function codigoCurto(identificador: string | null | undefined): string | null {
  if (typeof identificador !== 'string') return null;
  const limpo = identificador.trim().toLowerCase();
  if (limpo.length === 0) return null;
  return limpo.slice(0, TAMANHO_DO_CODIGO);
}

export function textoDaVersao(dados: DadosDaVersao): TextoDaVersao {
  const numero = typeof dados.versaoDoApp === 'string' ? dados.versaoDoApp.trim() : '';
  const versao = numero.length > 0 ? t('versao.app', { versao: numero }) : t('versao.appDesconhecida');

  // Sem atualizações valendo (navegador, desenvolvimento), afirmar qualquer
  // coisa sobre "pacote" ou "atualização" seria mentira: só a versão.
  if (dados.atualizacoesAtivas !== true) return { versao, origem: null };

  const data = dataDaAtualizacao(dados.publicadaEm);
  const codigo = codigoCurto(dados.identificador);

  let frase: string;
  if (dados.pacoteDaInstalacao === true) {
    frase = data ? t('versao.instalacaoComData', { data }) : t('versao.instalacao');
  } else {
    frase = data ? t('versao.atualizacaoComData', { data }) : t('versao.atualizacao');
  }

  return { versao, origem: codigo ? `${frase} · ${t('versao.codigo', { codigo })}` : frase };
}

/** As duas linhas numa só, para onde couber apenas um texto. */
export function versaoEmUmaLinha(dados: DadosDaVersao): string {
  const { versao, origem } = textoDaVersao(dados);
  return origem ? `${versao} · ${origem}` : versao;
}
