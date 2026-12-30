import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  createPatient,
  DIGITOS_DO_PIN,
  ensureInviteCode,
  findInviteCode,
  findPatientByUserId,
  getSettings,
  limparErrosDePin,
  registrarErroDePin,
  segundosDeBloqueio,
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
import { proximoPassoDoPaciente } from '../intake/proximo-passo.js';
import { badRequest, conflict, notFound, tooManyRequests, unauthorized } from '../lib/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { problemaNaSenha, TAMANHO_MINIMO_DE_SENHA } from '../security/senhas.js';
import { epocaDaConta, revogarSessoes } from '../security/sessoes.js';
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

/** A mesma frase de `problemaNaSenha`, para o zod não responder em inglês. */
const MENSAGEM_DE_TAMANHO =
  `A senha precisa de pelo menos ${TAMANHO_MINIMO_DE_SENHA} caracteres. ` +
  'Três palavras que só você junta já servem.';

/**
 * Política mínima de senha. O mínimo era 6 e `123456` era aceito (achado
 * B1); as regras agora moram em `src/security/senhas.ts`, num lugar só, para
 * cadastro e troca de senha não divergirem.
 */
const passwordSchema = z
  .string()
  // As mensagens vêm escritas: sem elas o zod respondia em inglês cru — a
  // paciente lia "Too small: expected string to have >=10 characters" na tela
  // do primeiro acesso (achado A5).
  .min(TAMANHO_MINIMO_DE_SENHA, MENSAGEM_DE_TAMANHO)
  .max(200, 'A senha é longa demais. Use até 200 caracteres.')
  .superRefine((valor, ctx) => {
    const problema = problemaNaSenha(valor);
    if (problema) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problema });
  });

/**
 * Hash de referência, para o login custar o MESMO tempo com e-mail que
 * existe e com e-mail que não existe (achado M2).
 *
 * Sem ele, o bcrypt simplesmente não rodava quando a conta não existia:
 * medido em ~100× de diferença em produção. O tempo respondia a pergunta que
 * a mensagem se recusa a responder — *esta pessoa tem conta neste app de
 * nutrição* —, que num app de saúde é dado sensível.
 *
 * Calculado uma vez por processo, sob demanda, para não atrasar a subida.
 */
let hashFantasma: Promise<string> | null = null;
const referenciaDeTempo = (): Promise<string> => {
  hashFantasma ??= hashPassword(randomBytes(24).toString('hex'));
  return hashFantasma;
};

export async function authRoutes(app: FastifyInstance): Promise<void> {
  /**
   * O token carrega o contador de sessão da conta (`epoch`). Sem ele não há
   * como revogar nada: ver `src/security/sessoes.ts` e o achado M4.
   */
  const sign = (id: number, role: 'nutritionist' | 'patient', epoch = 0): string =>
    app.jwt.sign({ sub: id, role, epoch });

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
        // Seis dígitos, nada de letra nem de tamanho variável (achado R17).
        // Códigos antigos de 4 dígitos são trocados por 6 na primeira vez
        // que a nutricionista abre o próprio código (`ensureInviteCode`).
        pin: z
          .string()
          .trim()
          .regex(new RegExp(`^\\d{${DIGITOS_DO_PIN}}$`), `O PIN tem ${DIGITOS_DO_PIN} dígitos.`),
      })
      .parse(request.body);

    const invite = await findInviteCode(app.db, body.code);

    /**
     * Bloqueio por CÓDIGO, não por endereço (achado L2/R17).
     *
     * O balde de taxa é por IP e não serve aqui: quem adivinha PIN troca de
     * IP. O contador fica na linha do código, então a tentativa número seis
     * é recusada venha de onde vier. A mensagem diz que está bloqueado e por
     * quanto tempo — esconder isso só faria a nutricionista legítima achar
     * que o PIN dela parou de funcionar.
     */
    if (invite) {
      const espera = segundosDeBloqueio(invite);
      if (espera > 0) {
        throw tooManyRequests(
          `Muitas tentativas com este Código do Profissional. Tente de novo em ${Math.ceil(espera / 60)} minuto(s).`,
        );
      }
    }

    // Mesma mensagem para código inexistente e PIN errado: contar a diferença
    // ajudaria quem está tentando adivinhar.
    if (!invite || invite.pin !== body.pin.trim()) {
      if (invite) await registrarErroDePin(app.db, invite.code);
      throw badRequest('Código do Profissional ou PIN incorreto. Confira com o seu nutricionista.');
    }
    await limparErrosDePin(app.db, invite.code);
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
    // O bcrypt roda SEMPRE, inclusive contra o hash de referência quando a
    // conta não existe: é o que iguala o tempo das duas respostas.
    const ok = await verifyPassword(
      body.password,
      user?.password_hash ?? (await referenciaDeTempo()),
    );
    if (!user || !ok) {
      throw unauthorized('E-mail ou senha incorretos.');
    }

    const response: Record<string, unknown> = {
      token: sign(user.id, user.role, (await epocaDaConta(app.db, user.id)) ?? 0),
      user: publicUser(user),
    };
    if (user.role === 'patient') {
      const patient = await findPatientByUserId(app.db, user.id);
      if (patient) {
        // As chaves e o próximo passo viajam JUNTO com a entrada de propósito:
        // com eles aqui, as abas do paciente abrem sem pedir `GET /me` — uma
        // ida e volta a menos na abertura do app (item 4 do desempenho).
        response.patient = patientForSelf(patient, await getSettings(app.db, patient.id));
        response.nextStep = await proximoPassoDoPaciente(app.db, patient.id, app.triagem);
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
        response.nextStep = await proximoPassoDoPaciente(app.db, patient.id, app.triagem);
      }
    } else {
      const invite = await ensureInviteCode(app.db, user.id);
      response.inviteCode = { code: invite.code, pin: invite.pin };
    }
    return response;
  });

  /**
   * Troca de senha.
   *
   * A senha atual é exigida sempre que a pessoa já escolheu uma. No primeiro
   * acesso do paciente — que entrou com a provisória que o profissional lhe
   * passou — ela é OPCIONAL, mas **conferida quando vem**.
   *
   * Esta última parte é o conserto desta rodada. A tela do primeiro acesso
   * mostra o campo "senha atual" e o enviava; o servidor nem olhava, porque o
   * ramo inteiro ficava atrás de `must_change_password !== 1`. Era um campo
   * decorativo: a pessoa digitava qualquer coisa e passava. Agora, se o campo
   * vier preenchido, ele tem de bater — em qualquer um dos dois casos. Vir
   * vazio continua valendo no primeiro acesso, porque quem está ali já provou
   * que tinha a senha provisória: foi com ela que entrou.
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

    const senhaAtual = (body.currentPassword ?? '').length > 0 ? body.currentPassword! : null;
    if (user.must_change_password !== 1 && senhaAtual === null) {
      throw badRequest('Informe a sua senha atual.');
    }
    if (senhaAtual !== null && !(await verifyPassword(senhaAtual, user.password_hash))) {
      throw badRequest('A senha atual está incorreta.');
    }
    if (body.newPassword === body.currentPassword) {
      throw badRequest('A nova senha precisa ser diferente da atual.');
    }

    await updatePassword(app.db, user.id, await hashPassword(body.newPassword));
    // Trocar a senha derruba TODAS as sessões abertas, inclusive a que está
    // fazendo a troca. É o que a pessoa espera quando troca a senha com medo
    // de alguém ter copiado o acesso — e até esta rodada não acontecia
    // (achado M4). O app recebe o token novo abaixo e segue sem relogar.
    const epoca = await revogarSessoes(app.db, user.id);
    return {
      ok: true,
      message: 'Senha alterada. As outras sessões foram desconectadas.',
      token: sign(user.id, user.role, epoca),
    };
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
