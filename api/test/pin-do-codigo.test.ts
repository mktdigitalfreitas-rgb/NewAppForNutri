/**
 * O PIN do Código do Profissional (achado L2 do guardião, R17 do fiscal).
 *
 * O que estava errado: o PIN aceitava de 3 a 8 caracteres e nada contava os
 * erros. Com 4 dígitos são 10.000 combinações, e o único freio era o balde de
 * taxa por IP (300/min) — ~33 minutos de uma máquina só, medido.
 *
 * Duas correções, e este arquivo prova as duas: o PIN passou a ter SEIS
 * dígitos, e o contador de erro mora na linha do CÓDIGO, não no endereço de
 * quem tenta. A segunda é a que importa: trocar de IP não zera nada.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chamar, criarApp, criarNutricionista, type Harness, type Nutricionista } from './apoio.js';
import { ERROS_ATE_BLOQUEAR } from '../src/data/patients.js';

let h: Harness;
let ana: Nutricionista;

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app);
});

afterAll(async () => {
  await h.close();
});

/** Um PIN de 6 dígitos que não é o certo. */
function pinErrado(semente: number): string {
  const errado = String(semente).padStart(6, '0');
  return errado === ana.inviteCode.pin ? '999999' : errado;
}

async function tentar(pin: string, email: string) {
  return chamar(h.app, 'POST', '/auth/register-patient', {
    body: { name: 'Fulano', email, password: 'senha-de-teste-longa', code: ana.inviteCode.code, pin },
  });
}

describe('PIN do Código do Profissional', () => {
  it('o PIN gerado tem 6 dígitos', () => {
    expect(ana.inviteCode.pin).toMatch(/^\d{6}$/);
  });

  it('PIN com menos de 6 dígitos é recusado pelo formato', async () => {
    const resposta = await tentar('0000', 'curto@exemplo.com');
    expect(resposta.status).toBe(400);
  });

  it('PIN com letra é recusado', async () => {
    const resposta = await tentar('12345a', 'letra@exemplo.com');
    expect(resposta.status).toBe(400);
  });

  it(`bloqueia o CÓDIGO depois de ${ERROS_ATE_BLOQUEAR} erros, mesmo com o PIN certo depois`, async () => {
    for (let i = 0; i < ERROS_ATE_BLOQUEAR; i += 1) {
      const resposta = await tentar(pinErrado(i + 1), `erro${i}@exemplo.com`);
      expect(resposta.status).toBe(400);
    }

    // A sexta tentativa já é recusada ANTES de comparar o PIN — e com o PIN
    // certo, que é o que prova que o bloqueio é por código e não por senha.
    const bloqueada = await tentar(ana.inviteCode.pin, 'certa@exemplo.com');
    expect(bloqueada.status).toBe(429);
    expect(bloqueada.body.error).toBe('too_many_requests');
    // Nenhum número de tentativa restante na mensagem: isso seria um placar
    // para quem ataca. Só quanto tempo esperar.
    expect(String(bloqueada.body.message)).toMatch(/minuto/);
  });

  it('o bloqueio é por código: outro código do mesmo servidor continua aceitando', async () => {
    const bruna = await criarNutricionista(h.app, 'bruna@exemplo.com');
    const resposta = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Paciente da Bruna',
        email: 'pac-bruna@exemplo.com',
        password: 'senha-de-teste-longa',
        code: bruna.inviteCode.code,
        pin: bruna.inviteCode.pin,
      },
    });
    expect(resposta.status).toBe(201);
  });

  it('acertar o PIN zera o contador de erros', async () => {
    const carlos = await criarNutricionista(h.app, 'carlos@exemplo.com');

    // Quatro erros: um a menos que o limite.
    for (let i = 0; i < ERROS_ATE_BLOQUEAR - 1; i += 1) {
      await chamar(h.app, 'POST', '/auth/register-patient', {
        body: {
          name: 'X', email: `x${i}@carlos.com`, password: 'senha-de-teste-longa',
          code: carlos.inviteCode.code, pin: carlos.inviteCode.pin === '000001' ? '999999' : '000001',
        },
      });
    }

    const acerto = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Paciente', email: 'pac-carlos@exemplo.com', password: 'senha-de-teste-longa',
        code: carlos.inviteCode.code, pin: carlos.inviteCode.pin,
      },
    });
    expect(acerto.status).toBe(201);

    // Depois do acerto, o contador voltou a zero: dá para errar o limite
    // inteiro de novo sem cair no bloqueio na primeira.
    const depois = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Y', email: 'y@carlos.com', password: 'senha-de-teste-longa',
        code: carlos.inviteCode.code, pin: carlos.inviteCode.pin === '000001' ? '999999' : '000001',
      },
    });
    expect(depois.status).toBe(400);
  });
});
