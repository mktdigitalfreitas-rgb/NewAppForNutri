import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { findPatientById } from '../data/patients.js';
import { notFound } from '../lib/errors.js';
import { contentTypeOf, isValidPhotoName } from '../lib/photos.js';
import { registrarAcesso } from '../security/auditoria.js';
import { fotoDeRefeicaoRemovida } from '../data/remocoes.js';
import { donaDaFoto, fotoEhRascunho } from '../security/fotos.js';
import { canAccessPatient, requireAuth } from './guards.js';

/**
 * As fotos das refeições são privadas: NUNCA há URL pública (PRD seção 4).
 *
 * Só o paciente dono ou o nutricionista responsável conseguem baixar. E o
 * arquivo só é buscado DEPOIS de a autorização passar — assim um pedido não
 * autorizado não gera nem leitura no Storage.
 *
 * **O que mudou na Rodada 2 (achados A2 e B2).** A dona do arquivo era
 * descoberta por `meal_logs`, e enquanto a refeição não fosse salva a rota
 * entregava a imagem a *qualquer* paciente logado — o fiscal baixou a foto de
 * uma paciente com o token de outro. Agora a dona vem de `donaDaFoto()`, que
 * a conhece desde o upload, e **sem dona conhecida é 404 para todo mundo**,
 * inclusive para pacientes. Errar fechado custa, no pior caso, o dono não ver
 * a própria foto por alguns segundos; errar aberto custa a foto de um
 * paciente na tela de outro.
 */
export async function photoRoutes(app: FastifyInstance): Promise<void> {
  app.get('/photos/:file', { preHandler: requireAuth }, async (request, reply) => {
    const params = z.object({ file: z.string().min(5).max(80) }).parse(request.params);
    if (!isValidPhotoName(params.file)) throw notFound('Foto não encontrada.');

    const donaId = await donaDaFoto(app.db, params.file);
    if (donaId === null) throw notFound('Foto não encontrada.');

    const patient = await findPatientById(app.db, donaId);
    if (!patient || !canAccessPatient(request, patient)) throw notFound('Foto não encontrada.');

    // Rascunho (sem refeição salva) é só da paciente: nem a nutricionista
    // dela o vê. Era o comportamento anterior para a profissional, e a
    // correção de A2 não podia afrouxá-lo de caminho.
    if (request.auth.role !== 'patient' && (await fotoEhRascunho(app.db, params.file))) {
      throw notFound('Foto não encontrada.');
    }

    /**
     * Refeição REMOVIDA (migração 11): a foto fica inalcançável para TODO
     * mundo, inclusive para a dona, até que ela desfaça — e o expurgo a apaga
     * de verdade quando o prazo vence.
     *
     * Por que o arquivo continua no armazenamento durante o prazo: sem os
     * bytes não há desfazer possível, e uma refeição que volta sem a foto é
     * meio desfazer. Por que a dona também não o vê: removido é removido; a
     * única coisa que a remoção deixa para trás é o recibo. O teste de
     * segurança `test/security/fotos.test.ts` exige esse 404, e ele está
     * certo em exigir.
     */
    if (await fotoDeRefeicaoRemovida(app.db, params.file)) {
      throw notFound('Foto não encontrada.');
    }

    // Auditoria (M6): só o acesso da PROFISSIONAL à imagem da paciente. A
    // paciente lendo a própria foto não é compartilhamento de dado com
    // ninguém, e registrar isso encheria a tabela com o uso normal do app —
    // o que esconde justamente o que ela existe para mostrar. O nome do
    // arquivo não entra: ele é a chave que dá acesso à imagem.
    if (request.auth.role !== 'patient') {
      await registrarAcesso(
        app.db,
        {
          actorUserId: request.auth.sub,
          actorRole: request.auth.role,
          patientId: donaId,
          recurso: 'foto',
          acao: request.method,
        },
        (erro) => request.log.error({ erro }, 'falha ao gravar auditoria de acesso'),
      );
    }

    const body = await app.photos.get(params.file);
    if (!body) throw notFound('Foto não encontrada.');

    reply.header('Content-Type', contentTypeOf(params.file));
    reply.header('Cache-Control', 'private, max-age=86400');
    return reply.send(body);
  });
}
