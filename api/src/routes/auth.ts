import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  createPatient,
  ensureInviteCode,
  findInviteCode,
  findPatientByUserId,
  getSettings,
} from '../data/patients.js';
import { ensureQuickReplies } from '../data/messages.js';
import {
  createUser,
  deleteUser,
  findUserByEmail,
  findUserById,
  listConsents,
  recordConsent,
  updatePassword,
  updateUserProfile,
} from '../data/users.js';
import { badRequest, conflict, notFound, unauthorized } from '../lib/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { requireAuth } from './guards.js';
import { patientForSelf, publicUser } from './presenters.js';

/** Versão do termo de uso e privacidade em vigor. */
export const CONSENT_VERSION = '2026-01';

const emailSchema = z
  .string()
  .trim()
  .min(5, 'Informe um e-mail válido.')
  .max(160)
  .email('Informe um e-mail válido.');

const passwordSchema = z
  .string()
  .min(6, 'A senha precisa de pelo menos 6 caracteres.')
  .max(200);

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const sign = (id: number, role: 'nutritionist' | 'patient'): string =>
    app.jwt.sign({ sub: id, role });

  /**
   * Cadastro do NUTRICIONISTA. O paciente não se cadastra por aqui: ou o
   * profissional o cria, ou ele entra com o Código do Profissional.
   */
  app.post('/auth/register', async (request, reply) => {
    const body = z
      .object({
        name: z.string().trim().min(2, 'Informe o seu nome.').max(120),
        email: emailSchema,
        password: passwordSchema,
      })
      .parse(request.body);

    if (await findUserByEmail(app.db, body.email)) {
      throw conflict('Já existe uma conta com este e-mail.');
    }

    const user = await createUser(app.db, {
      role: 'nutritionist',
      name: body.name,
      email: body.email,
      passwordHash: await hashPassword(body.password),
    });
    await recordConsent(app.db, user.id, CONSENT_VERSION);
    await ensureQuickReplies(app.db, user.id);
    const invite = await ensureInviteCode(app.db, user.id);

    return reply.code(201).send({
      token: sign(user.id, 'nutritionist'),
      user: publicUser(user),
      inviteCode: { code: invite.code, pin: invite.pin },
    });
  });

  /**
   * Cadastro do PACIENTE com o Código do Profissional.
   *
   * Entra como `pending`: aparece na lista do nutricionista esperando aceite.
   * Assim ninguém com o código solto cai direto na agenda de um profissional
   * como paciente ativo.
   */
  app.post('/auth/register-patient', async (request, reply) => {
    const body = z
      .object({
        name: z.string().trim().min(2, 'Informe o seu nome.').max(120),
        email: emailSchema,
        password: passwordSchema,
        code: z.string().trim().min(4, 'Informe o Código do Profissional.').max(16),
        pin: z.string().trim().min(3, 'Informe o PIN.').max(8),
      })
      .parse(request.body);

    const invite = await findInviteCode(app.db, body.code);
    // Mesma mensagem para código inexistente e PIN errado: contar a diferença
    // ajudaria quem está tentando adivinhar.
    if (!invite || invite.pin !== body.pin.trim()) {
      throw badRequest('Código do Profissional ou PIN incorreto. Confira com o seu nutricionista.');
    }
    if (await findUserByEmail(app.db, body.email)) {
      throw conflict('Já existe uma conta com este e-mail.');
    }

    const user = await createUser(app.db, {
      role: 'patient',
      name: body.name,
      email: body.email,
      passwordHash: await hashPassword(body.password),
    });
    await recordConsent(app.db, user.id, CONSENT_VERSION);
    const patient = await createPatient(app.db, {
      userId: user.id,
      nutritionistId: invite.nutritionist_id,
      status: 'pending',
    });

    return reply.code(201).send({
      token: sign(user.id, 'patient'),
      user: publicUser(user),
      patientId: patient.id,
      status: patient.status,
      message: 'Cadastro enviado. Seu nutricionista vai confirmar o seu acesso.',
    });
  });

  /**
   * Entrada.
   *
   * E-mail inexistente e senha errada devolvem exatamente a mesma resposta.
   * Diferenciar as duas revelaria quem tem conta no sistema — num app de
   * saúde, saber que alguém é paciente de um nutricionista já é informação
   * que não nos cabe entregar.
   */
  app.post('/auth/login', async (request) => {
    const body = z
      .object({ email: z.string().trim().min(1), password: z.string().min(1) })
      .parse(request.body);

    const user = await findUserByEmail(app.db, body.email);
    const ok = user ? await verifyPassword(body.password, user.password_hash) : false;
    if (!user || !ok) {
      throw unauthorized('E-mail ou senha incorretos.');
    }

    const response: Record<string, unknown> = {
      token: sign(user.id, user.role),
      user: publicUser(user),
    };
    if (user.role === 'patient') {
      const patient = await findPatientByUserId(app.db, user.id);
      if (patient) {
        response.patient = patientForSelf(patient, await getSettings(app.db, patient.id));
      }
    }
    return response;
  });

  /** Quem sou eu — usado pelo app ao abrir, para validar a sessão guardada. */
  app.get('/auth/me', { preHandler: requireAuth }, async (request) => {
    const user = await findUserById(app.db, request.auth.sub);
    if (!user) throw unauthorized();

    const response: Record<string, unknown> = {
      user: publicUser(user),
      consents: await listConsents(app.db, user.id),
      consentVersion: CONSENT_VERSION,
    };
    if (user.role === 'patient') {
      const patient = await findPatientByUserId(app.db, user.id);
      if (patient) {
        response.patient = patientForSelf(patient, await getSettings(app.db, patient.id));
      }
    } else {
      const invite = await ensureInviteCode(app.db, user.id);
      response.inviteCode = { code: invite.code, pin: invite.pin };
    }
    return response;
  });

  /**
   * Troca de senha. Exige a senha atual, EXCETO no primeiro acesso do
   * paciente, que entrou com uma senha provisória que ele não escolheu.
   */
  app.post('/auth/change-password', { preHandler: requireAuth }, async (request) => {
    const body = z
      .object({
        currentPassword: z.string().optional(),
        newPassword: passwordSchema,
      })
      .parse(request.body);

    const user = await findUserById(app.db, request.auth.sub);
    if (!user) throw unauthorized();

    if (user.must_change_password !== 1) {
      if (!body.currentPassword) throw badRequest('Informe a sua senha atual.');
      if (!(await verifyPassword(body.currentPassword, user.password_hash))) {
        throw badRequest('A senha atual está incorreta.');
      }
    }
    if (body.newPassword === body.currentPassword) {
      throw badRequest('A nova senha precisa ser diferente da atual.');
    }

    await updatePassword(app.db, user.id, await hashPassword(body.newPassword));
    return { ok: true, message: 'Senha alterada.' };
  });

  /** Aceite do termo de uso e privacidade (LGPD). */
  app.post('/auth/consent', { preHandler: requireAuth }, async (request) => {
    const body = z
      .object({ version: z.string().trim().min(1).max(40).default(CONSENT_VERSION) })
      .parse(request.body ?? {});
    await recordConsent(app.db, request.auth.sub, body.version);
    return { ok: true, version: body.version };
  });

  app.patch('/auth/profile', { preHandler: requireAuth }, async (request) => {
    const body = z
      .object({
        name: z.string().trim().min(2).max(120).optional(),
        email: emailSchema.optional(),
      })
      .parse(request.body);

    if (body.email) {
      const existing = await findUserByEmail(app.db, body.email);
      if (existing && existing.id !== request.auth.sub) {
        throw conflict('Já existe uma conta com este e-mail.');
      }
    }
    await updateUserProfile(app.db, request.auth.sub, body);
    const user = await findUserById(app.db, request.auth.sub);
    if (!user) throw notFound('Conta não encontrada.');
    return { user: publicUser(user) };
  });

  /**
   * Exclusão da própria conta — direito do titular na LGPD.
   *
   * Pede a senha de novo: é irreversível, e um token roubado não deve bastar
   * para apagar o histórico clínico de alguém. As cascatas do banco levam
   * ficha, diário, mensagens e fotos referenciadas.
   */
  app.delete('/auth/me', { preHandler: requireAuth }, async (request) => {
    const body = z
      .object({ password: z.string().min(1, 'Confirme a sua senha para excluir a conta.') })
      .parse(request.body);

    const user = await findUserById(app.db, request.auth.sub);
    if (!user) throw unauthorized();
    if (!(await verifyPassword(body.password, user.password_hash))) {
      throw badRequest('A senha está incorreta.');
    }

    await deleteUser(app.db, user.id);
    return { ok: true, message: 'Sua conta e os seus dados foram excluídos.' };
  });
}
