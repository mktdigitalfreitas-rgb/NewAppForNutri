import type { IncomingMessage, ServerResponse } from 'node:http';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { assertProductionConfig } from '../src/config.js';

/**
 * Entrada da API quando ela roda como função na Vercel.
 *
 * A pasta chama-se `api/` porque é a convenção da Vercel para funções, e o
 * projeto inteiro também se chama `api/` — daí o caminho repetido. O
 * `vercel.json` manda TODAS as rotas para cá: quem decide o que é
 * `/auth/login` ou `/patients/3` é a Fastify, com as mesmas 54 rotas que os
 * 117 testes exercitam. Não há uma segunda árvore de rotas para manter.
 *
 * O servidor é construído UMA vez por instância e guardado aqui. Sem isso,
 * cada requisição abriria um pool de conexões novo e esgotaria as conexões
 * do Supabase em minutos. A promessa é guardada (e não o resultado) para que
 * duas requisições simultâneas numa instância fria esperem a mesma
 * construção, em vez de disparar duas.
 */
let pronto: Promise<FastifyInstance> | undefined;

function iniciar(): Promise<FastifyInstance> {
  assertProductionConfig();
  return buildApp().then(async (app) => {
    await app.ready();
    return app;
  });
}

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  pronto ??= iniciar().catch((erro: unknown) => {
    // Uma configuração inválida não pode ficar guardada: sem limpar, a
    // instância responderia erro para sempre, mesmo depois de a variável ser
    // corrigida no painel.
    pronto = undefined;
    throw erro;
  });

  const app = await pronto;
  app.server.emit('request', request, response);
}
