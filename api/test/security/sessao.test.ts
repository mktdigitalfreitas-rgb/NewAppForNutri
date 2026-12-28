/**
 * Sessão, senha e enumeração de contas.
 *
 * Três coisas que o código JÁ FAZ certo e que precisam de teste para não
 * regredirem, e três que ainda não faz.
 *
 * A regra de ouro deste app, escrita em `src/routes/auth.ts:198-205`: saber
 * que alguém é paciente de um nutricionista já é informação que não nos cabe
 * entregar. Os testes de enumeração abaixo cobram exatamente isso.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  type Harness,
  type Nutricionista,
  type Paciente,
} from '../apoio.js';

let h: Harness;
let ana: Nutricionista;
let paciente: Paciente;

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  paciente = await criarPaciente(h.app, ana, {
    email: 'paciente@exemplo.com',
    name: 'Paciente A',
  });
});

afterAll(async () => {
  await h.close();
});

// ---------------------------------------------------------------------------
// O que já está certo

describe('o que a autenticação já protege', () => {
  it('conta inexistente e senha errada devolvem a MESMA resposta', async () => {
    const naoExiste = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'ninguem@exemplo.com', password: 'qualquer-coisa' },
    });
    const senhaErrada = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'ana@exemplo.com', password: 'senha-errada' },
    });
    expect(naoExiste.status).toBe(senhaErrada.status);
    expect(naoExiste.body).toEqual(senhaErrada.body);
  });

  it('código do profissional inexistente e PIN errado devolvem a MESMA resposta', async () => {
    const semCodigo = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Fulano de Tal',
        email: 'f1@exemplo.com',
        password: 'senha-de-teste',
        code: 'ZZZZZZ',
        pin: '0000',
      },
    });
    const pinErrado = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Fulano de Tal',
        email: 'f2@exemplo.com',
        password: 'senha-de-teste',
        code: ana.inviteCode.code,
        pin: ana.inviteCode.pin === '9999' ? '1111' : '9999',
      },
    });
    expect(semCodigo.status).toBe(pinErrado.status);
    expect(semCodigo.body).toEqual(pinErrado.body);
  });

  it('o hash da senha nunca sai numa resposta de erro', async () => {
    const resposta = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'ana@exemplo.com', password: 'senha-errada' },
    });
    const texto = JSON.stringify(resposta.body);
    expect(texto).not.toContain('$2');
    expect(texto).not.toContain('password');
  });

  it('o erro de token nunca conta QUAL foi o problema', async () => {
    const semToken = await chamar(h.app, 'GET', '/me');
    const inventado = await chamar(h.app, 'GET', '/me', { token: 'isto.nao.e-um-token' });
    const outroSegredo = await chamar(h.app, 'GET', '/me', {
      token:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsInJvbGUiOiJwYXRpZW50In0.' +
        'assinatura-de-outro-servidor',
    });
    // Mesma mensagem para os três: ausente, malformado e mal assinado.
    expect(inventado.body).toEqual(semToken.body);
    expect(outroSegredo.body).toEqual(semToken.body);
  });

  it('nenhuma resposta de erro carrega pilha de execução nem SQL', async () => {
    const respostas = await Promise.all([
      chamar(h.app, 'GET', '/patients/999999', { token: ana.token }),
      chamar(h.app, 'POST', '/me/meals', { token: paciente.token, body: { title: '' } }),
      chamar(h.app, 'GET', '/foods/abc', { token: paciente.token }),
      chamar(h.app, 'POST', '/auth/login', { body: { email: 'x', password: 'y' } }),
    ]);
    for (const resposta of respostas) {
      const texto = JSON.stringify(resposta.body);
      for (const vazamento of ['SELECT', 'INSERT', 'at Object.', 'node_modules', '.ts:', 'Error:']) {
        expect(texto, vazamento).not.toContain(vazamento);
      }
    }
  });

  it('a senha provisória só aparece na resposta que a criou, nunca depois', async () => {
    const novo = await chamar(h.app, 'POST', '/patients', {
      token: ana.token,
      body: { name: 'Beltrano de Tal', email: 'beltrano@exemplo.com' },
    });
    const provisoria = novo.body.temporaryPassword;
    expect(provisoria, 'a senha provisória não veio na criação').toBeTruthy();

    // Em nenhuma leitura posterior ela reaparece.
    for (const url of ['/patients', `/patients/${novo.body.patient.id}`, '/feed']) {
      const resposta = await chamar(h.app, 'GET', url, { token: ana.token });
      expect(JSON.stringify(resposta.body), url).not.toContain(provisoria);
    }
  });
});

// ---------------------------------------------------------------------------
// C1 — a troca de senha não derruba as sessões antigas

describe('C1: revogação de sessão', () => {
  /**
   * Não existe nada que invalide um token já emitido: nem logout, nem troca
   * de senha, nem rotação. O token é um JWT assinado com validade padrão de
   * **30 dias** (`src/config.ts:84`), e `requireAuth` só confere a
   * assinatura (`src/routes/guards.ts:15`).
   *
   * Consequência prática: quem perde o celular destrancado, ou deixa a
   * sessão aberta num navegador compartilhado, NÃO TEM O QUE FAZER. Trocar a
   * senha é o gesto que toda pessoa faz nessa hora, e aqui ele não adianta
   * nada — a sessão antiga continua lendo o diário, as fotos e as mensagens
   * por até 30 dias.
   */
  it.fails('trocar a senha DEVERIA derrubar as sessões abertas', async () => {
    const vitima = await criarPaciente(h.app, ana, {
      email: 'vitima@exemplo.com',
      name: 'Paciente Vítima',
    });
    const tokenRoubado = vitima.token;

    const troca = await chamar(h.app, 'POST', '/auth/change-password', {
      token: tokenRoubado,
      body: { newPassword: 'senha-nova-bem-comprida' },
    });
    expect(troca.status).toBe(200);

    const depois = await chamar(h.app, 'GET', '/me', { token: tokenRoubado });
    expect(depois.status, 'o token anterior à troca de senha continua valendo').toBe(401);
  });

  it('o token de uma conta EXCLUÍDA deixa de dar acesso a dado', async () => {
    const efemero = await criarPaciente(h.app, ana, {
      email: 'efemero@exemplo.com',
      name: 'Paciente Efêmero',
    });
    const exclusao = await chamar(h.app, 'DELETE', '/auth/me', {
      token: efemero.token,
      body: { password: efemero.senhaTemporaria },
    });
    expect(exclusao.status).toBe(200);

    const depois = await chamar(h.app, 'GET', '/me', { token: efemero.token });
    expect(depois.status).toBeGreaterThanOrEqual(400);
  });
});

// ---------------------------------------------------------------------------
// C2 — o relógio conta o que a mensagem esconde

describe('C2: oráculo de enumeração pelo TEMPO de resposta', () => {
  /**
   * A mensagem é a mesma, o código é o mesmo — mas o tempo não.
   *
   * `src/routes/auth.ts:212`:
   *
   *     const ok = user ? await verifyPassword(body.password, user.password_hash) : false;
   *
   * Quando o e-mail NÃO existe, `verifyPassword` nem é chamado: a resposta
   * sai na hora. Quando existe, o bcrypt roda inteiro antes da recusa. Em
   * produção o custo é 10 (`src/lib/password.ts:23`), o que significa ~100 ms
   * contra ~1 ms — diferença que se mede por cima da internet, sem
   * ambiguidade. Aqui, em teste, o custo é 4, e a diferença já aparece.
   *
   * Isso devolve exatamente a informação que o comentário do arquivo diz não
   * entregar: quem tem conta neste sistema. Num app de saúde, confirmar que
   * um e-mail é de paciente de nutricionista já é vazamento.
   *
   * O teste NÃO afirma um limiar apertado (seria instável). Afirma só que a
   * diferença é grande e consistente o bastante para ser um sinal.
   */
  it('hoje o tempo de resposta diferencia conta existente de inexistente', async () => {
    const medianaDe = async (email: string): Promise<number> => {
      const amostras: number[] = [];
      for (let i = 0; i < 15; i += 1) {
        const inicio = performance.now();
        await chamar(h.app, 'POST', '/auth/login', {
          body: { email, password: 'uma-senha-qualquer-errada' },
        });
        amostras.push(performance.now() - inicio);
      }
      amostras.sort((a, b) => a - b);
      return amostras[Math.floor(amostras.length / 2)]!;
    };

    const existente = await medianaDe('ana@exemplo.com');
    const inexistente = await medianaDe('nao-existe-ninguem-aqui@exemplo.com');

    // Documenta o estado ATUAL. Quando a correção entrar (rodar sempre um
    // bcrypt contra um hash de referência quando o e-mail não existe), esta
    // asserção passa a falhar — e aí ela vira `toBeLessThan(1.5)`.
    expect(
      existente / inexistente,
      `conta existente ${existente.toFixed(2)} ms x inexistente ${inexistente.toFixed(2)} ms`,
    ).toBeGreaterThan(1.4);
  });
});

// ---------------------------------------------------------------------------
// C3 — política de senha

describe('C3: política mínima de senha', () => {
  it.fails('senha de 6 caracteres NÃO deveria ser aceita num app de dado de saúde', async () => {
    const resposta = await chamar(h.app, 'POST', '/auth/register', {
      body: { name: 'Fraco de Senha', email: 'fraco@exemplo.com', password: '123456' },
    });
    expect(resposta.status, 'aceitou uma senha de 6 dígitos sequenciais').toBe(400);
  });

  it('a senha provisória obriga a troca no primeiro acesso', async () => {
    const novo = await criarPaciente(h.app, ana, {
      email: 'primeiro-acesso@exemplo.com',
      name: 'Primeiro Acesso',
    });
    const quem = await chamar(h.app, 'GET', '/auth/me', { token: novo.token });
    expect(quem.body.user.mustChangePassword).toBe(true);
  });
});
