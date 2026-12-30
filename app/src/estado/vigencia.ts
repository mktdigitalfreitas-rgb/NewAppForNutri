/**
 * Quem pode aplicar o resultado de uma confirmação que já saiu em viagem.
 *
 * A abertura pergunta `/auth/me` em segundo plano e aplica a resposta quando
 * ela chega — até 8 s depois. Nesse intervalo a tela JÁ ESTÁ na frente da
 * pessoa, com o botão "Sair" funcionando. O guarda que existia antes
 * (`vivo`, ligado à desmontagem do provedor) não cobria esse caso: sair do app
 * não desmonta o provedor, então a resposta atrasada reexecutava
 * `setToken/setUsuario` e **regravava a identidade no disco que o logout
 * acabou de limpar** (achado R4-1 do guardião). Num celular emprestado, isso
 * é sair da conta e continuar dentro dela.
 *
 * Daí este controle, que é de propósito pequeno, puro e testado: a saída é
 * DEFINITIVA para a confirmação da abertura. Depois de `anotarSaida()` nada
 * mais do que estava em viagem pode voltar a valer — nem mesmo se a pessoa
 * entrar de novo no mesmo ciclo do app, porque a resposta em viagem é do dono
 * anterior do aparelho.
 */
export interface Vigencia {
  /** O provedor saiu da árvore. */
  desmontou: () => void;
  /** A pessoa tocou em "Sair" (ou a conta foi encerrada). */
  anotarSaida: () => void;
  /** `true` só enquanto o resultado em viagem ainda faz sentido aplicar. */
  aindaVale: () => boolean;
}

export function controleDeVigencia(): Vigencia {
  let desmontado = false;
  let saiu = false;
  return {
    desmontou: () => {
      desmontado = true;
    },
    anotarSaida: () => {
      saiu = true;
    },
    aindaVale: () => !desmontado && !saiu,
  };
}
