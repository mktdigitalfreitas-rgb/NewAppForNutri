import type { FichaDoPaciente, Papel, Usuario } from '@/api/tipos';

/**
 * O que fazer com a sessão guardada, na abertura do app.
 *
 * **O defeito que isto conserta.** Até aqui, toda abertura do app ficava presa
 * em "Abrindo…" até `/auth/me` responder — contra uma função com partida a
 * frio, com teto de espera de 20 s. Numa rede ruim, a pessoa que já entrou
 * olhava um texto de carregamento por vários segundos **toda vez**, embora o
 * aparelho já soubesse quem ela é. Medido na régua de `scripts/medir-abertura.mjs`:
 * com a API respondendo em 1,5 s, o conteúdo aparecia 1,53 s depois de o
 * aparelho já ter tudo em mãos.
 *
 * **A regra nova.** Com token E identidade guardados, a tela aparece **antes**
 * da rede, e `/auth/me` vira confirmação em segundo plano. Se a confirmação
 * recusar a sessão (401), aí sim a sessão cai e a pessoa volta para a entrada.
 *
 * **O que isso custa, e por que é aceitável.** Durante um instante — o tempo
 * da confirmação — as chaves e a ficha mostradas podem ser as da abertura
 * anterior. Quem muda esse dado é o nutricionista, do outro lado, e a
 * confirmação chega logo em seguida e corrige a tela. Esperar pela rede para
 * evitar um segundo de dado velho custava **a abertura inteira**.
 *
 * **O que NÃO muda, e é a parte perigosa.** A árvore continua segurada
 * enquanto a sessão não resolve (`carregando`), porque é isso que impede tela
 * protegida de aparecer antes da hora. O que encurtou foi o que "resolver"
 * significa: ler o disco, e não falar com o servidor. E só vale quando o disco
 * tem AS DUAS coisas — sem identidade guardada (app recém-atualizado, arquivo
 * corrompido), a confirmação volta a vir antes da tela, como era.
 *
 * Fica em função pura porque é regra de acesso, e regra de acesso se testa.
 */

/** A identidade que o app guarda no aparelho para abrir sem rede. */
export interface IdentidadeGuardada {
  user: Usuario;
  patient: FichaDoPaciente | null;
  nextStep: 'intake' | 'home' | null;
}

export type DecisaoDeHidratacao =
  /** Não há token: a entrada aparece imediatamente. */
  | { tipo: 'semSessao' }
  /** Há token e identidade: mostra agora e confirma depois. */
  | { tipo: 'mostrarEConfirmar'; token: string; identidade: IdentidadeGuardada }
  /** Há token mas não identidade: confirma antes de mostrar, como antes. */
  | { tipo: 'confirmarAntesDeMostrar'; token: string };

export function decidirHidratacao(estado: {
  token: string | null;
  identidade: IdentidadeGuardada | null;
}): DecisaoDeHidratacao {
  // String vazia conta como ausência: é o mesmo trio de estados do token que
  // `chamarApi` trata (string manda, `''`/`null` recusam).
  if (!estado.token) return { tipo: 'semSessao' };
  if (!estado.identidade) return { tipo: 'confirmarAntesDeMostrar', token: estado.token };
  return { tipo: 'mostrarEConfirmar', token: estado.token, identidade: estado.identidade };
}

const PAPEIS: Papel[] = ['nutritionist', 'patient'];

/**
 * Nunca confiamos no que está em disco.
 *
 * O arquivo pode ter sido escrito por uma versão anterior do app, truncado por
 * disco cheio ou editado à mão num aparelho com root. Uma identidade meio
 * lida é pior do que nenhuma: `decidirRota` leva pelo `role`, e um `role`
 * inventado mandaria a pessoa para a área errada. Qualquer dúvida vira `null`,
 * e aí a abertura volta a confirmar com o servidor antes de mostrar a tela.
 */
export function sanearIdentidade(cru: unknown): IdentidadeGuardada | null {
  if (typeof cru !== 'object' || cru === null) return null;
  const dados = cru as { user?: unknown; patient?: unknown; nextStep?: unknown };
  const usuario = dados.user as Partial<Usuario> | undefined;
  if (!usuario || typeof usuario !== 'object') return null;
  if (typeof usuario.id !== 'number' || !Number.isFinite(usuario.id)) return null;
  if (!PAPEIS.includes(usuario.role as Papel)) return null;
  if (typeof usuario.name !== 'string' || typeof usuario.email !== 'string') return null;

  const paciente = (dados.patient ?? null) as FichaDoPaciente | null;
  // A ficha só é aproveitada se trouxer as chaves: é delas que cada tela do
  // paciente depende para decidir o que mostrar, e uma ficha sem chaves faria
  // a tela esconder tudo até a confirmação chegar.
  const fichaValida =
    paciente !== null &&
    typeof paciente === 'object' &&
    typeof (paciente as { settings?: unknown }).settings === 'object' &&
    (paciente as { settings?: unknown }).settings !== null;

  const passo = dados.nextStep === 'intake' || dados.nextStep === 'home' ? dados.nextStep : null;

  return {
    user: {
      id: usuario.id,
      role: usuario.role as Papel,
      name: usuario.name,
      email: usuario.email,
      mustChangePassword: usuario.mustChangePassword === true,
    },
    patient: fichaValida ? paciente : null,
    nextStep: passo,
  };
}
