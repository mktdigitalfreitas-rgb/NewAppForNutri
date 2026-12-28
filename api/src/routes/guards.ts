import type { FastifyReply, FastifyRequest } from 'fastify';
import { findPatientByUserId } from '../data/patients.js';
import { sessaoRevogada } from '../security/sessoes.js';
import type { PatientWithUser } from '../data/types.js';
import { forbidden, notFound, unauthorized } from '../lib/errors.js';

/**
 * Confere o token e preenche `request.auth`.
 *
 * O erro é sempre a mesma mensagem, qualquer que seja o motivo (token
 * ausente, expirado, assinatura errada, sessão revogada): o cliente não
 * precisa saber qual foi, e contar a diferença só ajudaria quem está
 * tentando adivinhar.
 *
 * A assinatura válida deixou de ser suficiente: um token emitido antes de a
 * conta revogar as sessões não vale mais (achado M4). Custa uma leitura de
 * usuário por requisição; é o preço de poder derrubar uma sessão copiada
 * sem reescrever a autenticação.
 */
export async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    throw unauthorized();
  }
  request.auth = request.user;
  if (await sessaoRevogada(request.server.db, request.auth.sub, request.auth.epoch)) {
    throw unauthorized();
  }
}

export async function requireNutritionist(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  await requireAuth(request, reply);
  if (request.auth.role !== 'nutritionist') {
    throw forbidden('Esta área é do nutricionista.');
  }
}

export async function requirePatient(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  await requireAuth(request, reply);
  if (request.auth.role !== 'patient') {
    throw forbidden('Esta área é do paciente.');
  }
}

/**
 * Quem está pedindo pode ver esta ficha?
 *
 * O paciente só vê a própria; o nutricionista só vê quem é dele. É a regra
 * central de autorização do sistema, e por isso mora numa função só — para
 * ser impossível uma rota implementá-la "quase igual".
 */
export function canAccessPatient(request: FastifyRequest, patient: PatientWithUser): boolean {
  if (request.auth.role === 'nutritionist') {
    return patient.nutritionist_id === request.auth.sub;
  }
  return patient.user_id === request.auth.sub;
}

/**
 * A ficha do paciente logado.
 *
 * `notFound` e não `forbidden` de propósito: quem não tem acesso não deve
 * descobrir que o recurso existe.
 */
export async function currentPatient(
  request: FastifyRequest,
  db: Parameters<typeof findPatientByUserId>[0],
): Promise<PatientWithUser> {
  const patient = await findPatientByUserId(db, request.auth.sub);
  if (!patient) throw notFound('Ficha de paciente não encontrada.');
  return patient;
}
