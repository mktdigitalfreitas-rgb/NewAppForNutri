/**
 * Importar o plano alimentar de um PDF.
 *
 * ===========================================================================
 * O que estes testes seguram, em ordem de gravidade
 * ===========================================================================
 *
 *  1. **O rascunho nunca entra em vigor sozinho.** Enviar o PDF não muda o
 *     plano de ninguém. Só a aprovação muda, e ela é um segundo pedido,
 *     depois de alguém olhar. Este formato é de um consultório; o próximo
 *     será diferente, e errar calado aqui é errar na comida de um paciente.
 *  2. **O PDF de OUTRA PESSOA não contamina o cadastro.** O arquivo traz
 *     nome e idade de quem o plano era, e os arquivos se chamam todos
 *     "plano.pdf". Nada do cabeçalho pode escrever na ficha, e quando o nome
 *     não bate a resposta avisa.
 *  3. **As duas colunas não se misturam.** Ler na ordem do arquivo entrega o
 *     café da manhã de uma variante com o almoço de outra — duas dietas
 *     diferentes no mesmo prato.
 *  4. **O conjunto de equivalentes sobrevive.** "arroz (170 g) ou batata
 *     (240 g) ou macarrão (110 g)" é UM item com três opções. Perder isso é
 *     perder o plano.
 *  5. **PDF de imagem é recusado com uma frase honesta**, nunca transcrito
 *     como plano vazio.
 *  6. **O formato não é decorado.** Tudo acima vale para dois consultórios
 *     diferentes — marcas, horários, recuos e número de variantes
 *     distintos. Um exemplo só provaria que eu decorei o exemplo.
 *
 * Os PDFs são gerados por `scripts/gerar-pdfs-de-exemplo.mjs` e são todos
 * INVENTADOS. Os dois arquivos reais que motivaram esta função trazem nome,
 * foto e idade de um paciente real, mais o contato do nutricionista, e este
 * repositório é público.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';
import {
  aprovarImportacao,
  expurgarPdfsVencidos,
  ImportacaoJaResolvida,
  limparRestosDeImportacoes,
} from '../src/data/plano-importado.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PDFS = path.join(RAIZ, 'test', 'pdfs');

beforeAll(() => {
  if (existsSync(path.join(PDFS, 'plano-consultorio-c.pdf'))) return;
  execFileSync('node', [path.join(RAIZ, 'scripts', 'gerar-pdfs-de-exemplo.mjs')], {
    cwd: RAIZ,
    stdio: 'pipe',
  });
});

const base64 = (nome: string): string => readFileSync(path.join(PDFS, nome)).toString('base64');

interface Cenario {
  h: Harness;
  nutri: Nutricionista;
  paciente: Paciente;
}

async function cenario(opcoes: { nome?: string; nascimento?: string } = {}): Promise<Cenario> {
  const h = await criarApp();
  const nutri = await criarNutricionista(h.app, `ana.import.${Math.random()}@exemplo.com`);
  const paciente = await criarPaciente(h.app, nutri, {
    email: `p.import.${Math.random()}@exemplo.com`,
    name: opcoes.nome ?? 'Joana Ribeiro da Silva',
    birthDate: opcoes.nascimento,
  });
  return { h, nutri, paciente };
}

async function enviar(
  c: Cenario,
  arquivo: string,
  kind: 'plano' | 'explicacao' = 'plano',
): Promise<{ status: number; body: any }> {
  return chamar(c.h.app, 'POST', `/patients/${c.paciente.id}/plan-imports`, {
    token: c.nutri.token,
    body: { fileName: arquivo, fileBase64: base64(arquivo), kind },
  });
}

// ---------------------------------------------------------------------------

describe('o PDF vira RASCUNHO, e rascunho não alimenta ninguém', () => {
  it('enviar o plano não muda o plano do paciente', async () => {
    const c = await cenario();
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      expect(enviado.status).toBe(201);
      expect(enviado.body.importacao.status).toBe('rascunho');
      expect(enviado.body.importacao.rascunho.variantes.length).toBeGreaterThan(0);

      // O plano do paciente continua exatamente como estava: vazio.
      const plano = await chamar(c.h.app, 'GET', '/me/plan', { token: c.paciente.token });
      expect(plano.body.variantes).toEqual([]);
      expect(plano.body.meals).toEqual([]);
    } finally {
      await c.h.close();
    }
  });

  it('só a aprovação põe o plano em vigor', async () => {
    const c = await cenario();
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      const id = enviado.body.importacao.id;

      const aprovado = await chamar(
        c.h.app,
        'POST',
        `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`,
        { token: c.nutri.token, body: {} },
      );
      expect(aprovado.status).toBe(200);
      expect(aprovado.body.variantes).toHaveLength(4);

      const plano = await chamar(c.h.app, 'GET', '/me/plan', { token: c.paciente.token });
      expect(plano.body.variantes.map((v: any) => v.nome)).toEqual([
        'DIA A DIA OPÇÃO 1',
        'DIA A DIA OPÇÃO 2',
        '2 REFS (JEJUM)',
        'DIA DE REF LIVRE',
      ]);
    } finally {
      await c.h.close();
    }
  });

  it('aprovar duas vezes a mesma importação não passa', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      const rota = `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`;
      expect((await chamar(c.h.app, 'POST', rota, { token: c.nutri.token, body: {} })).status).toBe(
        200,
      );
      const segunda = await chamar(c.h.app, 'POST', rota, { token: c.nutri.token, body: {} });
      expect(segunda.status).toBe(400);
    } finally {
      await c.h.close();
    }
  });

  it('descartado não vira plano', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      const fora = await chamar(
        c.h.app,
        'DELETE',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token },
      );
      expect(fora.status).toBe(200);
      const aprovar = await chamar(
        c.h.app,
        'POST',
        `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`,
        { token: c.nutri.token, body: {} },
      );
      expect(aprovar.status).toBe(400);
    } finally {
      await c.h.close();
    }
  });
});

/**
 * ===========================================================================
 * O PDF guardado é DOCUMENTO DE TERCEIRO, e por isso tem prazo
 * ===========================================================================
 *
 * O arquivo traz o nome, a idade e às vezes a foto do rosto da pessoa para
 * quem aquele plano foi escrito — que pode nem ser a paciente desta ficha,
 * porque importar o arquivo errado é o erro mais provável do mundo real.
 * Guardá-lo para sempre dentro de um rascunho RECUSADO não tem finalidade
 * nenhuma, e sem finalidade não há base legal (LGPD art. 15 e 16).
 */
/**
 * A rota confere o estado e DEPOIS grava. Entre uma coisa e outra cabe a
 * outra instância — e em produção há mais de uma. Sem a condição dentro da
 * transação, duas aprovações da mesma importação arquivavam as variantes
 * duas vezes e gravavam o plano em dobro.
 */
describe('aprovar duas vezes ao mesmo tempo', () => {
  it('a segunda não grava nada, e o plano não sai dobrado', async () => {
    const c = await cenario();
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      const importacao = enviado.body.importacao;
      const entrada = {
        patientId: c.paciente.id,
        importId: importacao.id,
        aprovadoPor: c.nutri.id,
        rascunho: importacao.rascunho,
      };

      const resultados = await Promise.allSettled([
        aprovarImportacao(c.h.db, entrada),
        aprovarImportacao(c.h.db, entrada),
      ]);
      expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const recusada = resultados.find((r) => r.status === 'rejected');
      expect((recusada as PromiseRejectedResult).reason).toBeInstanceOf(ImportacaoJaResolvida);

      const variantes = await c.h.db.all(
        'SELECT id FROM plan_variants WHERE patient_id = @p AND archived_at IS NULL',
        { p: c.paciente.id },
      );
      expect(variantes).toHaveLength(4);
    } finally {
      await c.h.close();
    }
  });
});

describe('o PDF não fica guardado para sempre', () => {
  it('descartar apaga os bytes do PDF na hora, e a linha fica', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      const antes = await c.h.db.get<{ tem: boolean }>(
        'SELECT file_bytes IS NOT NULL AS tem FROM plan_imports WHERE id = @id',
        { id },
      );
      expect(antes!.tem).toBe(true);

      await chamar(c.h.app, 'DELETE', `/patients/${c.paciente.id}/plan-imports/${id}`, {
        token: c.nutri.token,
      });

      const depois = await c.h.db.get<{ tem: boolean; status: string; nome: string }>(
        `SELECT file_bytes IS NOT NULL AS tem, status, file_name AS nome
           FROM plan_imports WHERE id = @id`,
        { id },
      );
      expect(depois!.tem).toBe(false);
      // A linha fica: é o histórico de que alguém tentou importar aquilo.
      expect(depois!.status).toBe('descartado');
      expect(depois!.nome).toBe('plano-consultorio-a.pdf');
    } finally {
      await c.h.close();
    }
  });

  it('e pedir o arquivo depois disso devolve 410 com a frase, não 404', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      await chamar(c.h.app, 'DELETE', `/patients/${c.paciente.id}/plan-imports/${id}`, {
        token: c.nutri.token,
      });
      const arquivo = await chamar(
        c.h.app,
        'GET',
        `/patients/${c.paciente.id}/plan-imports/${id}/arquivo`,
        { token: c.nutri.token },
      );
      expect(arquivo.status).toBe(410);
      expect(arquivo.body.message).toContain('prazo de guarda');
    } finally {
      await c.h.close();
    }
  });

  it('vencido o prazo, o arquivo sai mesmo da importação APROVADA', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      await chamar(c.h.app, 'POST', `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`, {
        token: c.nutri.token,
        body: {},
      });

      // Seis meses atrás, que é o prazo padrão.
      await c.h.db.run(
        `UPDATE plan_imports SET created_at = now() - interval '200 days' WHERE id = @id`,
        { id },
      );
      const quantos = await expurgarPdfsVencidos(c.h.db, { dias: 180 });
      expect(quantos).toBe(1);

      const linha = await c.h.db.get<{ tem: boolean; quando: string | null }>(
        `SELECT file_bytes IS NOT NULL AS tem, file_purged_at AS quando
           FROM plan_imports WHERE id = @id`,
        { id },
      );
      expect(linha!.tem).toBe(false);
      expect(linha!.quando).toBeTruthy();

      // O plano aprovado continua de pé: o que saiu foi o documento.
      const plano = await chamar(c.h.app, 'GET', '/me/plan', { token: c.paciente.token });
      expect(plano.body.variantes.length).toBe(4);

      // E a tela de revisão sabe que não adianta oferecer o botão do PDF.
      const importacao = await chamar(
        c.h.app,
        'GET',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token },
      );
      expect(importacao.body.importacao.arquivo.disponivel).toBe(false);
    } finally {
      await c.h.close();
    }
  });

  it('dentro do prazo, nada é expurgado', async () => {
    const c = await cenario();
    try {
      await enviar(c, 'plano-consultorio-a.pdf');
      expect(await expurgarPdfsVencidos(c.h.db, { dias: 180 })).toBe(0);
    } finally {
      await c.h.close();
    }
  });
});

/**
 * ===========================================================================
 * Descartar APAGA O CONTEÚDO, e não só os bytes
 * ===========================================================================
 *
 * O caso real, e é o mais provável do mundo: os arquivos se chamam todos
 * "plano.pdf", a nutricionista pega o errado, vê na tela de conferência que
 * aquele PDF é de OUTRA pessoa e toca "descartar". Essa pessoa não é paciente
 * daquele consultório — não há consulta, não há vínculo, não há finalidade
 * nenhuma (LGPD art. 15, III e art. 16).
 *
 * Apagar só `file_bytes` deixava `header_json` (nome completo, idade,
 * profissional, e-mail, telefone) e `draft_json` (o plano alimentar inteiro)
 * no banco, para sempre. Apagar o continente e guardar o conteúdo não é
 * apagar nada.
 *
 * O teste não procura coluna: procura O NOME DA PESSOA na linha inteira,
 * convertida em texto. Assim uma coluna nova que volte a guardar o dado cai
 * aqui, em vez de passar porque ninguém lembrou de citá-la.
 */
/**
 * O CONTRATO de `gramas` e `medida` — o que quem desenha a linha pode supor.
 *
 * Este bloco existe por causa de uma premissa falsa escrita num comentário do
 * aplicativo ("o leitor do servidor guarda mililitro em `gramas`, que é um
 * atalho dele"). Não guarda, e nunca guardou: volume e massa são grandezas
 * diferentes e a conversão depende do alimento, então `gramas` vem NULO
 * quando o plano fala em mililitro, e o volume continua visível no texto, com
 * a unidade que o plano escreveu. Premissa falsa documentada é pior do que
 * nenhuma: ela vira a justificativa do próximo conserto, e o conserto sai
 * errado.
 *
 * E a outra metade do contrato, que é onde nasce a duplicação da linha: as
 * gramas PODEM vir escritas dentro da própria descrição ("100 gramas de peito
 * de frango"), com `gramas: 100` repetindo o mesmo número em campo. Quem
 * monta a linha não pode colar a quantidade de novo no fim — sai "100 gramas
 * de peito de frango (100 g)".
 */
describe('o contrato de quantidade que o app lê', () => {
  /** Todas as opções dos PDFs de exemplo, como a API as devolve. */
  async function opcoesDeVerdade(
    c: Cenario,
    arquivo: string,
  ): Promise<Array<{ descricao: string; gramas: number | null; medida: string | null }>> {
    const enviado = await enviar(c, arquivo);
    const opcoes: Array<{ descricao: string; gramas: number | null; medida: string | null }> =
      [];
    for (const variante of enviado.body.importacao.rascunho.variantes) {
      for (const refeicao of variante.refeicoes) {
        for (const secao of refeicao.secoes) {
          for (const item of secao.itens) opcoes.push(...item.opcoes);
        }
      }
    }
    return opcoes;
  }

  it('mililitro NUNCA entra em `gramas` — e o volume não some do texto', async () => {
    const c = await cenario();
    try {
      const opcoes = [
        ...(await opcoesDeVerdade(c, 'plano-consultorio-a.pdf')),
        ...(await opcoesDeVerdade(c, 'plano-consultorio-b.pdf')),
      ];
      const comMl = opcoes.filter((opcao) => /\bml\b/i.test(opcao.descricao));
      // Se o corpo de exemplo deixar de ter mililitro, este teste vira
      // decoração — então ele cobra que o caso exista.
      expect(comMl.length).toBeGreaterThan(0);
      for (const opcao of comMl) {
        expect([opcao.descricao, opcao.gramas]).toEqual([opcao.descricao, null]);
      }
    } finally {
      await c.h.close();
    }
  });

  it('as gramas podem vir escritas na descrição, com `gramas` repetindo o número', async () => {
    const c = await cenario();
    try {
      const opcoes = await opcoesDeVerdade(c, 'plano-consultorio-a.pdf');
      const jaEscritas = opcoes.filter(
        (opcao) =>
          opcao.gramas !== null &&
          new RegExp(`${opcao.gramas}\\s*(?:g\\b|gr\\b|gramas?)`, 'i').test(opcao.descricao) &&
          !/\(\s*\d+(?:[.,]\d+)?\s*(?:g|gr|gramas?|ml)\s*\)\s*$/i.test(opcao.descricao),
      );
      /**
       * São sete neste PDF ("50 gramas de tapioca de goma", "100 gramas de
       * peito de frango…"). Quem desenhar a linha colando `gramas` no fim
       * imprime a quantidade duas vezes em todas elas.
       */
      expect(jaEscritas.length).toBeGreaterThan(0);
      expect(jaEscritas[0]!.descricao).toMatch(/^\d+\s*gramas?\s+de\s+/i);
    } finally {
      await c.h.close();
    }
  });
});

/**
 * O aviso de conferência fala do CADASTRO DE AGORA.
 *
 * Ele é uma comparação entre dois lados ("o PDF diz 33 anos e o cadastro diz
 * 41"), e um dos lados muda: a nutricionista importa o plano, vê o aviso,
 * percebe que a data de nascimento da ficha estava errada e a corrige. Se o
 * aviso fica congelado no que foi gravado no envio, a tela segue acusando uma
 * divergência que já não existe — na demonstração isso parece defeito do
 * produto, e quem aprende que o aviso mente para de ler o aviso que importa.
 */
describe('os avisos de conferência são recalculados, não congelados', () => {
  /** A data de nascimento que dá exatamente a idade pedida, hoje. */
  function nascimentoPara(anos: number): string {
    const hoje = new Date();
    const data = new Date(
      Date.UTC(hoje.getUTCFullYear() - anos, hoje.getUTCMonth(), hoje.getUTCDate()),
    );
    return data.toISOString().slice(0, 10);
  }

  const codigos = (corpo: any): string[] =>
    (corpo.importacao.avisos as Array<{ codigo: string }>).map((aviso) => aviso.codigo);

  it('corrigir a data de nascimento na ficha apaga o aviso de idade', async () => {
    // O PDF de exemplo diz "IDADE 34 anos"; a ficha nasce com 50.
    const c = await cenario({ nome: 'Helena Martins Duarte', nascimento: nascimentoPara(50) });
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      const id = enviado.body.importacao.id;
      expect(codigos(enviado.body)).toContain('idade-diferente');

      const corrigida = await chamar(c.h.app, 'PATCH', `/patients/${c.paciente.id}`, {
        token: c.nutri.token,
        body: { birthDate: nascimentoPara(34) },
      });
      expect(corrigida.status).toBe(200);

      const relida = await chamar(
        c.h.app,
        'GET',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token },
      );
      expect(codigos(relida.body)).not.toContain('idade-diferente');
      // E o aviso que CONTINUA valendo não some junto.
      expect(codigos(relida.body)).toContain('nome-diferente');
    } finally {
      await c.h.close();
    }
  });

  it('e corrigir o nome apaga o aviso de nome, na lista e na ficha', async () => {
    const c = await cenario({ nome: 'Helena Martins Duarte', nascimento: nascimentoPara(34) });
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      await chamar(c.h.app, 'PATCH', `/patients/${c.paciente.id}`, {
        token: c.nutri.token,
        body: { name: 'Joana Ribeiro da Silva' },
      });

      const lista = await chamar(c.h.app, 'GET', `/patients/${c.paciente.id}/plan-imports`, {
        token: c.nutri.token,
      });
      expect(lista.body.importacoes[0].avisos).toEqual([]);

      const uma = await chamar(
        c.h.app,
        'GET',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token },
      );
      expect(uma.body.importacao.avisos).toEqual([]);
    } finally {
      await c.h.close();
    }
  });
});

describe('descartar apaga o que foi LIDO do PDF, não só o arquivo', () => {
  /** O nome que está escrito dentro do PDF de exemplo. */
  const NO_DOCUMENTO = 'Joana Ribeiro da Silva';

  /** A linha inteira como texto, para procurar o dado em qualquer coluna. */
  async function linhaComoTexto(c: Cenario, id: number): Promise<string> {
    const linha = await c.h.db.get<{ tudo: string }>(
      `SELECT plan_imports::text AS tudo FROM plan_imports WHERE id = @id`,
      { id },
    );
    return linha!.tudo;
  }

  it('o nome, a idade e o rascunho somem da linha', async () => {
    const c = await cenario({ nome: 'Helena Martins Duarte' });
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      // Antes: o dado da outra pessoa está mesmo lá — senão o teste não prova nada.
      expect(await linhaComoTexto(c, id)).toContain(NO_DOCUMENTO);

      const apagou = await chamar(
        c.h.app,
        'DELETE',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token },
      );
      expect(apagou.status).toBe(200);

      const depois = await linhaComoTexto(c, id);
      expect(depois).not.toContain(NO_DOCUMENTO);
      const colunas = await c.h.db.get<Record<string, unknown>>(
        `SELECT status, file_bytes, header_json, warnings_json, draft_json,
                unparsed_json, conclusion_json, file_name
           FROM plan_imports WHERE id = @id`,
        { id },
      );
      expect(colunas!.status).toBe('descartado');
      for (const coluna of [
        'file_bytes',
        'header_json',
        'warnings_json',
        'draft_json',
        'unparsed_json',
        'conclusion_json',
      ]) {
        expect([coluna, colunas![coluna]]).toEqual([coluna, null]);
      }
      // O histórico de que alguém tentou importar aquilo FICA.
      expect(colunas!.file_name).toBe('plano-consultorio-a.pdf');
    } finally {
      await c.h.close();
    }
  });

  it('e a tela não mostra mais o bloco "este PDF diz ser de…"', async () => {
    const c = await cenario({ nome: 'Helena Martins Duarte' });
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      await chamar(c.h.app, 'DELETE', `/patients/${c.paciente.id}/plan-imports/${id}`, {
        token: c.nutri.token,
      });
      const lida = await chamar(
        c.h.app,
        'GET',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token },
      );
      expect(lida.status).toBe(200);
      expect(JSON.stringify(lida.body)).not.toContain(NO_DOCUMENTO);
      expect(lida.body.importacao.documento).toBeNull();
      expect(lida.body.importacao.rascunho).toBeNull();
      expect(lida.body.importacao.status).toBe('descartado');
    } finally {
      await c.h.close();
    }
  });

  it('o prazo de 180 dias leva o cabeçalho e o rascunho, e o plano fica de pé', async () => {
    const c = await cenario({ nome: 'Helena Martins Duarte' });
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      await chamar(c.h.app, 'POST', `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`, {
        token: c.nutri.token,
        body: {},
      });
      await c.h.db.run(
        `UPDATE plan_imports SET created_at = now() - interval '200 days' WHERE id = @id`,
        { id },
      );
      expect(await expurgarPdfsVencidos(c.h.db, { dias: 180 })).toBe(1);

      expect(await linhaComoTexto(c, id)).not.toContain(NO_DOCUMENTO);
      const colunas = await c.h.db.get<{ cabecalho: string | null; rascunho: string | null }>(
        `SELECT header_json AS cabecalho, draft_json AS rascunho
           FROM plan_imports WHERE id = @id`,
        { id },
      );
      expect(colunas!.cabecalho).toBeNull();
      /**
       * O RASCUNHO sai junto, mesmo aprovado — e esta linha é a lição.
       *
       * A primeira versão deste expurgo poupava `draft_json` da importação
       * aprovada, com o argumento de que o plano já vive no banco. Só que
       * dentro do rascunho vai `linhasDeCabecalho`: o topo do documento
       * copiado cru, com "Joana Ribeiro da Silva", "IDADE 34 anos", o e-mail
       * e o telefone. O argumento estava certo sobre a comida e errado sobre
       * a pessoa, e o dado voltava por outra coluna.
       */
      expect(colunas!.rascunho).toBeNull();
      const plano = await chamar(c.h.app, 'GET', '/me/plan', { token: c.paciente.token });
      expect(plano.body.variantes.length).toBe(4);
    } finally {
      await c.h.close();
    }
  });

  /**
   * O que o caminho ANTIGO deixou gravado. Em produção há linhas descartadas
   * sem bytes e com o cabeçalho inteiro: consertar o caminho novo não limpa o
   * passado, e é a manutenção que tem de limpar — sem ninguém lembrar.
   */
  it('a manutenção limpa o resto que o descarte antigo deixou', async () => {
    const c = await cenario({ nome: 'Helena Martins Duarte' });
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      // Exatamente o que o código antigo fazia: só os bytes.
      await c.h.db.run(
        `UPDATE plan_imports
            SET status = 'descartado', file_bytes = NULL, file_purged_at = now()
          WHERE id = @id`,
        { id },
      );
      expect(await linhaComoTexto(c, id)).toContain(NO_DOCUMENTO);

      expect(await limparRestosDeImportacoes(c.h.db)).toBe(1);
      expect(await linhaComoTexto(c, id)).not.toContain(NO_DOCUMENTO);
      // E a segunda corrida não tem o que fazer: não é trabalho sem fim.
      expect(await limparRestosDeImportacoes(c.h.db)).toBe(0);
    } finally {
      await c.h.close();
    }
  });
});

describe('o PDF é de outra pessoa: avisa, e NÃO escreve no cadastro', () => {
  it('avisa quando o nome do PDF não parece o do paciente', async () => {
    const c = await cenario({ nome: 'Helena Martins Duarte' });
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      const avisos = enviado.body.importacao.avisos;
      expect(avisos.some((a: any) => a.codigo === 'nome-diferente')).toBe(true);
      expect(avisos[0].mensagem).toContain('Joana Ribeiro da Silva');
      expect(avisos[0].mensagem).toContain('Helena Martins Duarte');
    } finally {
      await c.h.close();
    }
  });

  it('não avisa quando bate (um prenome e um sobrenome bastam)', async () => {
    const c = await cenario({ nome: 'Joana R. da Silva' });
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      const avisos = enviado.body.importacao.avisos;
      expect(avisos.filter((a: any) => a.codigo === 'nome-diferente')).toHaveLength(0);
    } finally {
      await c.h.close();
    }
  });

  /**
   * O ponto mais grave do arquivo inteiro: o PDF diz "Joana Ribeiro da
   * Silva, 34 anos" e a ficha é da Helena, de outra idade. Depois de
   * importar E APROVAR, a ficha da Helena tem de estar intacta.
   */
  it('nem o nome nem a data de nascimento do cadastro são tocados', async () => {
    const c = await cenario({ nome: 'Helena Martins Duarte', nascimento: '1990-05-09' });
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      await chamar(c.h.app, 'POST', `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`, {
        token: c.nutri.token,
        body: {},
      });

      const ficha = await chamar(c.h.app, 'GET', `/patients/${c.paciente.id}`, {
        token: c.nutri.token,
      });
      expect(ficha.body.patient.name).toBe('Helena Martins Duarte');
      expect(ficha.body.patient.birthDate).toBe('1990-05-09');
    } finally {
      await c.h.close();
    }
  });

  /**
   * O profissional que assina o PDF não é o do app. O campo do perfil é
   * quem CADASTROU; a autoria do documento fica na importação, com outro
   * nome e sem se misturar.
   */
  it('o nutricionista do PDF não vira o responsável pelo cadastro', async () => {
    const c = await cenario();
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      expect(enviado.body.importacao.documento.profissionalQueAssina).toContain('Helena Prado');

      const ficha = await chamar(c.h.app, 'GET', `/patients/${c.paciente.id}`, {
        token: c.nutri.token,
      });
      expect(ficha.body.patient.registeredBy.name).toBe('Dra. Ana Souza');
    } finally {
      await c.h.close();
    }
  });

  it('o documento é devolvido para conferência, com nome e idade', async () => {
    const c = await cenario();
    try {
      const documento = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.documento;
      expect(documento.pacienteNoDocumento).toBe('Joana Ribeiro da Silva');
      expect(documento.idadeNoDocumento).toBe(34);
    } finally {
      await c.h.close();
    }
  });
});

describe('as duas colunas não se misturam', () => {
  /**
   * Na ordem do arquivo, a primeira página entrega
   * "DIA A DIA OPÇÃO 1 DIA A DIA OPÇÃO 2" numa linha só, e os itens das duas
   * dietas intercalados. É o primeiro lugar onde a importação quebra.
   */
  it('cada variante fica com o seu próprio café da manhã', async () => {
    const c = await cenario();
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.rascunho;
      const um = rascunho.variantes.find((v: any) => v.nome === 'DIA A DIA OPÇÃO 1');
      const dois = rascunho.variantes.find((v: any) => v.nome === 'DIA A DIA OPÇÃO 2');

      expect(um.refeicoes[0].horario).toBe('07:30');
      expect(dois.refeicoes[0].horario).toBe('07:00');

      const textoDoUm = JSON.stringify(um.refeicoes[0]);
      const textoDoDois = JSON.stringify(dois.refeicoes[0]);
      // A aveia é só da opção 2; o pão francês é só da opção 1.
      expect(textoDoUm).toContain('pao frances');
      expect(textoDoUm).not.toContain('aveia em flocos');
      expect(textoDoDois).toContain('aveia em flocos');
      expect(textoDoDois).not.toContain('pao frances');
    } finally {
      await c.h.close();
    }
  });

  it('nenhum título de variante sai grudado no da coluna ao lado', async () => {
    const c = await cenario();
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.rascunho;
      for (const variante of rascunho.variantes) {
        expect(variante.nome).not.toMatch(/OPÇÃO 1.*OPÇÃO 2/);
      }
    } finally {
      await c.h.close();
    }
  });
});

describe('o conjunto de equivalentes, que é o coração do plano', () => {
  /**
   * São CINCO opções, e não quatro: "4 colheres de arroz cheias, picada de
   * batata-inglesa assada (240 g)" são dois pratos, separados por vírgula. A
   * vírgula passava calada e os dois saíam emendados num equivalente só — um
   * prato que o plano não oferece. Ela só corta quando cada pedaço tem
   * quantidade própria (ver `separarPorVirgula`), senão "ovo, galinha,
   * inteiro, cozido" viraria quatro alimentos.
   */
  it('um item com três "ou" e uma vírgula vira cinco opções, com as gramas', async () => {
    const c = await cenario();
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.rascunho;
      const almoco = rascunho.variantes[0].refeicoes.find((r: any) => r.nome === 'ALMOÇO');
      const entrada = almoco.secoes.find((s: any) => s.nome === 'ENTRADA');
      const arroz = entrada.itens[0];

      expect(arroz.opcoes).toHaveLength(5);
      expect(arroz.opcoes.map((o: any) => o.gramas)).toEqual([170, null, 240, 280, 110]);
      expect(arroz.opcoes[0].medida).toBe('2 escumadeiras médias cheias');
      expect(arroz.opcoes[1].medida).toBe('4 colheres');
      expect(arroz.opcoes[4].descricao).toContain('macarrão');
    } finally {
      await c.h.close();
    }
  });

  /**
   * "(acém OU musculo OU file mignon OU patinho)" é o MESMO equivalente
   * dito de outro jeito, não quatro escolhas a mais. Tratá-lo como
   * equivalente inventaria comida que o plano não deu.
   */
  it('o "OU" de dentro dos parênteses é variação, não equivalente novo', async () => {
    const c = await cenario();
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.rascunho;
      const almoco = rascunho.variantes[0].refeicoes.find((r: any) => r.nome === 'ALMOÇO');
      const entrada = almoco.secoes.find((s: any) => s.nome === 'ENTRADA');
      const carne = entrada.itens.find((i: any) => i.original.includes('peito de frango'));

      expect(carne.opcoes).toHaveLength(2);
      expect(carne.opcoes[1].variacoes).toEqual(['acém', 'musculo', 'file mignon', 'patinho']);
    } finally {
      await c.h.close();
    }
  });

  it('item sem quantidade é marcado, e não vira "não entendi"', async () => {
    const c = await cenario();
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.rascunho;
      const texto = JSON.stringify(rascunho);
      expect(texto).toContain('SALADA A VONTADE');
      const salada = rascunho.variantes[0].refeicoes
        .flatMap((r: any) => r.secoes.flatMap((s: any) => s.itens))
        .find((i: any) => i.original === 'SALADA A VONTADE');
      expect(salada.semQuantidade).toBe(true);
      expect(salada.entendido).toBe(true);
    } finally {
      await c.h.close();
    }
  });

  it('as seções e o bloco de notas chegam inteiros', async () => {
    const c = await cenario();
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.rascunho;
      const jejum = rascunho.variantes.find((v: any) => v.nome === '2 REFS (JEJUM)');
      const lanche = jejum.refeicoes.find((r: any) => r.nome === 'LANCHE DA TARDE');
      expect(lanche.notas.join(' ')).toContain('Pode comer 3 pães com ovo');

      const almoco = jejum.refeicoes.find((r: any) => r.nome === 'ALMOÇO');
      expect(almoco.secoes.map((s: any) => s.nome)).toContain('ENTRADA');
    } finally {
      await c.h.close();
    }
  });

  it('depois de aprovado, o paciente recebe as opções como estrutura', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      await chamar(c.h.app, 'POST', `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`, {
        token: c.nutri.token,
        body: {},
      });

      const plano = await chamar(c.h.app, 'GET', '/me/plan', { token: c.paciente.token });
      const variante = plano.body.variantes[0];
      const almoco = variante.refeicoes.find((r: any) => r.nome === 'ALMOÇO');
      const arroz = almoco.itens.find((i: any) => i.secao === 'ENTRADA');
      expect(arroz.opcoes).toHaveLength(5);
      expect(arroz.opcoes[0].gramas).toBe(170);
      expect(arroz.opcoes[0].medida).toBe('2 escumadeiras médias cheias');
    } finally {
      await c.h.close();
    }
  });
});

describe('não decorei o exemplo: outro consultório', () => {
  /**
   * Marca, profissional, paciente, horários, recuos e número de variantes
   * diferentes — e nenhuma palavra do primeiro arquivo serve de âncora.
   */
  it('lê um plano de outra clínica, com duas variantes em vez de quatro', async () => {
    const c = await cenario({ nome: 'Marcos Antunes de Lima' });
    try {
      const enviado = await enviar(c, 'plano-consultorio-b.pdf');
      expect(enviado.status).toBe(201);
      const rascunho = enviado.body.importacao.rascunho;
      expect(rascunho.variantes.map((v: any) => v.nome)).toEqual([
        'PLANO DIA COMUM',
        'PLANO DIA DE TREINO',
      ]);

      const comum = rascunho.variantes[0];
      expect(comum.refeicoes.map((r: any) => r.horario)).toEqual(['06:45', '11:30', '19:40']);
      expect(comum.refeicoes[1].secoes[0].nome).toBe('PRATO PRINCIPAL');
    } finally {
      await c.h.close();
    }
  });

  it('e o cabeçalho da outra clínica também é lido, sem nenhuma marca no código', async () => {
    const c = await cenario({ nome: 'Marcos Antunes de Lima' });
    try {
      const documento = (await enviar(c, 'plano-consultorio-b.pdf')).body.importacao.documento;
      expect(documento.pacienteNoDocumento).toBe('Marcos Antunes de Lima');
      expect(documento.idadeNoDocumento).toBe(41);
      expect(documento.profissionalQueAssina).toContain('Caio Nogueira');
      expect(documento.contatos.join(' ')).toContain('caio@nutrivida.exemplo');
    } finally {
      await c.h.close();
    }
  });

  it('os equivalentes também funcionam lá', async () => {
    const c = await cenario({ nome: 'Marcos Antunes de Lima' });
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-b.pdf')).body.importacao.rascunho;
      const almoco = rascunho.variantes[0].refeicoes.find((r: any) => r.nome === 'ALMOÇO');
      const arroz = almoco.secoes[0].itens[0];
      expect(arroz.opcoes).toHaveLength(2);
      expect(arroz.opcoes.map((o: any) => o.gramas)).toEqual([150, 210]);
    } finally {
      await c.h.close();
    }
  });
});

/**
 * ===========================================================================
 * O plano que o reconhecimento por TAMANHO não enxerga
 * ===========================================================================
 *
 * Consultório C tem os títulos em NEGRITO DO MESMO TAMANHO do corpo — o que
 * sai de material feito em Canva —, nenhum marcador de lista, uma linha-
 * rótulo menos recuada que os itens, um mililitro numa observação e
 * equivalentes ligados por vírgula e por barra.
 *
 * Cada teste daqui corresponde a um defeito que estava em produção e era
 * MUDO: o resultado parecia um plano normal. É o pior tipo, porque o desenho
 * inteiro se apoia em "a nutricionista revisa", e o que ela revisa parecia
 * certo.
 */
describe('título em negrito do mesmo tamanho do corpo', () => {
  it('ainda assim separa as DUAS variantes, em vez de juntá-las numa', async () => {
    const c = await cenario({ nome: 'Lucas Ferreira Campos' });
    try {
      const enviado = await enviar(c, 'plano-consultorio-c.pdf');
      expect(enviado.status).toBe(201);
      const variantes = enviado.body.importacao.rascunho.variantes;
      expect(variantes.map((v: any) => v.nome)).toEqual([
        'SEMANA A - DIA PADRAO',
        'SEMANA B - DIA DE TREINO',
      ]);
      // Nenhum dia com dois "CAFÉ DA MANHÃ" dentro, que era o sintoma.
      for (const variante of variantes) {
        const nomes = variante.refeicoes.map((r: any) => r.nome);
        expect(new Set(nomes).size).toBe(nomes.length);
      }
    } finally {
      await c.h.close();
    }
  });

  /** Reconhecido por sinal fraco é reconhecido COM AVISO, não em silêncio. */
  it('e avisa que a confiança foi baixa', async () => {
    const c = await cenario({ nome: 'Lucas Ferreira Campos' });
    try {
      const importacao = (await enviar(c, 'plano-consultorio-c.pdf')).body.importacao;
      const aviso = importacao.naoEntendido.find((n: any) =>
        n.trecho.includes('SEMANA A'),
      );
      expect(aviso).toBeTruthy();
      expect(aviso.motivo).toContain('negrito');
    } finally {
      await c.h.close();
    }
  });
});

describe('a linha-rótulo não engole mais a refeição inteira', () => {
  it('os itens continuam itens, e nenhum some dentro do outro', async () => {
    const c = await cenario({ nome: 'Lucas Ferreira Campos' });
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-c.pdf')).body.importacao.rascunho;
      const cafe = rascunho.variantes[0].refeicoes[0];
      const itens = cafe.secoes.flatMap((s: any) => s.itens);
      const originais = itens.map((i: any) => i.original);

      expect(originais).toContain('60 gramas de cuscuz');
      expect(originais.some((o: string) => o.startsWith('UMA PORCAO DE FRUTA'))).toBe(true);
      // "VERDURAS A VONTADE" sumia dentro do item anterior — e saía como
      // entendido, o que é o pior jeito de errar.
      expect(originais).toContain('VERDURAS A VONTADE');
      for (const original of originais) {
        expect(original).not.toContain('VONTADE 60');
        expect(original.length).toBeLessThan(120);
      }
    } finally {
      await c.h.close();
    }
  });

  it('o rótulo vira seção, e isso é DITO na revisão', async () => {
    const c = await cenario({ nome: 'Lucas Ferreira Campos' });
    try {
      const importacao = (await enviar(c, 'plano-consultorio-c.pdf')).body.importacao;
      const cafe = importacao.rascunho.variantes[0].refeicoes[0];
      expect(cafe.secoes.map((s: any) => s.nome)).toContain('Opcao unica');
      const aviso = importacao.naoEntendido.find((n: any) => n.trecho === 'Opcao unica');
      expect(aviso).toBeTruthy();
      expect(aviso.motivo).toContain('menos recuada');
    } finally {
      await c.h.close();
    }
  });
});

describe('os números que não podem ser inventados', () => {
  /**
   * "UMA PORÇÃO DE FRUTA (1 maçã OU 1 banana OU 100g de mamão OU 1 kiwi)"
   * saía com `gramas: 100`, colhido de DENTRO do parêntese. "Uma porção de
   * fruta — 100 g" está errado para a maçã, a banana e o kiwi.
   */
  it('a grama de dentro do parêntese de variação não vira a grama do item', async () => {
    const c = await cenario({ nome: 'Lucas Ferreira Campos' });
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-c.pdf')).body.importacao.rascunho;
      const itens = rascunho.variantes[0].refeicoes[0].secoes.flatMap((s: any) => s.itens);
      const fruta = itens.find((i: any) => i.original.startsWith('UMA PORCAO DE FRUTA'));
      expect(fruta.opcoes[0].gramas).toBeNull();
      // A quantidade que o plano DEU ("uma porção") continua na tela.
      expect(fruta.opcoes[0].medida).toBe('UMA PORCAO');
      expect(fruta.opcoes[0].variacoes).toHaveLength(4);
      expect(fruta.entendido).toBe(true);
    } finally {
      await c.h.close();
    }
  });

  /** Mililitro não é grama, e a observação não é item. */
  it('"beber 500 ml de agua" vira nota, e não um item de 500 g', async () => {
    const c = await cenario({ nome: 'Lucas Ferreira Campos' });
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-c.pdf')).body.importacao.rascunho;
      const cafe = rascunho.variantes[0].refeicoes[0];
      expect(cafe.notas.join(' ')).toContain('500 ml');
      const itens = cafe.secoes.flatMap((s: any) => s.itens);
      for (const item of itens) {
        for (const opcao of item.opcoes) expect(opcao.gramas).not.toBe(500);
      }
    } finally {
      await c.h.close();
    }
  });

  it('vírgula e barra também ligam equivalentes', async () => {
    const c = await cenario({ nome: 'Lucas Ferreira Campos' });
    try {
      const rascunho = (await enviar(c, 'plano-consultorio-c.pdf')).body.importacao.rascunho;
      const itens = rascunho.variantes[1].refeicoes[0].secoes.flatMap((s: any) => s.itens);

      const barra = itens.find((i: any) => i.original.includes('/'));
      expect(barra.opcoes.map((o: any) => o.gramas)).toEqual([46, 60]);

      const virgula = itens.find((i: any) => i.original.includes('batata-inglesa'));
      expect(virgula.opcoes).toHaveLength(2);
      expect(virgula.opcoes[1].gramas).toBe(240);
    } finally {
      await c.h.close();
    }
  });
});

describe('o que não foi entendido APARECE', () => {
  it('a linha que não virou item vai para a revisão com o trecho original', async () => {
    const c = await cenario({ nome: 'Marcos Antunes de Lima' });
    try {
      const importacao = (await enviar(c, 'plano-consultorio-b.pdf')).body.importacao;
      const naoEntendido = importacao.naoEntendido;
      expect(naoEntendido.length).toBeGreaterThan(0);
      const instrucao = naoEntendido.find((n: any) => n.trecho.includes('bater tudo com gelo'));
      expect(instrucao).toBeTruthy();
      expect(instrucao.motivo).toContain('quantidade');
      expect(instrucao.pagina).toBe(1);
    } finally {
      await c.h.close();
    }
  });
});

describe('PDF que não dá para ler: recusa honesta, nunca plano vazio', () => {
  /**
   * É o estado dos DOIS exemplos reais que motivaram esta função: feitos em
   * programa de desenho e exportados com o miolo rasterizado. Devolver um
   * rascunho com as duas palavras do título e chamar de plano seria o pior
   * resultado possível — alguém aprovaria num dia corrido.
   */
  it('miolo em imagem: 422, com o motivo e o que fazer', async () => {
    const c = await cenario();
    try {
      const enviado = await enviar(c, 'plano-em-imagem.pdf');
      expect(enviado.status).toBe(422);
      expect(enviado.body.error).toBe('pdf_sem_texto');
      expect(enviado.body.message).toContain('imagens');
      expect(enviado.body.message).toContain('selecionável');
    } finally {
      await c.h.close();
    }
  });

  it('e não deixa importação nenhuma para trás', async () => {
    const c = await cenario();
    try {
      await enviar(c, 'plano-em-imagem.pdf');
      const lista = await chamar(c.h.app, 'GET', `/patients/${c.paciente.id}/plan-imports`, {
        token: c.nutri.token,
      });
      expect(lista.body.importacoes).toEqual([]);
    } finally {
      await c.h.close();
    }
  });

  it('arquivo que não é PDF: 422, sem pilha de erro na cara de ninguém', async () => {
    const c = await cenario();
    try {
      const enviado = await chamar(
        c.h.app,
        'POST',
        `/patients/${c.paciente.id}/plan-imports`,
        {
          token: c.nutri.token,
          body: {
            fileName: 'foto.jpg',
            fileBase64: Buffer.from('isto não é um pdf, é um texto').toString('base64'),
          },
        },
      );
      expect(enviado.status).toBe(422);
      expect(enviado.body.message).toContain('não é um PDF');
    } finally {
      await c.h.close();
    }
  });
});

describe('o PDF original fica guardado', () => {
  it('dá para baixar o arquivo exatamente como veio', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      const resposta = await c.h.app.inject({
        method: 'GET',
        url: `/patients/${c.paciente.id}/plan-imports/${id}/arquivo`,
        headers: { authorization: `Bearer ${c.nutri.token}` },
      });
      expect(resposta.statusCode).toBe(200);
      expect(resposta.headers['content-type']).toContain('application/pdf');
      const original = readFileSync(path.join(PDFS, 'plano-consultorio-a.pdf'));
      expect(Buffer.from(resposta.rawPayload).equals(original)).toBe(true);
    } finally {
      await c.h.close();
    }
  });

  /**
   * O arquivo veio de outro consultório, por um caminho que ninguém
   * controla, e PDF é formato que executa JavaScript. É o único lugar da
   * API que devolve documento de terceiro para um visualizador abrir.
   */
  it('e vem com a política mais fechada que existe', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      const resposta = await c.h.app.inject({
        method: 'GET',
        url: `/patients/${c.paciente.id}/plan-imports/${id}/arquivo`,
        headers: { authorization: `Bearer ${c.nutri.token}` },
      });
      expect(resposta.headers['content-security-policy']).toContain('sandbox');
      expect(resposta.headers['x-content-type-options']).toBe('nosniff');
      expect(resposta.headers['cache-control']).toContain('no-store');
    } finally {
      await c.h.close();
    }
  });
});

describe('a revisão da nutricionista ganha da transcrição', () => {
  it('corrigir o rascunho e aprovar grava o CORRIGIDO', async () => {
    const c = await cenario();
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      const id = enviado.body.importacao.id;
      const rascunho = enviado.body.importacao.rascunho;
      rascunho.variantes[0].nome = 'Dia comum (revisado)';
      rascunho.variantes[0].refeicoes[0].secoes[0].itens[0].opcoes[0].gramas = 55;

      const salvo = await chamar(
        c.h.app,
        'PATCH',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token, body: { rascunho } },
      );
      expect(salvo.status).toBe(200);
      expect(salvo.body.importacao.rascunho.variantes[0].nome).toBe('Dia comum (revisado)');

      await chamar(c.h.app, 'POST', `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`, {
        token: c.nutri.token,
        body: {},
      });
      const plano = await chamar(c.h.app, 'GET', '/me/plan', { token: c.paciente.token });
      expect(plano.body.variantes[0].nome).toBe('Dia comum (revisado)');
      expect(plano.body.variantes[0].refeicoes[0].itens[0].opcoes[0].gramas).toBe(55);
    } finally {
      await c.h.close();
    }
  });

  it('importação já aprovada não aceita mais edição', async () => {
    const c = await cenario();
    try {
      const enviado = await enviar(c, 'plano-consultorio-a.pdf');
      const id = enviado.body.importacao.id;
      await chamar(c.h.app, 'POST', `/patients/${c.paciente.id}/plan-imports/${id}/aprovar`, {
        token: c.nutri.token,
        body: {},
      });
      const tarde = await chamar(
        c.h.app,
        'PATCH',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: c.nutri.token, body: { rascunho: enviado.body.importacao.rascunho } },
      );
      expect(tarde.status).toBe(404);
    } finally {
      await c.h.close();
    }
  });
});

describe('quem pode importar', () => {
  it('o paciente não importa plano para si mesmo', async () => {
    const c = await cenario();
    try {
      const tentativa = await chamar(
        c.h.app,
        'POST',
        `/patients/${c.paciente.id}/plan-imports`,
        {
          token: c.paciente.token,
          body: { fileName: 'x.pdf', fileBase64: base64('plano-consultorio-a.pdf') },
        },
      );
      expect(tentativa.status).toBe(403);
    } finally {
      await c.h.close();
    }
  });

  it('nutricionista de outro consultório não enxerga a importação', async () => {
    const c = await cenario();
    try {
      const id = (await enviar(c, 'plano-consultorio-a.pdf')).body.importacao.id;
      const outra = await criarNutricionista(c.h.app, 'intrusa.import@exemplo.com');
      const tentativa = await chamar(
        c.h.app,
        'GET',
        `/patients/${c.paciente.id}/plan-imports/${id}`,
        { token: outra.token },
      );
      expect(tentativa.status).toBe(404);
    } finally {
      await c.h.close();
    }
  });
});
