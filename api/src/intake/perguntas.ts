/**
 * AS PERGUNTAS DO PRIMEIRO ACESSO — este arquivo é do nutricionista.
 *
 * O conteúdo abaixo foi **escrito para aprovação e aprovado pelo dono do
 * projeto em 30/12/2026** (rascunho em `docs/TRIAGEM-RASCUNHO-PARA-APROVACAO.md`,
 * decisão §23 em `docs/DECISOES.md`). Até aqui a lista esteve vazia de
 * propósito, e a estrutura toda foi construída em volta dessa possibilidade.
 *
 * O enquadramento é deliberado, e não é da engenharia mudá-lo
 * -----------------------------------------------------------
 * As perguntas falam de **conforto com os NÚMEROS DO APP** — calorias e peso
 * na tela —, e **não** de comportamento alimentar, sintoma ou sofrimento.
 * A decisão que o app precisa apoiar é uma só: "escondo calorias e peso desta
 * pessoa?". Perguntar sobre sintomas exigiria instrumento validado, licença,
 * população-alvo e profissional aplicando — nada disso é esta tela.
 *
 * Se um dia parecer natural "melhorar" isto para perguntar sobre sintomas,
 * pare: essa linha é do profissional, não de quem escreve o código.
 *
 * A REGRA INEGOCIÁVEL continua valendo
 * ------------------------------------
 * Com a lista **vazia**, a função fica desligada de ponta a ponta:
 *
 *   - `GET /me/intake`, `POST /me/intake`, `DELETE /me/intake` e
 *     `GET /patients/:id/intake` respondem **404**;
 *   - `GET /auth/me` e `GET /me` devolvem `nextStep: 'home'`;
 *   - o bloco "Respostas do primeiro acesso" não aparece na ficha.
 *
 * Isso não é história antiga: o dono pode esvaziar a lista a qualquer momento,
 * e `api/test/triagem.test.ts` prova **os dois estados** — uma API montada com
 * lista vazia e outra com esta lista aqui (ver `src/intake/conjunto.ts`).
 *
 * O que NÃO pode entrar aqui: pontuação, faixa, nível, cor, rótulo sobre a
 * pessoa, ou qualquer coisa que o paciente leia como diagnóstico. "Prefiro não
 * responder" e "Pular" são do app, não desta lista.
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

/**
 * Escritas e aprovadas pelo nutricionista dono do app (30/12/2026).
 *
 * Copiadas palavra por palavra do rascunho aprovado. Quem for reescrever:
 * mude o texto, nunca o `code` — o código é o que está gravado no banco, e
 * trocá-lo faz a resposta de ontem virar resposta de pergunta nenhuma.
 */
export const PERGUNTAS: PerguntaDeTriagem[] = [
  {
    code: 'calorias_na_tela',
    texto: 'Ver a quantidade de calorias dos alimentos ajuda ou atrapalha você?',
    opcoes: [
      { code: 'ajuda', texto: 'Ajuda, gosto de acompanhar' },
      { code: 'tanto_faz', texto: 'Tanto faz' },
      { code: 'atrapalha', texto: 'Atrapalha, prefiro não ver' },
    ],
    sugereOcultarNumeros: ['atrapalha'],
  },
  {
    code: 'peso_na_tela',
    texto: 'Como você prefere acompanhar o seu peso?',
    opcoes: [
      { code: 'ver_numero', texto: 'Ver o número' },
      { code: 'so_tendencia', texto: 'Ver só se está subindo ou descendo' },
      { code: 'nao_ver', texto: 'Prefiro não ver peso no app' },
    ],
    sugereOcultarNumeros: ['nao_ver'],
  },
  {
    code: 'comeco_com_menos_numeros',
    texto: 'Você gostaria de começar com menos números na tela?',
    opcoes: [
      { code: 'sim', texto: 'Sim, pelo menos no começo' },
      { code: 'nao', texto: 'Não, pode mostrar tudo' },
    ],
    sugereOcultarNumeros: ['sim'],
  },
  {
    code: 'como_falar',
    // Esta não sugere nada: é preferência de conversa, e quem conduz a
    // conversa é a profissional.
    texto: 'Como você prefere que a sua nutricionista fale sobre o seu progresso?',
    opcoes: [
      { code: 'com_numeros', texto: 'Com números e metas' },
      { code: 'sem_numeros', texto: 'Sem números, falando de como me sinto' },
      { code: 'deixo_com_ela', texto: 'Deixo com ela' },
    ],
  },
];

/** Texto de abertura da tela, também do nutricionista. */
export const TEXTO_DE_ABERTURA =
  'Antes de começar, quero entender como você se sente com números. ' +
  'Não há resposta certa, e você pode pular se preferir.';

export const PREFIRO_NAO_RESPONDER = 'prefiro_nao_responder';
