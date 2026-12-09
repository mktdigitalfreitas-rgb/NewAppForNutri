import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { findPatientById } from '../data/patients.js';
import { notFound } from '../lib/errors.js';
import { contentTypeOf, isValidPhotoName } from '../lib/photos.js';
import { canAccessPatient, requireAuth } from './guards.js';

/**
 * As fotos das refeições são privadas: NUNCA há URL pública (PRD seção 4).
 *
 * Só o paciente dono ou o nutricionista responsável conseguem baixar. E o
 * arquivo só é buscado DEPOIS de a autorização passar — assim um pedido não
 * autorizado não gera nem leitura no Storage.
 */
export async function photoRoutes(app: FastifyInstance): Promise<void> {
  app.get('/photos/:file', { preHandler: requireAuth }, async (request, reply) => {
    const params = z.object({ file: z.string().min(5).max(80) }).parse(request.params);
    if (!isValidPhotoName(params.file)) throw notFound('Foto não encontrada.');

    const owner = await app.db.get<{ patient_id: number }>(
      'SELECT patient_id FROM meal_logs WHERE photo_file = @file LIMIT 1',
      { file: params.file },
    );

    if (owner) {
      const patient = await findPatientById(app.db, owner.patient_id);
      if (!patient || !canAccessPatient(request, patient)) throw notFound('Foto não encontrada.');
    } else if (request.auth.role !== 'patient') {
      // Foto recém-enviada, ainda sem refeição salva: só um paciente a vê.
      throw notFound('Foto não encontrada.');
    }

    const body = await app.photos.get(params.file);
    if (!body) throw notFound('Foto não encontrada.');

    reply.header('Content-Type', contentTypeOf(params.file));
    reply.header('Cache-Control', 'private, max-age=86400');
    return reply.send(body);
  });
}
