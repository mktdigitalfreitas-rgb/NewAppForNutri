import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import './types.js';
import { config } from './config.js';
import { avisoDeEsquema, conferirEsquema, openDatabase, type Db } from './db/index.js';
import { AppError } from './lib/errors.js';
import { createPhotoStorage, type PhotoStorage } from './lib/photos.js';
import { authRoutes } from './routes/auth.js';
import { foodRoutes } from './routes/foods.js';
import { patientRoutes } from './routes/me.js';
import { nutritionistRoutes } from './routes/patients.js';
import { conjuntoDeTriagem, type ConjuntoDeTriagem } from './intake/conjunto.js';
import { PERGUNTAS, TEXTO_DE_ABERTURA } from './intake/perguntas.js';
import { photoRoutes } from './routes/photos.js';
import { erroParaLog } from './security/logs.js';
import { chaveDeLimite } from './security/limites.js';
import { origemPermitida, problemasNasOrigens, varyComOrigin } from './cors.js';
import { rodarManutencao } from './automations/manutencao.js';

export interface BuildOptions {
  /** Banco já aberto (os testes passam um PGlite em memória). */
  db?: Db;
  /** Destino das fotos (os testes passam o de memória). */
  photos?: PhotoStorage;
  /**
   * As perguntas do primeiro acesso.
   *
   * O padrão é a lista escrita e aprovada pelo nutricionista. Os testes
   * passam a sua própria — inclusive a lista VAZIA, que é o estado em que a
   * função inteira fica desligada (decisão §23) e que precisa continuar
   * provado mesmo com as perguntas no ar.
   */
  triagem?: ConjuntoDeTriagem;
  databaseUrl?: string;
  logger?: boolean;
  /**
   * Os endereços de navegador autorizados. O padrão é o que está configurado
   * em `CORS_ORIGIN`; os testes passam a sua lista, porque é a configuração
   * que precisa ser provada nos dois estados (dentro e fora da lista).
   */
  corsOrigins?: string[];
  /**
   * A manutenção periódica (expurgo das remoções vencidas) pegando carona nas
   * requisições. Desligada nos testes por padrão; o teste que a prova liga.
   */
  manutencaoAutomatica?: boolean;
  /**
   * Os tempos da manutenção. Os testes encurtam o intervalo para provar o
   * batimento sem esperar uma hora.
   */
  manutencao?: { intervaloMinutos?: number; expiracaoMinutos?: number; maxFotos?: number };
}

export async function buildApp(options: BuildOptions = {}): Promise<FastifyInstance> {
  const corsOrigins = options.corsOrigins ?? config.corsOrigins;
  /**
   * Conferido na SUBIDA e gritado no log. Não derruba o servidor de
   * propósito: a mesma configuração serve o app do paciente, e recusar subir
   * por causa do endereço do site trocaria "o site fica mudo" por "o app
   * inteiro para". Ver `src/cors.ts`.
   */
  const avisosDeCors = options.corsOrigins ? [] : problemasNasOrigens(config.corsOriginBruto);

  const app = Fastify({
    logger:
      options.logger ??
      (config.isTest ? false : { level: config.isProduction ? 'info' : 'debug' }),
    // A foto chega em base64 no corpo do JSON, e base64 infla ~33%.
    bodyLimit: 12 * 1024 * 1024,
    trustProxy: config.isProduction,
  });

  const db = options.db ?? (await openDatabase(options.databaseUrl));
  app.decorate('db', db);
  app.decorate('photos', options.photos ?? createPhotoStorage());
  app.decorate('triagem', options.triagem ?? conjuntoDeTriagem(PERGUNTAS, TEXTO_DE_ABERTURA));
  app.addHook('onClose', async () => {
    // Só fechamos o que nós abrimos: quem passou o banco cuida de fechá-lo.
    if (!options.db) await db.close();
  });

  for (const aviso of avisosDeCors) app.log.warn(`[cors] ${aviso}`);

  /**
   * O esquema conferido na SUBIDA, e gritado como ERRO.
   *
   * Um banco atrás do código não deixa nenhuma tela funcionar, então isto não
   * é aviso: é erro no log, no primeiro lugar em que alguém olha. Não derruba
   * a subida porque um processo que não sobe não responde o `/health`, e é
   * justamente o `/health` que precisa explicar o que está faltando.
   */
  /**
   * O BATIMENTO DA MANUTENÇÃO.
   *
   * O expurgo das remoções vencidas tinha um chamador só — a nutricionista
   * tocando "rodar agora" —, então em produção o dado que a paciente mandou
   * apagar ficava guardado indefinidamente (LGPD art. 18). Não há processo
   * vivo numa função de borda, então o relógio pega carona no único evento
   * garantido: uma requisição qualquer. O banco guarda a hora da última
   * corrida; a memória do processo só serve para não perguntar ao banco a
   * cada requisição. Ver `src/automations/manutencao.ts`.
   */
  if (options.manutencaoAutomatica ?? config.manutencaoAutomatica) {
    const opcoesDaManutencao = {
      intervaloMinutos: options.manutencao?.intervaloMinutos ?? config.manutencaoIntervaloMinutos,
      expiracaoMinutos: options.manutencao?.expiracaoMinutos ?? config.manutencaoExpiracaoMinutos,
      maxFotos: options.manutencao?.maxFotos ?? config.manutencaoMaxFotos,
    };
    // Um minuto de folga entre duas perguntas ao banco, por processo. Com o
    // intervalo em 60 min isso é, no pior caso, uma consulta por minuto —
    // nada perto de uma por requisição.
    const folgaEntrePerguntas = Math.min(60_000, opcoesDaManutencao.intervaloMinutos * 60_000);
    let proximaPergunta = 0;
    app.addHook('onRequest', async () => {
      const agora = Date.now();
      if (agora < proximaPergunta) return;
      proximaPergunta = agora + folgaEntrePerguntas;
      try {
        const resultado = await rodarManutencao(db, app.photos, opcoesDaManutencao, (_file, erro) =>
          // O NOME DO ARQUIVO não entra no log: ele é a chave que dá acesso à
          // imagem (§4/A2). Só o motivo.
          app.log.error({ err: erro }, 'falha ao apagar foto expurgada do armazenamento'),
        );
        if (resultado.rodou && (resultado.refeicoes || resultado.pesagens || resultado.fotosApagadas)) {
          app.log.info({ expurgo: resultado }, 'manutenção: remoções vencidas apagadas');
        }
      } catch (erro) {
        // Manutenção que falha não pode derrubar a requisição de ninguém.
        app.log.error({ err: erro }, 'manutenção periódica falhou');
      }
    });
  }

  const esquemaNaSubida = await conferirEsquema(db).catch(() => null);
  const avisoDoEsquema = esquemaNaSubida ? avisoDeEsquema(esquemaNaSubida) : null;
  if (avisoDoEsquema) app.log.error(`[esquema] ${avisoDoEsquema}`);

  await app.register(helmet, {
    contentSecurityPolicy: false, // API JSON, não serve HTML
    // Com CORS configurado, `same-site` barraria a leitura da resposta pelo
    // app rodando em outra porta — o navegador recusa antes de o JavaScript
    // ver qualquer coisa. Sem CORS (o caso do celular), fica no padrão
    // restritivo.
    crossOriginResourcePolicy: {
      policy: corsOrigins.length > 0 ? 'cross-origin' : 'same-site',
    },
  });

  await app.register(jwt, {
    secret: config.jwt.secret,
    sign: { expiresIn: config.jwt.expiresIn },
  });

  await app.register(rateLimit, {
    global: true,
    max: config.rateLimitMax,
    timeWindow: '1 minute',
    // Por usuário logado quando o token for VERDADEIRO; por IP caso
    // contrário. A versão anterior usava os últimos 24 caracteres do
    // cabeçalho `Authorization` sem conferir nada, e quem variasse esse
    // cabeçalho ganhava uma cota nova a cada requisição — o teto deixava de
    // existir. Ver `src/security/limites.ts`.
    keyGenerator: chaveDeLimite,
    // SEM `errorResponseBuilder` aqui, de propósito. Ele devolvia um objeto
    // simples, sem `statusCode`, e o tradutor de erros logo abaixo decide
    // pelo `statusCode`: o resultado é que a requisição bloqueada saía como
    // **500 internal_error** em vez de 429. Medido contra a instância local
    // na Rodada 3 (`x-ratelimit-remaining: 0` + `retry-after: 6` numa
    // resposta 500). O corpo certo já é montado no ramo `status === 429` do
    // tradutor, que é o mesmo texto — então o lugar certo é um só.
  });

  /**
   * CORS: o app no celular não precisa, mas o app no navegador não funciona
   * sem ele.
   *
   * Os cabeçalhos sozinhos não bastavam. Antes de um POST com
   * `Content-Type: application/json`, o navegador manda um OPTIONS de
   * sondagem, e o Fastify respondia 404 a ele porque nenhuma rota declara
   * OPTIONS — e um 404 reprova a sondagem, então a requisição de verdade
   * nunca saía. Por isso o OPTIONS é respondido aqui, com 204.
   */
  if (corsOrigins.length > 0) {
    app.addHook('onSend', async (request, reply) => {
      // `Vary: Origin` SEMPRE, inclusive quando a origem é recusada: a
      // resposta passou a depender do cabeçalho `Origin`, e sem isto um cache
      // compartilhado serviria a resposta de uma origem para outra.
      //
      // SOMANDO ao que já estiver em `Vary`, nunca sobrescrevendo: hoje nada
      // mais escreve esse cabeçalho, mas no dia em que entrar compressão
      // (`Vary: Accept-Encoding`) apagá-lo seria um defeito caríssimo de
      // achar. Ver `varyComOrigin` em `src/cors.ts`.
      reply.header('Vary', varyComOrigin(reply.getHeader('Vary') as string | string[] | undefined));
      const permitida = origemPermitida(corsOrigins, request.headers.origin);
      // Fora da lista (ou sem `Origin`): nenhum cabeçalho de CORS. O navegador
      // barra sozinho; quem não é navegador nunca precisou deles.
      if (!permitida) return;
      // A origem QUE BATEU, uma só. Mandar a lista inteira é cabeçalho
      // inválido, e `*` abriria a API para qualquer site.
      reply.header('Access-Control-Allow-Origin', permitida);
      reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      reply.header('Access-Control-Max-Age', '600');
    });

    app.options('/*', async (_request, reply) => reply.code(204).send());
  }

  /**
   * Tradutor de erros.
   *
   * O app SEMPRE recebe `{ error, message }` com a mensagem em português e
   * sem jargão. O que é detalhe interno fica no log do servidor — uma
   * mensagem de erro do Postgres na tela do paciente não ajuda ninguém e
   * conta a estranhos como o sistema é feito por dentro.
   */
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      const first = error.issues[0];
      return reply.code(400).send({
        error: 'validation_error',
        message: first?.message ?? 'Confira os dados enviados.',
        field: first?.path.join('.') ?? null,
      });
    }
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({ error: error.code, message: error.message });
    }
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 429) {
      return reply.code(429).send({
        error: 'too_many_requests',
        message: 'Muitas requisições em pouco tempo. Tente de novo em instantes.',
      });
    }
    if (status === 413) {
      return reply.code(413).send({
        error: 'payload_too_large',
        message: 'O envio é muito grande. Tente uma foto menor.',
      });
    }
    if (status === 400) {
      return reply.code(400).send({
        error: 'bad_request',
        message: 'Não entendi o pedido. Confira os dados enviados.',
      });
    }

    // O erro vai SANITIZADO para o log: um erro do Postgres carrega o valor
    // da linha em `detail` ("Key (photo_file)=(…)", "Key (email)=(…)"), e o
    // log do servidor é lido por quem tem o painel da hospedagem. Ver
    // `src/security/logs.ts`.
    request.log.error({ err: erroParaLog(error) }, 'erro não tratado');
    return reply.code(500).send({
      error: 'internal_error',
      message: 'Algo deu errado do nosso lado. Tente novamente em instantes.',
    });
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ error: 'not_found', message: 'Endereço não encontrado.' }),
  );

  /**
   * Diagnóstico da implantação. É a primeira coisa a abrir depois de subir a
   * API em algum lugar, e responde as três perguntas que de fato dão errado:
   * o banco respondeu, as fotos vão para onde, a IA está ligada.
   *
   * O estado do banco é consultado aqui, e não presumido: uma DATABASE_URL
   * errada só apareceria na primeira tela que o paciente abrisse, como um
   * erro genérico. A mensagem do erro NÃO é devolvida — ela carrega a
   * máquina e o usuário do banco.
   */
  app.get('/health', async () => {
    /**
     * Três estados, não dois. `esquema-desatualizado` é o banco que responde
     * mas está atrás do código: antes isso dava `database: "ok"` e
     * `ok: true` — saúde verde num banco que não serve nenhuma tela (achado
     * do fiscal sobre a migração 11). O esquema é CONSULTADO a cada chamada,
     * e não guardado da subida: as migrações podem ser aplicadas com a API no
     * ar, e aí o `/health` tem de ficar verde sem precisar reiniciar nada.
     */
    let database: 'ok' | 'erro' | 'esquema-desatualizado' = 'ok';
    let esquema: Awaited<ReturnType<typeof conferirEsquema>> | null = null;
    try {
      await app.db.all('SELECT 1');
      esquema = await conferirEsquema(app.db);
      if (!esquema.ok) database = 'esquema-desatualizado';
    } catch (error) {
      database = 'erro';
      app.log.error({ error }, 'o banco não respondeu no /health');
    }
    const avisoDeEsquemaAgora = esquema ? avisoDeEsquema(esquema) : null;
    return {
      ok: database === 'ok',
      env: config.env,
      database,
      /**
       * O que falta para o código rodar, em números e em português. Sai
       * sempre, inclusive quando está tudo certo, porque "qual versão do
       * esquema está no ar" é a pergunta de toda investigação de defeito.
       */
      esquema: esquema
        ? {
            exigida: esquema.exigida,
            aplicada: esquema.aplicada,
            faltando: esquema.faltando,
          }
        : null,
      esquemaAvisos: avisoDeEsquemaAgora ? [avisoDeEsquemaAgora] : [],
      aiEnabled: config.analysis.apiKey.length > 0,
      photos: app.photos.kind,
      /**
       * Configuração de CORS com problema (endereço com caminho, endereço que
       * não é endereço). Vem AQUI porque é a primeira tela que se abre depois
       * de publicar, e porque o sintoma — site mudo, sem erro nenhum — não
       * aparece em lugar nenhum além desta lista.
       *
       * Sai a QUANTIDADE de origens, não a lista: `/health` é aberto sem
       * sessão. O texto do aviso cita o valor configurado porque sem ele o
       * aviso não serve para nada, e ele só existe quando há o que consertar.
       */
      corsOrigens: corsOrigins.length,
      corsAvisos: avisosDeCors,
    };
  });

  await app.register(authRoutes);
  await app.register(patientRoutes);
  await app.register(nutritionistRoutes);
  await app.register(photoRoutes);
  await app.register(foodRoutes);

  return app;
}
