/**
 * A "Conclusão": o segundo PDF, atrás de um botão, separado das refeições.
 *
 * O dono pediu assim, e a razão se sustenta sozinha: o plano se consulta
 * todo dia, com fome e pressa; a explicação se lê uma vez e se relê quando
 * bate a dúvida de por que a dieta é assim. Misturar atrapalha as duas
 * leituras.
 *
 * O teste que mais importa aqui é o do **número que não está escrito**. No
 * exemplo real, os macros (2022 kcal, 46,3 g de lipídios…) estão dentro de
 * um GRÁFICO, que é imagem, e nenhuma leitura de texto os alcança. A API
 * tem de dizer isso em português e deixar os campos vazios — um número de
 * caloria inventado no plano de alguém é pior que um campo em branco,
 * porque o campo em branco a pessoa vê.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { chamar, criarApp, criarNutricionista, criarPaciente, type Harness } from './apoio.js';
import { lerConclusao } from '../src/plano-importado/conclusao.js';
import { lerPdf } from '../src/plano-importado/pdf/index.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PDFS = path.join(RAIZ, 'test', 'pdfs');

beforeAll(() => {
  if (existsSync(path.join(PDFS, 'explicacao-com-macros.pdf'))) return;
  execFileSync('node', [path.join(RAIZ, 'scripts', 'gerar-pdfs-de-exemplo.mjs')], {
    cwd: RAIZ,
    stdio: 'pipe',
  });
});

const lerArquivo = (nome: string): Buffer => readFileSync(path.join(PDFS, nome));

async function conclusaoDe(nome: string) {
  const lido = await lerPdf(new Uint8Array(lerArquivo(nome)));
  return lerConclusao(lido.linhas);
}

describe('os números, quando estão escritos', () => {
  it('lê água, calorias e os quatro macros', async () => {
    const c = await conclusaoDe('explicacao-com-macros.pdf');
    expect(c.aguaMl).toBe(3000);
    expect(c.kcal).toBe(2450);
    expect(c.lipidioG).toBe(68.5);
    expect(c.carboidratoG).toBe(290);
    expect(c.proteinaG).toBe(165);
    expect(c.fibraG).toBe(38.2);
    expect(c.faltando).toEqual([]);
  });

  /**
   * `165.0` é cento e sessenta e cinco. A primeira versão tirava todo ponto
   * antes de converter e lia 1650 — um macro dez vezes maior.
   */
  it('não confunde o ponto decimal com separador de milhar', async () => {
    const c = await conclusaoDe('explicacao-com-macros.pdf');
    expect(c.proteinaG).toBeLessThan(400);
    expect(c.carboidratoG).toBeLessThan(1000);
  });
});

describe('os números que estão dentro de uma imagem', () => {
  it('ficam em branco, e a resposta diz por quê', async () => {
    const c = await conclusaoDe('explicacao-sem-macros.pdf');
    expect(c.kcal).toBeNull();
    expect(c.proteinaG).toBeNull();
    expect(c.faltando.join(' ')).toContain('GRÁFICO');
    expect(c.faltando.join(' ')).toContain('imagem');
  });

  /**
   * "DEFICIT CALORICO DE 700KCAL" é o déficit, não a meta. Tomá-lo pela
   * meta diária poria 700 kcal/dia no plano de alguém, em silêncio.
   */
  it('e o déficit calórico NÃO é confundido com a meta do dia', async () => {
    const c = await conclusaoDe('explicacao-sem-macros.pdf');
    expect(c.kcal).toBeNull();
  });

  it('mas a meta de água e o texto saem inteiros', async () => {
    const c = await conclusaoDe('explicacao-sem-macros.pdf');
    expect(c.aguaMl).toBe(3500);
    expect(c.paragrafos.join(' ')).toContain('FUNCIONAMENTO INTESTINAL');
  });

  /**
   * O nome do topo é de QUEM O PDF DIZ SER, e pode não ser a paciente desta
   * ficha. Emendado no corpo da Conclusão, ele vira dado pessoal de terceiro
   * na tela de quem não tem nada com isso.
   */
  it('e o cabeçalho inteiro fica FORA do texto entregue ao paciente', async () => {
    const c = await conclusaoDe('explicacao-sem-macros.pdf');
    const corpo = c.paragrafos.join('\n');
    expect(corpo).not.toContain('Joana Ribeiro da Silva');
    expect(corpo).not.toContain('Dra. Helena');
    expect(corpo).not.toContain('IDADE 34 anos');
    // E o que é explicação continua inteiro.
    expect(corpo).toContain('FUNCIONAMENTO INTESTINAL');
    expect(corpo).toContain('3.5 LITROS');
  });

  it('o cabeçalho não é costurado dentro do primeiro parágrafo', async () => {
    const c = await conclusaoDe('explicacao-sem-macros.pdf');
    const longo = c.paragrafos.find((p) => p.includes('CONSUMIR O MÁXIMO'));
    expect(longo).toBeTruthy();
    expect(longo).not.toContain('Dra. Helena');
  });
});

describe('a conclusão no aplicativo', () => {
  let h: Harness;

  it('vem separada do plano, e só depois de aprovada', async () => {
    h = await criarApp();
    try {
      const nutri = await criarNutricionista(h.app, 'ana.conclusao@exemplo.com');
      const paciente = await criarPaciente(h.app, nutri, {
        email: 'p.conclusao@exemplo.com',
        name: 'Marcos Antunes de Lima',
      });

      const antes = await chamar(h.app, 'GET', '/me/plan/conclusao', {
        token: paciente.token,
      });
      expect(antes.body.conclusao).toBeNull();

      const enviado = await chamar(h.app, 'POST', `/patients/${paciente.id}/plan-imports`, {
        token: nutri.token,
        body: {
          fileName: 'explicacao.pdf',
          fileBase64: lerArquivo('explicacao-com-macros.pdf').toString('base64'),
          kind: 'explicacao',
        },
      });
      expect(enviado.status).toBe(201);
      expect(enviado.body.importacao.conclusao.kcal).toBe(2450);

      // Ainda não vale: rascunho é rascunho, também aqui.
      const noMeio = await chamar(h.app, 'GET', '/me/plan/conclusao', {
        token: paciente.token,
      });
      expect(noMeio.body.conclusao).toBeNull();

      await chamar(
        h.app,
        'POST',
        `/patients/${paciente.id}/plan-imports/${enviado.body.importacao.id}/aprovar`,
        { token: nutri.token, body: {} },
      );

      const depois = await chamar(h.app, 'GET', '/me/plan/conclusao', {
        token: paciente.token,
      });
      expect(depois.body.conclusao.aguaMl).toBe(3000);
      expect(depois.body.conclusao.kcal).toBe(2450);
      expect(depois.body.conclusao.texto).toContain('massa magra');
    } finally {
      await h.close();
    }
  });

  /**
   * A chave `show_calories` vale aqui também. Ela é aplicada no SERVIDOR em
   * todo o resto do sistema, e a conclusão importada não pode ser a porta
   * dos fundos para o número que a nutricionista decidiu não mostrar.
   */
  it('com as calorias desligadas, nenhum número de macro sai', async () => {
    h = await criarApp();
    try {
      const nutri = await criarNutricionista(h.app, 'ana.conclusao2@exemplo.com');
      const paciente = await criarPaciente(h.app, nutri, {
        email: 'p.conclusao2@exemplo.com',
        name: 'Marcos Antunes de Lima',
      });
      const enviado = await chamar(h.app, 'POST', `/patients/${paciente.id}/plan-imports`, {
        token: nutri.token,
        body: {
          fileName: 'explicacao.pdf',
          fileBase64: lerArquivo('explicacao-com-macros.pdf').toString('base64'),
          kind: 'explicacao',
        },
      });
      await chamar(
        h.app,
        'POST',
        `/patients/${paciente.id}/plan-imports/${enviado.body.importacao.id}/aprovar`,
        { token: nutri.token, body: {} },
      );
      await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
        token: nutri.token,
        body: { showCalories: false },
      });

      const resposta = await chamar(h.app, 'GET', '/me/plan/conclusao', {
        token: paciente.token,
      });
      const conclusao = resposta.body.conclusao;
      expect(conclusao.aguaMl).toBe(3000);
      expect(conclusao.kcal).toBeUndefined();
      expect(conclusao.proteinaG).toBeUndefined();
      expect(JSON.stringify(conclusao)).not.toContain('2450');
      expect(JSON.stringify(conclusao)).not.toContain('165.0');
      // E o paciente sabe que faltou pedaço, em vez de achar que quebrou.
      expect(conclusao.escondeuTrechos).toBe(true);
      expect(conclusao.texto).toContain('fale com ela');
      // O que não é número continua lá.
      expect(conclusao.texto).toContain('massa magra');
    } finally {
      await h.close();
    }
  });
});
