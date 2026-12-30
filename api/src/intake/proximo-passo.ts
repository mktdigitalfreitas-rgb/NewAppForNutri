import { listIntakeAnswers } from '../data/intake.js';
import type { Db } from '../db/index.js';
import type { ConjuntoDeTriagem } from './conjunto.js';

export type ProximoPasso = 'intake' | 'home';

/**
 * O que o app faz a seguir, depois de entrar.
 *
 * Mora aqui, e não dentro de uma rota, porque TRÊS respostas precisam dele:
 * `POST /auth/login`, `GET /auth/me` e `GET /me`. Mandá-lo já na entrada é o
 * que permite ao app abrir as abas do paciente sem uma ida e volta extra ao
 * servidor só para perguntar "e agora?" — eram três degraus em série na
 * abertura (item 4 da medição de desempenho), agora são dois.
 *
 * Com a lista de perguntas vazia a triagem está desligada de ponta a ponta e a
 * resposta é sempre `'home'`, sem tocar no banco.
 */
export async function proximoPassoDoPaciente(
  db: Db,
  patientId: number,
  triagem: ConjuntoDeTriagem,
): Promise<ProximoPasso> {
  if (!triagem.ativa) return 'home';
  const respostas = await listIntakeAnswers(db, patientId);
  // A triagem é feita UMA vez: quem já respondeu não é perguntado de novo.
  return respostas.length > 0 ? 'home' : 'intake';
}
