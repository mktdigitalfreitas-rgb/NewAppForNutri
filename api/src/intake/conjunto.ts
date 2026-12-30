import type { PerguntaDeTriagem } from './perguntas.js';
import { PREFIRO_NAO_RESPONDER } from './perguntas.js';

/**
 * O CONJUNTO de perguntas em uso, como objeto — e não como módulo global.
 *
 * Por que isto existe: a triagem tem **dois estados**, e os dois precisam de
 * prova. Com a lista vazia a função fica desligada de ponta a ponta (decisão
 * §23); com a lista escrita, cada rota responde. Enquanto as perguntas eram
 * lidas direto do módulo, a suíte só conseguia provar o estado em que o
 * módulo estivesse — preencher o arquivo derrubava quatro testes que eram
 * justamente o guarda-corpo do estado desligado.
 *
 * Agora o conjunto entra pelo `buildApp` (como o banco e o destino das
 * fotos), e o teste constrói uma API com lista vazia e outra com lista
 * escrita. As duas provas convivem.
 *
 * O que este objeto **não** faz, e não pode passar a fazer: somar, pontuar,
 * classificar, devolver faixa, nível ou rótulo. Ele responde "existe
 * pergunta?", "qual é o texto?", "esta resposta é uma das opções?" e "alguma
 * resposta SUGERE esconder os números?" — sim ou não, para o profissional
 * decidir.
 */
export interface ConjuntoDeTriagem {
  /** A função está ligada? É a primeira pergunta de toda rota. */
  ativa: boolean;
  /** Texto de abertura da tela, escrito pelo nutricionista. */
  intro: string;
  perguntas: PerguntaDeTriagem[];
  acharPergunta(code: string): PerguntaDeTriagem | undefined;
  /** A resposta é uma das opções escritas pelo nutricionista? */
  respostaValida(questionCode: string, answerCode: string): boolean;
  /**
   * Alguma resposta sugere desligar "mostrar calorias" e "mostrar peso"?
   *
   * Sugestão, nunca ação: o app jamais muda uma chave sozinho.
   */
  sugereOcultarNumeros(respostas: { question_code: string; answer_code: string }[]): boolean;
}

export function conjuntoDeTriagem(
  perguntas: PerguntaDeTriagem[],
  intro = '',
): ConjuntoDeTriagem {
  const acharPergunta = (code: string): PerguntaDeTriagem | undefined =>
    perguntas.find((pergunta) => pergunta.code === code);

  return {
    ativa: perguntas.length > 0,
    intro,
    perguntas,
    acharPergunta,
    respostaValida(questionCode, answerCode) {
      const pergunta = acharPergunta(questionCode);
      if (!pergunta) return false;
      // `prefiro_nao_responder` é do app, não da lista do profissional, e por
      // isso vale para qualquer pergunta.
      if (answerCode === PREFIRO_NAO_RESPONDER) return true;
      return pergunta.opcoes.some((opcao) => opcao.code === answerCode);
    },
    sugereOcultarNumeros(respostas) {
      return respostas.some((resposta) =>
        acharPergunta(resposta.question_code)?.sugereOcultarNumeros?.includes(resposta.answer_code),
      );
    },
  };
}
