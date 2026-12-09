/**
 * Erros com mensagem pronta para o paciente ler.
 *
 * O app SEMPRE recebe `{ error, message }`, com a mensagem em português e sem
 * jargão. Detalhes internos ficam no log do servidor, nunca na resposta.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string): AppError => new AppError(400, 'bad_request', message);

export const unauthorized = (message = 'Sessão expirada. Entre novamente.'): AppError =>
  new AppError(401, 'unauthorized', message);

export const forbidden = (message = 'Você não tem acesso a isso.'): AppError =>
  new AppError(403, 'forbidden', message);

export const notFound = (message = 'Não encontramos o que você pediu.'): AppError =>
  new AppError(404, 'not_found', message);

export const conflict = (message: string): AppError => new AppError(409, 'conflict', message);

export const tooManyRequests = (message: string): AppError =>
  new AppError(429, 'too_many_requests', message);

export const serviceUnavailable = (message: string): AppError =>
  new AppError(503, 'service_unavailable', message);
