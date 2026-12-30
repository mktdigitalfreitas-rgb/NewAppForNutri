import type { FichaDoPaciente, Usuario } from '@/api/tipos';

/**
 * O que fazer com a resposta da confirmação da abertura — e com o "Sair".
 *
 * **Por que este arquivo existe.** As duas correções de segurança da Rodada 4
 * (R4-1, a resposta atrasada que ressuscitava a sessão; R4-2, o aparelho que
 * ficava com o cache de quem levou 401) moravam dentro do `useEffect` do
 * provedor, em `sessao.tsx`. Nenhum teste importa `sessao.tsx` — montar a
 * árvore do Expo no executor custa caro e cobre pouco —, então o fiscal
 * apagou as duas linhas, uma de cada vez, e os 181 testes continuaram verdes.
 * Um conserto que nenhum teste defende é um conserto que volta: o próprio
 * R4-1 nasceu como regressão da rodada que o havia consertado.
 *
 * A saída não é montar React: é tirar do provedor **a decisão** e **a ordem
 * dos efeitos**, que é onde moram os dois defeitos, e deixar lá só a ligação
 * com os `useState`. `decidirConfirmacao` é pura; `aplicarConfirmacao` e
 * `sairDaSessao` recebem os efeitos por parâmetro e são exercitadas com
 * dublês. Os três mutantes do fiscal ficam vermelhos — ver
 * `confirmacao.test.ts`, que descreve cada um deles.
 */

/** O que `/auth/login` e `/auth/me` respondem sobre quem é a pessoa. */
export interface RespostaDeIdentidade {
  user: Usuario;
  patient?: FichaDoPaciente;
  nextStep?: 'intake' | 'home';
}

/** O que a API manda junto da identidade, quando quem entra é paciente. */
export interface DadosDoPaciente {
  ficha: FichaDoPaciente | null;
  proximoPasso: 'intake' | 'home' | null;
}

export function dadosDoPaciente(resposta: RespostaDeIdentidade): DadosDoPaciente {
  return { ficha: resposta.patient ?? null, proximoPasso: resposta.nextStep ?? null };
}

export type AcaoDaConfirmacao =
  /**
   * A pessoa saiu da conta enquanto a confirmação viajava: nada do que voltou
   * vale mais (R4-1). É o caso em que o provedor não pode tocar em NADA.
   */
  | { tipo: 'ignorar' }
  /** A confirmação chegou e vale: a tela passa a mostrar o que o servidor diz. */
  | { tipo: 'aplicar'; token: string; usuario: Usuario; dados: DadosDoPaciente }
  /**
   * 401: token expirado, revogado, ou conta removida pela nutricionista. A
   * sessão cai E o aparelho é esvaziado (R4-2).
   */
  | { tipo: 'derrubarSessao' }
  /**
   * Rede ruim ou servidor fora: a sessão guardada continua valendo. `mostrar`
   * diz se ainda falta liberar a tela com o token do disco (o caso de quem
   * tinha token sem identidade e por isso esperou pela confirmação).
   */
  | { tipo: 'seguirComGuardado'; token: string; mostrar: boolean };

/** O desfecho da chamada a `/auth/me`, como o provedor o vê. */
export type DesfechoDaConfirmacao =
  | { tipo: 'resposta'; resposta: RespostaDeIdentidade }
  | { tipo: 'erro'; sessaoExpirou: boolean };

export function decidirConfirmacao(entrada: {
  desfecho: DesfechoDaConfirmacao;
  /**
   * Consultado AQUI DENTRO, de propósito, e não recebido como valor já lido.
   *
   * Quem chama está logo depois de um `await` de até 8 s; um `boolean` lido
   * antes do `await` congelaria no que valia quando o pedido saiu, que é
   * exatamente o defeito R4-1. Sendo função, a leitura acontece no instante
   * da decisão, por construção.
   */
  aindaVale: () => boolean;
  /** A tela já está na frente da pessoa (hidratação pelo disco)? */
  jaMostrando: boolean;
  /** O token que estava guardado, usado na chamada. */
  token: string;
}): AcaoDaConfirmacao {
  if (entrada.desfecho.tipo === 'erro') {
    // Sessão recusada é o mesmo desfecho de "Sair", e vale mesmo depois de a
    // pessoa já ter saído: esvaziar duas vezes não faz mal, deixar dado de
    // saúde para trás faz.
    if (entrada.desfecho.sessaoExpirou) return { tipo: 'derrubarSessao' };
    // Qualquer outro erro NÃO apaga o token — seria tirar a sessão de quem só
    // está sem internet.
    return {
      tipo: 'seguirComGuardado',
      token: entrada.token,
      mostrar: !entrada.jaMostrando && entrada.aindaVale(),
    };
  }
  // ESTA é a guarda do R4-1. Entre o pedido e a resposta cabem 8 s em que a
  // pessoa pode ter tocado em "Sair"; aplicar agora ressuscitaria a sessão
  // dela e regravaria a identidade no disco que o logout acabou de limpar.
  if (!entrada.aindaVale()) return { tipo: 'ignorar' };
  const resposta = entrada.desfecho.resposta;
  return {
    tipo: 'aplicar',
    token: entrada.token,
    usuario: resposta.user,
    dados: dadosDoPaciente(resposta),
  };
}

/**
 * Os efeitos que o provedor empresta: mexer no disco, no cofre e nos estados.
 *
 * Tudo o que toca o mundo entra por aqui, e é por isso que a ORDEM dos efeitos
 * (que é metade do conserto R4-2) tem teste.
 */
export interface EfeitosDaSessao {
  /** Marca a saída na vigência: nada em viagem volta a valer depois disto. */
  anotarSaida: () => void;
  /** Cancela os lembretes agendados e apaga cache, fila e preferências. */
  esvaziarAparelho: () => Promise<void>;
  /** Grava (ou apaga, com `null`) o token no armazenamento seguro. */
  guardarToken: (token: string | null) => Promise<void>;
  /** Apaga a identidade guardada para a próxima abertura. */
  apagarIdentidade: () => Promise<void>;
  /** Regrava a identidade guardada. */
  anotarIdentidade: (usuario: Usuario, dados: DadosDoPaciente) => Promise<void>;
  /** Põe a sessão confirmada na tela. */
  mostrarSessao: (token: string, usuario: Usuario, dados: DadosDoPaciente) => void;
  /** Libera a tela com o token do disco, sem identidade do servidor. */
  mostrarToken: (token: string) => void;
  /** Zera a sessão na tela. */
  limparSessao: () => void;
  /** Anota o desfecho na régua de abertura. */
  marcar: (rotulo: string) => void;
}

export async function aplicarConfirmacao(
  acao: AcaoDaConfirmacao,
  efeitos: EfeitosDaSessao,
): Promise<void> {
  if (acao.tipo === 'ignorar') return;

  if (acao.tipo === 'aplicar') {
    efeitos.mostrarSessao(acao.token, acao.usuario, acao.dados);
    void efeitos.anotarIdentidade(acao.usuario, acao.dados);
    efeitos.marcar('confirmada');
    return;
  }

  if (acao.tipo === 'derrubarSessao') {
    // A vigência primeiro: o que ainda estiver em viagem não pode voltar a
    // valer depois daqui.
    efeitos.anotarSaida();
    // E o aparelho antes de a sessão sumir da tela — é esta linha que o
    // guardião pediu no R4-2 e que nenhum teste defendia.
    await efeitos.esvaziarAparelho();
    await efeitos.guardarToken(null);
    await efeitos.apagarIdentidade();
    efeitos.limparSessao();
    efeitos.marcar('recusada (401)');
    return;
  }

  if (acao.mostrar) efeitos.mostrarToken(acao.token);
  efeitos.marcar('sem resposta: segue com o guardado');
}

/**
 * "Sair da conta".
 *
 * Três coisas, nesta ordem: a vigência, o aparelho, e só então a sessão na
 * tela. Trocar a ordem ou esquecer uma delas é o achado R4-1 (resposta em
 * viagem que volta) ou o R4-2 (lembretes que continuam tocando).
 */
export async function sairDaSessao(efeitos: {
  anotarSaida: () => void;
  esvaziarAparelho: () => Promise<void>;
  limparTudo: () => Promise<void>;
}): Promise<void> {
  efeitos.anotarSaida();
  await efeitos.esvaziarAparelho();
  await efeitos.limparTudo();
}
