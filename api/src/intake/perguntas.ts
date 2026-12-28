/**
 * AS PERGUNTAS DO PRIMEIRO ACESSO — este arquivo é do nutricionista.
 *
 * Ele está **vazio de propósito**, e isso é uma decisão registrada do dono do
 * projeto (`docs/DECISOES.md` §23, BOARD §4.2), não um esquecimento.
 *
 * Por que vazio
 * -------------
 * A spec 10 (`docs/agentes/specs/10-triagem-de-risco-alimentar.md`) proíbe que
 * a engenharia escreva estas perguntas, e com razão: perguntar a alguém sobre
 * a relação dela com comida e com peso, mal formulado, faz mal. Instrumento
 * clínico validado tem licença, população-alvo e regra de aplicação. Isso é
 * decisão de profissional habilitado.
 *
 * A REGRA INEGOCIÁVEL
 * -------------------
 * Com a lista vazia, a função fica **desligada de ponta a ponta**:
 *
 *   - `GET /me/intake`, `POST /me/intake`, `DELETE /me/intake` e
 *     `GET /patients/:id/intake` respondem **404**;
 *   - `GET /auth/me` devolve `nextStep: 'home'`, então o primeiro acesso vai
 *     da troca de senha direto para a tela Hoje;
 *   - o bloco "Respostas do primeiro acesso" não aparece na ficha.
 *
 * Nada de tela em branco com um botão "pular": isso é pior do que não ter a
 * função — o paciente leva um susto sem motivo e o nutricionista acha que
 * perguntou alguma coisa. `api/test/triagem.test.ts` prova cada uma dessas
 * quatro afirmações, e continua provando quando as perguntas forem escritas.
 *
 * Como preencher, quando chegar o dia
 * -----------------------------------
 * Três a cinco perguntas, de escolha simples, cada uma com uma opção neutra.
 * O app acrescenta sozinho "Prefiro não responder" em todas e "Pular" no
 * rodapé — não escreva essas duas aqui.
 *
 *   export const PERGUNTAS: PerguntaDeTriagem[] = [
 *     {
 *       code: 'numeros',
 *       texto: '<escrito pelo nutricionista>',
 *       opcoes: [
 *         { code: 'a', texto: '<…>' },
 *         { code: 'b', texto: '<…>' },
 *       ],
 *       // `sugereOcultarNumeros` NÃO é um escore: é a resposta que faz o app
 *       // SUGERIR ao profissional desligar calorias e peso. A decisão
 *       // continua sendo sempre dele; o app nunca muda uma chave sozinho.
 *       sugereOcultarNumeros: ['b'],
 *     },
 *   ];
 *
 * O que NÃO pode entrar aqui: pontuação, faixa, nível, cor, rótulo sobre a
 * pessoa, ou qualquer coisa que o paciente leia como diagnóstico.
 */

export interface OpcaoDeTriagem {
  /** Código curto e estável. É o que vai para o banco, nunca o texto. */
  code: string;
  texto: string;
}

export interface PerguntaDeTriagem {
  code: string;
  texto: string;
  opcoes: OpcaoDeTriagem[];
  /**
   * Respostas que fazem o app SUGERIR ao nutricionista desligar "mostrar
   * calorias" e "mostrar peso". Sugestão, nunca ação automática.
   */
  sugereOcultarNumeros?: string[];
}

/** Escrito e aprovado pelo nutricionista dono do app. Hoje: vazio. */
export const PERGUNTAS: PerguntaDeTriagem[] = [];

/** Texto de abertura da tela, também do nutricionista. */
export const TEXTO_DE_ABERTURA = '';

/**
 * A função está ligada? É a pergunta que toda rota faz antes de qualquer
 * outra coisa.
 */
export function triagemAtiva(): boolean {
  return PERGUNTAS.length > 0;
}

export function acharPergunta(code: string): PerguntaDeTriagem | undefined {
  return PERGUNTAS.find((pergunta) => pergunta.code === code);
}

/** A resposta é uma das opções escritas pelo nutricionista? */
export function respostaValida(questionCode: string, answerCode: string): boolean {
  const pergunta = acharPergunta(questionCode);
  if (!pergunta) return false;
  // `prefiro_nao_responder` é do app, não da lista do profissional, e por
  // isso vale para qualquer pergunta.
  if (answerCode === PREFIRO_NAO_RESPONDER) return true;
  return pergunta.opcoes.some((opcao) => opcao.code === answerCode);
}

export const PREFIRO_NAO_RESPONDER = 'prefiro_nao_responder';

/**
 * Alguma resposta sugere desligar os números?
 *
 * Note o que esta função NÃO faz: não soma, não pontua e não devolve grau.
 * Devolve sim ou não, para o app mostrar uma sugestão ao profissional.
 */
export function sugereOcultarNumeros(
  respostas: { question_code: string; answer_code: string }[],
): boolean {
  return respostas.some((resposta) =>
    acharPergunta(resposta.question_code)?.sugereOcultarNumeros?.includes(resposta.answer_code),
  );
}
