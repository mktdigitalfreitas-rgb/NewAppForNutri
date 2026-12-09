import '@fastify/jwt';
import type { Role } from './data/types.js';
import type { Db } from './db/index.js';
import type { PhotoStorage } from './lib/photos.js';

/** Conteúdo do JWT. Só o id e o papel — nada de dado pessoal no token. */
export interface TokenPayload {
  sub: number;
  role: Role;
}

declare module 'fastify' {
  interface FastifyInstance {
    db: Db;
    /** Onde as fotos das refeições são guardadas. */
    photos: PhotoStorage;
  }
  interface FastifyRequest {
    /** Preenchido por `requireAuth`. */
    auth: TokenPayload;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: TokenPayload;
    user: TokenPayload;
  }
}
