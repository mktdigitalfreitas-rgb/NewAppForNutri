/**
 * Feliz aniversário.
 *
 * Pedido do dono, e das coisas que dão errado de um jeito constrangedor:
 * mandar duas vezes, mandar no dia errado, ou nunca mandar para quem nasceu
 * em 29 de fevereiro. Os três têm teste aqui.
 *
 * O que o texto NÃO faz também é testado, porque é regra de produto e não
 * gosto de redator: a mensagem de aniversário não fala de peso, de meta nem
 * de dieta. É o aniversário da pessoa, não uma oportunidade de cobrar
 * adesão.
 */
import { describe, expect, it } from 'vitest';
import { ehAniversario, rodarAutomacoes, definirInterruptor } from '../src/automations/index.js';
import { TEXTOS } from '../src/automations/textos.js';
import { chamar, criarApp, criarNutricionista, criarPaciente, type Harness } from './apoio.js';

describe('ehAniversario', () => {
  it('bate no dia, e só no dia', () => {
    expect(ehAniversario('1990-05-09', '2026-05-09')).toBe(true);
    expect(ehAniversario('1990-05-09', '2026-05-08')).toBe(false);
    expect(ehAniversario('1990-05-09', '2026-09-05')).toBe(false);
  });

  /**
   * Sem este caso, quem nasceu em 29/2 ficaria sem aniversário em três de
   * cada quatro anos — e seria o único recurso do sistema que falha em
   * silêncio, para sempre, para a mesma pessoa.
   */
  it('29 de fevereiro: no ano bissexto é 29, no ano comum é 28', () => {
    expect(ehAniversario('2000-02-29', '2028-02-29')).toBe(true);
    expect(ehAniversario('2000-02-29', '2028-02-28')).toBe(false);
    expect(ehAniversario('2000-02-29', '2027-02-28')).toBe(true);
    expect(ehAniversario('2000-02-29', '2027-03-01')).toBe(false);
  });

  it('data inválida não comemora nada', () => {
    expect(ehAniversario('', '2026-05-09')).toBe(false);
    expect(ehAniversario('09/05/1990', '2026-05-09')).toBe(false);
  });
});

describe('o texto', () => {
  it('cumprimenta pelo primeiro nome', () => {
    expect(TEXTOS.feliz_aniversario('Joana')).toContain('Feliz aniversário, Joana!');
  });

  it('funciona sem nome', () => {
    expect(TEXTOS.feliz_aniversario(null)).toContain('Feliz aniversário!');
  });

  it('não fala de peso, de meta, de dieta nem libera nada', () => {
    const texto = TEXTOS.feliz_aniversario('Joana').toLowerCase();
    for (const proibido of ['peso', 'quilo', 'meta', 'dieta', 'caloria', 'hoje pode']) {
      expect(texto).not.toContain(proibido);
    }
  });
});

describe('a automação', () => {
  async function cenario(nascimento: string | null): Promise<{
    h: Harness;
    nutriId: number;
    pacienteToken: string;
  }> {
    const h = await criarApp();
    const nutri = await criarNutricionista(h.app, `ana.aniver.${Math.random()}@exemplo.com`);
    const paciente = await criarPaciente(h.app, nutri, {
      email: `p.aniver.${Math.random()}@exemplo.com`,
      name: 'Joana Ribeiro da Silva',
      birthDate: nascimento,
    });
    return { h, nutriId: nutri.id, pacienteToken: paciente.token };
  }

  const mensagens = async (h: Harness, token: string): Promise<string[]> => {
    const resposta = await chamar(h.app, 'GET', '/me/messages', { token });
    return (resposta.body.messages as Array<{ body: string }>).map((m) => m.body);
  };

  it('manda no dia do aniversário', async () => {
    const { h, nutriId, pacienteToken } = await cenario('1992-03-14');
    try {
      const corrida = await rodarAutomacoes(h.db, nutriId, '2027-03-14');
      expect(corrida.porAutomacao.feliz_aniversario).toBe(1);
      expect((await mensagens(h, pacienteToken)).join(' ')).toContain('Feliz aniversário, Joana!');
    } finally {
      await h.close();
    }
  });

  it('não manda em outro dia', async () => {
    const { h, nutriId, pacienteToken } = await cenario('1992-03-14');
    try {
      await rodarAutomacoes(h.db, nutriId, '2027-03-15');
      expect((await mensagens(h, pacienteToken)).join(' ')).not.toContain('Feliz aniversário');
    } finally {
      await h.close();
    }
  });

  /**
   * O agendador roda quantas vezes quiser — cron em duplicata, "rodar
   * agora" clicado duas vezes, instância reiniciada. Receber "feliz
   * aniversário" duas vezes é a diferença entre carinho e robô, e quem
   * segura isso é a chave única de `automation_log`, não a boa vontade de
   * quem chama.
   */
  it('rodar dez vezes no mesmo dia manda UMA mensagem', async () => {
    const { h, nutriId, pacienteToken } = await cenario('1992-03-14');
    try {
      for (let i = 0; i < 10; i += 1) await rodarAutomacoes(h.db, nutriId, '2027-03-14');
      const recebidas = (await mensagens(h, pacienteToken)).filter((m) =>
        m.includes('Feliz aniversário'),
      );
      expect(recebidas).toHaveLength(1);
    } finally {
      await h.close();
    }
  });

  it('mas no ano seguinte manda de novo', async () => {
    const { h, nutriId, pacienteToken } = await cenario('1992-03-14');
    try {
      await rodarAutomacoes(h.db, nutriId, '2027-03-14');
      await rodarAutomacoes(h.db, nutriId, '2028-03-14');
      const recebidas = (await mensagens(h, pacienteToken)).filter((m) =>
        m.includes('Feliz aniversário'),
      );
      expect(recebidas).toHaveLength(2);
    } finally {
      await h.close();
    }
  });

  it('sem data de nascimento na ficha, não acontece nada', async () => {
    const { h, nutriId, pacienteToken } = await cenario(null);
    try {
      const corrida = await rodarAutomacoes(h.db, nutriId, '2027-03-14');
      expect(corrida.porAutomacao.feliz_aniversario).toBeUndefined();
      expect((await mensagens(h, pacienteToken)).join(' ')).not.toContain('Feliz aniversário');
    } finally {
      await h.close();
    }
  });

  it('o consultório pode desligar', async () => {
    const { h, nutriId, pacienteToken } = await cenario('1992-03-14');
    try {
      await definirInterruptor(h.db, nutriId, 'feliz_aniversario', false);
      await rodarAutomacoes(h.db, nutriId, '2027-03-14');
      expect((await mensagens(h, pacienteToken)).join(' ')).not.toContain('Feliz aniversário');
    } finally {
      await h.close();
    }
  });
});
