/**
 * O motor de automações: interruptor, registro e — o que mais importa —
 * idempotência.
 *
 * Um agendador é chamado duas vezes mais cedo ou mais tarde: a máquina
 * reinicia, o cron dispara em duplicata, alguém aperta "rodar agora" duas
 * vezes. Se isso mandar o resumo da semana duas vezes, a paciente conclui que
 * o app está quebrado. Metade destes testes existe só para provar que a
 * segunda corrida não manda nada.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  diasAtras,
  hojeISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';
import { semanaIso } from '../src/automations/index.js';
import { TEXTOS } from '../src/automations/textos.js';

let h: Harness;
let ana: Nutricionista;
let joao: Paciente;

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app);
  joao = await criarPaciente(h.app, ana, { email: 'joao@exemplo.com' });
  await chamar(h.app, 'PATCH', `/patients/${joao.id}`, {
    token: ana.token,
    body: { status: 'active' },
  });
});

afterAll(async () => {
  await h.close();
});

async function mensagensDoJoao(): Promise<string[]> {
  const resposta = await chamar(h.app, 'GET', '/me/messages', { token: joao.token });
  return resposta.body.messages.map((m: { body: string }) => m.body);
}

describe('semana ISO', () => {
  it('não vira o ano errado na virada de dezembro', () => {
    // 2026-12-29 é terça da semana 53 de 2026; 2027-01-01 é sexta da MESMA
    // semana. É o erro clássico de quem usa só o ano da data.
    expect(semanaIso('2026-12-29')).toBe(semanaIso('2027-01-01'));
    expect(semanaIso('2026-01-04')).toBe('2026-W01');
  });
});

describe('catálogo e interruptores', () => {
  it('lista as automações, todas ligadas por padrão', async () => {
    const resposta = await chamar(h.app, 'GET', '/automations', { token: ana.token });
    expect(resposta.status).toBe(200);
    expect(resposta.body.automations.length).toBeGreaterThanOrEqual(3);
    for (const automacao of resposta.body.automations) {
      expect(automacao.ligada).toBe(true);
      // Nome e explicação não são enfeite: é o que a tela desenha.
      expect(String(automacao.nome).length).toBeGreaterThan(5);
      expect(String(automacao.explicacao).length).toBeGreaterThan(20);
    }
  });

  it('o paciente não enxerga as automações do consultório', async () => {
    const resposta = await chamar(h.app, 'GET', '/automations', { token: joao.token });
    expect(resposta.status).toBe(403);
  });

  it('desligar vale, e é o estado que volta na leitura', async () => {
    const desligou = await chamar(h.app, 'PATCH', '/automations/resumo_semanal', {
      token: ana.token,
      body: { enabled: false },
    });
    expect(desligou.status).toBe(200);
    const estado = desligou.body.automations.find((a: { chave: string }) => a.chave === 'resumo_semanal');
    expect(estado.ligada).toBe(false);

    await chamar(h.app, 'PATCH', '/automations/resumo_semanal', {
      token: ana.token,
      body: { enabled: true },
    });
  });

  it('chave inventada é recusada', async () => {
    const resposta = await chamar(h.app, 'PATCH', '/automations/mandar-dinheiro', {
      token: ana.token,
      body: { enabled: true },
    });
    expect(resposta.status).toBe(400);
  });
});

describe('plano atualizado', () => {
  it('salvar o plano avisa o paciente, UMA vez por dia', async () => {
    const primeira = await chamar(h.app, 'PUT', `/patients/${joao.id}/plan`, {
      token: ana.token,
      body: { meals: [{ name: 'Café da manhã', time: '07:30', kcal: 450 }] },
    });
    expect(primeira.body.pacienteAvisado).toBe(true);

    // Ajustar o plano de novo na mesma tarde NÃO manda outra mensagem.
    const segunda = await chamar(h.app, 'PUT', `/patients/${joao.id}/plan`, {
      token: ana.token,
      body: { meals: [{ name: 'Café da manhã', time: '08:00', kcal: 450 }] },
    });
    expect(segunda.body.pacienteAvisado).toBe(false);

    const mensagens = await mensagensDoJoao();
    expect(mensagens.filter((m) => m === TEXTOS.planoAtualizado())).toHaveLength(1);
  });

  it('com o interruptor desligado, salvar o plano não manda nada', async () => {
    const bruna = await criarNutricionista(h.app, 'bruna@exemplo.com');
    const maria = await criarPaciente(h.app, bruna, { email: 'maria@exemplo.com' });
    await chamar(h.app, 'PATCH', '/automations/plano_atualizado', {
      token: bruna.token,
      body: { enabled: false },
    });

    const resposta = await chamar(h.app, 'PUT', `/patients/${maria.id}/plan`, {
      token: bruna.token,
      body: { meals: [{ name: 'Almoço', time: '12:00', kcal: 700 }] },
    });
    expect(resposta.body.pacienteAvisado).toBe(false);

    const mensagens = await chamar(h.app, 'GET', '/me/messages', { token: maria.token });
    expect(mensagens.body.messages).toHaveLength(0);
  });
});

describe('o agendador', () => {
  it('a segunda corrida do mesmo dia não manda nada', async () => {
    const primeira = await chamar(h.app, 'POST', '/automations/run', {
      token: ana.token,
      body: { date: hojeISO() },
    });
    expect(primeira.status).toBe(200);
    expect(primeira.body.executadas).toBeGreaterThan(0);

    const segunda = await chamar(h.app, 'POST', '/automations/run', {
      token: ana.token,
      body: { date: hojeISO() },
    });
    expect(segunda.body.executadas).toBe(0);
  });

  it('o resumo da semana chegou, e fala em palavras — sem caloria e sem peso', async () => {
    const mensagens = await mensagensDoJoao();
    const resumo = mensagens.find((m) => m.startsWith('Resumo da sua semana'));
    expect(resumo).toBeDefined();
    expect(resumo).not.toMatch(/\d\s*(kcal|kg|g\b)/i);
    expect(resumo).not.toMatch(/caloria|peso/i);
  });

  it('o registro guarda o que foi feito, com período e detalhe', async () => {
    const resposta = await chamar(h.app, 'GET', '/automations', { token: ana.token });
    const linhas = resposta.body.log;
    expect(linhas.length).toBeGreaterThan(0);
    const resumo = linhas.find((l: { key: string }) => l.key === 'resumo_semanal');
    expect(resumo.period).toMatch(/^\d{4}-W\d{2}$/);
    expect(resumo.detail).toMatch(/dia\(s\) com registro/);
    expect(resumo.patient_id).toBe(joao.id);
  });

  it('o registro de um consultório não vaza para o outro', async () => {
    const bruna = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'bruna@exemplo.com', password: 'senha-de-teste' },
    });
    const resposta = await chamar(h.app, 'GET', '/automations', { token: bruna.body.token });
    for (const linha of resposta.body.log) {
      expect(linha.patient_id).not.toBe(joao.id);
    }
  });

  it('paciente sem registro nenhum NÃO recebe "que bom te ver de volta"', async () => {
    // Quem acabou de entrar não sumiu: mandar "que bom te ver de novo" para
    // quem nunca registrou nada é o tipo de mensagem automática que revela
    // que ninguém pensou no caso.
    const mensagens = await mensagensDoJoao();
    expect(mensagens).not.toContain(TEXTOS.voltandoAoApp());
  });

  it('quem registrou e sumiu recebe, e só uma vez na semana', async () => {
    const pedro = await criarPaciente(h.app, ana, { email: 'pedro@exemplo.com' });
    await chamar(h.app, 'PATCH', `/patients/${pedro.id}`, {
      token: ana.token,
      body: { status: 'active' },
    });
    await chamar(h.app, 'POST', '/me/weight', {
      token: pedro.token,
      body: { date: diasAtras(20), weightKg: 80 },
    });

    await chamar(h.app, 'POST', '/automations/run', { token: ana.token, body: { date: hojeISO() } });
    const dele = await chamar(h.app, 'GET', '/me/messages', { token: pedro.token });
    const corpos = dele.body.messages.map((m: { body: string }) => m.body);
    expect(corpos.filter((c: string) => c === TEXTOS.voltandoAoApp())).toHaveLength(1);

    // Outra corrida no dia seguinte, mesma semana: nada de novo.
    await chamar(h.app, 'POST', '/automations/run', { token: ana.token, body: { date: hojeISO() } });
    const depois = await chamar(h.app, 'GET', '/me/messages', { token: pedro.token });
    const corposDepois = depois.body.messages.map((m: { body: string }) => m.body);
    expect(corposDepois.filter((c: string) => c === TEXTOS.voltandoAoApp())).toHaveLength(1);
  });
});
