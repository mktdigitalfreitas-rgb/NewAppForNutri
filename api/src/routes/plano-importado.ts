/**
 * As rotas da importação de plano por PDF.
 *
 * ===========================================================================
 * O caminho inteiro, de propósito em quatro passos
 * ===========================================================================
 *
 *   POST   …/plan-imports              envia o PDF → vira RASCUNHO
 *   GET    …/plan-imports/:id          o rascunho, para a tela de revisão
 *   GET    …/plan-imports/:id/arquivo  o PDF original, para conferir
 *   PATCH  …/plan-imports/:id          a revisão da nutricionista
 *   POST   …/plan-imports/:id/aprovar  só AQUI o plano entra em vigor
 *   DELETE …/plan-imports/:id          descarta
 *
 * Os quatro passos existem porque **o resultado da importação nunca entra em
 * vigor sozinho**. Este formato de PDF é de um consultório; o próximo será
 * diferente. Um importador que aplicasse direto estaria apostando a comida
 * de um paciente numa heurística de texto.
 */
import { Buffer } from 'node:buffer';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  acharImportacao,
  aprovarImportacao,
  ImportacaoJaResolvida,
  arquivoDaImportacao,
  criarImportacao,
  descartarImportacao,
  listarImportacoes,
  salvarConclusao,
  salvarRascunho,
  type ImportacaoCompleta,
} from '../data/plano-importado.js';
import { ageFromBirthDate } from '../lib/dates.js';
import { badRequest, notFound } from '../lib/errors.js';
import { conferirCabecalho, lerCabecalho } from '../plano-importado/cabecalho.js';
import { lerConclusao, type ConclusaoDoPlano } from '../plano-importado/conclusao.js';
import { lerPdf, PdfIlegivel } from '../plano-importado/pdf/index.js';
import { transcreverPlano, type RascunhoDoPlano } from '../plano-importado/transcrever.js';
import type { PatientWithUser } from '../data/types.js';
import { requireNutritionist } from './guards.js';

/**
 * O teto do arquivo.
 *
 * Um plano de consultório, mesmo cheio de imagem, raramente passa de 3 MB; o
 * exemplo real tem 1,9 MB. O teto existe porque o PDF é guardado no banco e
 * porque o leitor roda dentro de uma requisição: um arquivo de 40 MB
 * ocuparia a função inteira. Vem com uma frase que diz o que fazer.
 */
const TETO_DO_ARQUIVO = 8 * 1024 * 1024;

const corpoDoEnvio = z.object({
  fileName: z.string().trim().min(1, 'Informe o nome do arquivo.').max(160),
  fileBase64: z.string().min(16, 'O arquivo chegou vazio.'),
  kind: z.enum(['plano', 'explicacao']).default('plano'),
});

const opcaoSchema = z.object({
  descricao: z.string().trim().min(1).max(400),
  gramas: z.number().min(0).max(100_000).nullable().default(null),
  medida: z.string().trim().max(120).nullable().default(null),
  variacoes: z.array(z.string().trim().max(160)).max(30).default([]),
});

const itemSchema = z.object({
  original: z.string().trim().max(1000).default(''),
  opcoes: z.array(opcaoSchema).max(30).default([]),
  semQuantidade: z.boolean().default(false),
  entendido: z.boolean().default(true),
  pagina: z.number().int().min(0).max(999).optional(),
});

const rascunhoSchema = z.object({
  variantes: z
    .array(
      z.object({
        nome: z.string().trim().min(1, 'Dê um nome à variante.').max(80),
        refeicoes: z
          .array(
            z.object({
              nome: z.string().trim().min(1, 'Dê um nome à refeição.').max(80),
              horario: z
                .string()
                .regex(/^\d{2}:\d{2}$/, 'O horário vai no formato HH:MM.')
                .nullable()
                .default(null),
              secoes: z
                .array(
                  z.object({
                    nome: z.string().trim().max(60).nullable().default(null),
                    itens: z.array(itemSchema).max(80).default([]),
                  }),
                )
                .max(20)
                .default([]),
              notas: z.array(z.string().trim().max(600)).max(20).default([]),
            }),
          )
          .max(20)
          .default([]),
      }),
    )
    .max(12)
    .default([]),
  linhasDeCabecalho: z.array(z.unknown()).default([]).optional(),
  naoEntendido: z
    .array(
      z.object({
        trecho: z.string().max(1000),
        pagina: z.number().int().min(0).max(999).default(0),
        motivo: z.string().max(300),
      }),
    )
    .max(200)
    .default([]),
  linhasLidas: z.number().int().min(0).default(0),
  linhasAproveitadas: z.number().int().min(0).default(0),
});

const conclusaoSchema = z.object({
  aguaMl: z.number().int().min(0).max(20_000).nullable().default(null),
  kcal: z.number().min(0).max(20_000).nullable().default(null),
  proteinaG: z.number().min(0).max(2000).nullable().default(null),
  carboidratoG: z.number().min(0).max(2000).nullable().default(null),
  lipidioG: z.number().min(0).max(2000).nullable().default(null),
  fibraG: z.number().min(0).max(2000).nullable().default(null),
  paragrafos: z.array(z.string().max(4000)).max(60).default([]),
  faltando: z.array(z.string().max(600)).max(20).default([]),
});

/**
 * O que o app recebe. Nunca inclui os bytes do PDF.
 *
 * **Os avisos de conferência são RECALCULADOS a cada leitura**, contra a
 * ficha como ela está agora — não são os que foram gravados no envio.
 *
 * Eles comparam o documento com o cadastro ("o PDF diz 33 anos e o cadastro
 * diz 41"), e o cadastro muda: a nutricionista corrige a data de nascimento
 * depois de importar, ou arruma o nome, e o aviso congelado continua
 * acusando uma divergência que já não existe. Na tela isso é pior do que não
 * avisar nada — parece defeito do produto, e quem aprende que o aviso mente
 * para de ler o aviso que importa.
 */
function paraOApp(
  importacao: ImportacaoCompleta,
  paciente: { name: string; birth_date: string | null },
): unknown {
  const { linha } = importacao;
  const avisos = importacao.cabecalho
    ? conferirCabecalho(importacao.cabecalho, {
        nome: paciente.name,
        idade: paciente.birth_date ? ageFromBirthDate(paciente.birth_date) : null,
      })
    : // Sem cabeçalho (descartada, ou vencido o prazo) não há o que conferir:
      // valem os avisos gravados, que nesse caso também já foram apagados.
      importacao.avisos;
  return {
    id: linha.id,
    tipo: linha.kind,
    status: linha.status,
    arquivo: {
      nome: linha.file_name,
      bytes: linha.file_size,
      paginas: linha.pages,
      /** A impressão digital do arquivo: dois envios do mesmo PDF batem. */
      impressao: linha.file_sha256.slice(0, 12),
      /**
       * Falso quando o PDF já saiu do banco — descartado ou vencido o prazo
       * de guarda. A tela usa isto para não oferecer um botão "ver o PDF"
       * que só pode dar erro.
       */
      disponivel: linha.file_purged_at === null,
      expurgadoEm: linha.file_purged_at,
    },
    /**
     * O que o PDF diz do paciente — para CONFERIR, nunca para gravar. A tela
     * mostra isto como "este PDF diz ser de Fulano, 25 anos".
     */
    documento: importacao.cabecalho
      ? {
          pacienteNoDocumento: importacao.cabecalho.pacienteNoDocumento,
          idadeNoDocumento: importacao.cabecalho.idadeNoDocumento,
          profissionalQueAssina: importacao.cabecalho.profissional,
          consultorio: importacao.cabecalho.consultorio,
          contatos: importacao.cabecalho.contatos,
        }
      : null,
    avisos,
    rascunho: importacao.rascunho,
    naoEntendido: importacao.naoEntendido,
    conclusao: importacao.conclusao,
    criadoEm: linha.created_at,
    aprovadoEm: linha.approved_at,
    leituraMs: linha.read_ms,
  };
}

export interface DependenciasDaImportacao {
  /**
   * O mesmo `owned()` das outras rotas de paciente — e é de propósito que
   * ele venha de fora em vez de ser reimplementado aqui. Ele é o único
   * caminho até o dado de um paciente, e é ele que grava a auditoria de
   * acesso (LGPD art. 37/46). Uma rota nova que fizesse a sua própria
   * conferência "quase igual" sairia do registro sem ninguém notar.
   */
  owned: (request: FastifyRequest, id: number) => Promise<PatientWithUser>;
}

export function registrarRotasDePlanoImportado(
  app: FastifyInstance,
  deps: DependenciasDaImportacao,
): void {
  const { owned } = deps;

  const idDaRota = (request: FastifyRequest): { patientId: number; importId: number } => {
    const params = z
      .object({
        id: z.coerce.number().int().positive(),
        importId: z.coerce.number().int().positive(),
      })
      .parse(request.params);
    return { patientId: params.id, importId: params.importId };
  };

  // -------------------------------------------------------------------------
  // Enviar o PDF

  app.post('/patients/:id/plan-imports', { preHandler: requireNutritionist }, async (request, reply) => {
    const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const paciente = await owned(request, id);
    const body = corpoDoEnvio.parse(request.body);

    const bytes = Buffer.from(body.fileBase64.replace(/^data:[^,]*,/, ''), 'base64');
    if (bytes.length === 0) {
      throw badRequest('O arquivo chegou vazio. Tente enviar de novo.');
    }
    if (bytes.length > TETO_DO_ARQUIVO) {
      throw badRequest(
        `Este PDF tem ${Math.round(bytes.length / 1024 / 1024)} MB e o limite é ` +
          `${TETO_DO_ARQUIVO / 1024 / 1024} MB. Se ele foi digitalizado, peça o arquivo ` +
          'original ao autor — além de menor, ele costuma vir com o texto selecionável.',
      );
    }

    let lido;
    try {
      lido = await lerPdf(new Uint8Array(bytes));
    } catch (erro) {
      if (erro instanceof PdfIlegivel) {
        /**
         * 422, e não 400: o pedido está certo, o arquivo é que não serve. E
         * a mensagem diz O QUE houve — "PDF protegido por senha" é um
         * problema que a pessoa resolve em trinta segundos se souber dele.
         */
        return reply.code(422).send({
          error: 'pdf_ilegivel',
          motivo: erro.motivo,
          message: erro.message,
        });
      }
      throw erro;
    }

    /**
     * PDF de miolo em imagem: RECUSA, com a frase honesta.
     *
     * A alternativa seria devolver um rascunho com as duas ou três palavras
     * que sobraram do cabeçalho e chamar isso de plano. Num dia corrido,
     * alguém aprovaria — e o paciente ficaria com um plano vazio. Vale
     * registrar que os DOIS exemplos reais que motivaram esta função caem
     * aqui: foram exportados por programa de desenho, com o miolo
     * rasterizado.
     */
    if (!lido.temTexto) {
      return reply.code(422).send({
        error: 'pdf_sem_texto',
        motivo: 'imagem',
        message: lido.motivoSemTexto,
        paginas: lido.paginas.length,
      });
    }

    const cabecalho = lerCabecalho(
      lido.linhas.filter((linha) => linha.pagina === 1).slice(0, 40),
    );
    const avisos = conferirCabecalho(cabecalho, {
      nome: paciente.name,
      idade: paciente.birth_date ? ageFromBirthDate(paciente.birth_date) : null,
    });

    const ehExplicacao = body.kind === 'explicacao';
    const rascunho = ehExplicacao ? null : transcreverPlano(lido.linhas);
    // O cabeçalho vai junto: é ele que diz quais linhas do topo são
    // identificação de terceiro, e não explicação para a paciente ler.
    const conclusao = ehExplicacao ? lerConclusao(lido.linhas, cabecalho) : null;

    if (rascunho && rascunho.variantes.length === 0) {
      return reply.code(422).send({
        error: 'plano_nao_reconhecido',
        motivo: 'sem-refeicoes',
        message:
          'Li o texto deste PDF, mas não reconheci nenhuma refeição dentro dele. ' +
          'Confira se é mesmo o plano alimentar (e não a explicação, que entra pelo ' +
          'botão "Conclusão"). Se for o plano e mesmo assim não deu, monte-o à mão — ' +
          'prefiro admitir que não entendi a inventar um plano.',
        linhasLidas: rascunho.linhasLidas,
      });
    }

    const importacao = await criarImportacao(app.db, {
      patientId: paciente.id,
      nutritionistId: request.auth.sub,
      kind: body.kind,
      fileName: body.fileName,
      bytes,
      pages: lido.paginas.length,
      cabecalho,
      avisos,
      rascunho,
      naoEntendido: rascunho?.naoEntendido ?? [],
      conclusao,
      readMs: lido.ms,
    });

    return reply.code(201).send({ importacao: paraOApp(importacao, paciente) });
  });

  // -------------------------------------------------------------------------
  // Ler

  app.get('/patients/:id/plan-imports', { preHandler: requireNutritionist }, async (request) => {
    const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const paciente = await owned(request, id);
    const lista = await listarImportacoes(app.db, paciente.id);
    return { importacoes: lista.map((item) => paraOApp(item, paciente)) };
  });

  app.get('/patients/:id/plan-imports/:importId', { preHandler: requireNutritionist }, async (request) => {
    const { patientId, importId } = idDaRota(request);
    const paciente = await owned(request, patientId);
    const importacao = await acharImportacao(app.db, paciente.id, importId);
    if (!importacao) throw notFound('Importação não encontrada.');
    return { importacao: paraOApp(importacao, paciente) };
  });

  /**
   * O PDF original.
   *
   * Guardado e servido por um motivo só: quando a transcrição estiver errada
   * — e vai estar, em algum PDF —, alguém vai querer conferir com a fonte.
   * Sem isto, discutir uma linha duvidosa viraria caçar o arquivo no
   * WhatsApp de três meses atrás.
   */
  app.get('/patients/:id/plan-imports/:importId/arquivo', { preHandler: requireNutritionist }, async (request, reply) => {
    const { patientId, importId } = idDaRota(request);
    const paciente = await owned(request, patientId);
    const arquivo = await arquivoDaImportacao(app.db, paciente.id, importId);
    if (arquivo.estado === 'ausente') throw notFound('Importação não encontrada.');
    /**
     * 410, e a frase diz por quê.
     *
     * O PDF tem prazo: ele sai do banco ao ser descartado e ao vencer o
     * prazo de guarda, porque é documento de OUTRA pessoa (nome, idade, às
     * vezes a foto do rosto). Devolver 404 aqui mandaria a nutricionista
     * caçar um defeito que não existe — o rascunho continua inteiro, só o
     * arquivo foi embora, de propósito.
     */
    if (arquivo.estado === 'expurgado') {
      return reply.code(410).send({
        error: 'arquivo_expurgado',
        message:
          'O PDF original desta importação não está mais guardado: ele sai do sistema ' +
          'quando a importação é descartada e quando vence o prazo de guarda, porque é ' +
          'o documento de outra pessoa. O rascunho transcrito continua aqui. Se precisar ' +
          'conferir contra a fonte, envie o arquivo de novo.',
        expurgadoEm: arquivo.em,
      });
    }
    return reply
      .header('content-type', 'application/pdf')
      // `inline` e não `attachment`: a tela de revisão mostra o PDF ao lado
      // do rascunho, e não quer disparar um download.
      .header('content-disposition', 'inline; filename="plano.pdf"')
      .header('cache-control', 'private, no-store')
      /**
       * Este arquivo veio de FORA — de outro consultório, por e-mail, em
       * caminho que ninguém controla —, e PDF é um formato que executa
       * JavaScript. Enquanto a resposta é JSON, a política global do
       * helmet está desligada de propósito (`contentSecurityPolicy: false`,
       * em app.ts); aqui, que é o único lugar da API que devolve um
       * documento de terceiro para um visualizador abrir, ela volta — e no
       * grau mais fechado que existe: nada carrega, nada roda, nada sai.
       */
      .header('content-security-policy', "default-src 'none'; sandbox")
      .header('x-content-type-options', 'nosniff')
      .send(arquivo.bytes);
  });

  // -------------------------------------------------------------------------
  // Revisar e aprovar

  app.patch('/patients/:id/plan-imports/:importId', { preHandler: requireNutritionist }, async (request) => {
    const { patientId, importId } = idDaRota(request);
    const paciente = await owned(request, patientId);
    const body = z
      .object({
        rascunho: rascunhoSchema,
        conclusao: conclusaoSchema.nullable().default(null),
      })
      .parse(request.body);

    const atualizado = await salvarRascunho(
      app.db,
      paciente.id,
      importId,
      body.rascunho as RascunhoDoPlano,
      body.conclusao as ConclusaoDoPlano | null,
    );
    if (!atualizado) {
      throw notFound('Importação não encontrada, ou já aprovada — aí não dá mais para editar.');
    }
    return { importacao: paraOApp(atualizado, paciente) };
  });

  /**
   * A aprovação: o ÚNICO ponto em que o plano entra em vigor.
   *
   * Recebe o rascunho revisado no corpo (e não só o id) de propósito: a
   * pessoa aprova o que está vendo na tela, não o que estava no banco antes
   * da última correção que ela talvez não tenha salvado.
   */
  app.post('/patients/:id/plan-imports/:importId/aprovar', { preHandler: requireNutritionist }, async (request) => {
    const { patientId, importId } = idDaRota(request);
    const paciente = await owned(request, patientId);
    const existente = await acharImportacao(app.db, paciente.id, importId);
    if (!existente) throw notFound('Importação não encontrada.');
    if (existente.linha.status !== 'rascunho') {
      throw badRequest('Esta importação já foi aprovada ou descartada.');
    }

    const body = z
      .object({
        rascunho: rascunhoSchema.nullable().default(null),
        conclusao: conclusaoSchema.nullable().default(null),
      })
      .parse(request.body ?? {});

    if (existente.linha.kind === 'explicacao') {
      const conclusao = (body.conclusao ?? existente.conclusao) as ConclusaoDoPlano | null;
      if (!conclusao) throw badRequest('Não há conclusão nesta importação para aprovar.');
      // A mesma trava de corrida do plano: quem não encontrar o rascunho no
      // estado que exige não aprovou nada.
      const tomou = await app.db.run(
        `UPDATE plan_imports SET status = 'aprovado', approved_at = now(), approved_by = @quem
          WHERE id = @id AND status = 'rascunho'`,
        { id: importId, quem: request.auth.sub },
      );
      if (tomou === 0) throw badRequest('Esta importação já foi aprovada ou descartada.');
      await salvarConclusao(app.db, paciente.id, conclusao, importId);
      const depois = await acharImportacao(app.db, paciente.id, importId);
      return { importacao: paraOApp(depois!, paciente), variantes: [] };
    }

    const rascunho = (body.rascunho ?? existente.rascunho) as RascunhoDoPlano | null;
    if (!rascunho || rascunho.variantes.length === 0) {
      throw badRequest('Não há nenhuma variante para aprovar. Revise o rascunho primeiro.');
    }

    let variantes;
    try {
      variantes = await aprovarImportacao(app.db, {
        patientId: paciente.id,
        importId,
        aprovadoPor: request.auth.sub,
        rascunho,
      });
    } catch (erro) {
      // A outra instância chegou primeiro entre a conferência acima e a
      // gravação. Nada foi escrito: a transação voltou atrás inteira.
      if (erro instanceof ImportacaoJaResolvida) throw badRequest(erro.message);
      throw erro;
    }
    const depois = await acharImportacao(app.db, paciente.id, importId);
    return { importacao: paraOApp(depois!, paciente), variantes };
  });

  app.delete('/patients/:id/plan-imports/:importId', { preHandler: requireNutritionist }, async (request) => {
    const { patientId, importId } = idDaRota(request);
    const paciente = await owned(request, patientId);
    const descartou = await descartarImportacao(app.db, paciente.id, importId);
    if (!descartou) {
      throw notFound('Importação não encontrada, ou já aprovada — aí não dá para descartar.');
    }
    return { ok: true };
  });
}
