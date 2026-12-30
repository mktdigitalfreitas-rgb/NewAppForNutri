import '@fastify/jwt';
import type { Role } from './data/types.js';
import type { Db } from './db/index.js';
import type { PhotoStorage } from './lib/photos.js';
import type { ConjuntoDeTriagem } from './intake/conjunto.js';

/** Conteúdo do JWT. Só o id e o papel — nada de dado pessoal no token. */
export interface TokenPayload {
  sub: number;
  role: Role;
  /**
   * Contador de sessão da conta no momento da emissão (`users.session_epoch`).
   * Quando ele não bate com o do banco, o token foi revogado. Ausente nos
   * tokens emitidos antes da Rodada 2.
   */
  epoch?: number;
}

declare module 'fastify' {
  interface FastifyInstance {
    db: Db;
    /** Onde as fotos das refeições são guardadas. */
    photos: PhotoStorage;
    /** As perguntas do primeiro acesso em uso (vazio = função desligada). */
    triagem: ConjuntoDeTriagem;
    /**
     * A manutenção periódica que está em voo AGORA, para quem precisar
     * esperá-la. Nenhuma requisição espera — é esse justamente o conserto do
     * achado P2 (um `GET /health` de 6 s pagando o expurgo de outra pessoa).
     * Só existe quando a manutenção automática está ligada.
     */
    manutencaoEmCurso?: () => Promise<void>;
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
