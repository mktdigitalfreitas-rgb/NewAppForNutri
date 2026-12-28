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
   * CORRIGIDO na Rodada 2 (achado M4).
   *
   * Até aqui nada invalidava um token já emitido: nem logout, nem troca de
   * senha. Quem perdia o celular destrancado, ou deixava a sessão aberta num
   * navegador compartilhado, NÃO TINHA O QUE FAZER — trocar a senha, que é o
   * gesto que toda pessoa faz nessa hora, não adiantava, e o token valia 30
   * dias.
   *
   * Agora o token carrega `epoch`, o contador de sessão da conta
   * (`users.session_epoch`), e a troca de senha o incrementa
   * (`src/security/sessoes.ts`). Todo token anterior morre no mesmo instante.
   */
  it('trocar a senha derruba as sessões abertas', async () => {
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

    // E quem trocou a senha NÃO é deslogado: a resposta traz o token novo.
    const novo = await chamar(h.app, 'GET', '/me', { token: troca.body.token });
    expect(novo.status, 'quem trocou a senha perdeu a própria sessão').toBe(200);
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
   * CORRIGIDO na Rodada 2: o bcrypt roda SEMPRE, contra um hash de
   * referência quando a conta não existe (`referenciaDeTempo` em
   * `src/routes/auth.ts`). Este teste passou a cobrar o contrário do que
   * cobrava: que os dois caminhos custem aproximadamente o mesmo.
   *
   * A faixa é larga de propósito. Medir tempo numa máquina compartilhada é
   * ruidoso, e um teste de tempo apertado falha sozinho na terça-feira. O
   * que ele precisa pegar é a diferença de ORDEM DE GRANDEZA que existia
   * antes (2,8× no teste, ~100× em produção), não um ruído de 20%.
   */
  it('o tempo de resposta não diz mais quem tem conta', async () => {
    /**
     * As duas medidas são INTERCALADAS, não feitas em blocos.
     *
     * Em bloco, este teste falha sozinho quando a máquina está ocupada: o
     * primeiro bloco pega a carga de outro arquivo de teste subindo e a
     * razão dispara sem que nada no produto tenha mudado (visto aqui,
     * razão 2,36 sob `npm run check`). Intercalando, qualquer lentidão do
     * ambiente cai sobre os dois lados, e o que sobra na razão é a
     * diferença real entre os dois caminhos.
     */
    const umaMedida = async (email: string): Promise<number> => {
      const inicio = performance.now();
      await chamar(h.app, 'POST', '/auth/login', {
        body: { email, password: 'uma-senha-qualquer-errada' },
      });
      return performance.now() - inicio;
    };

    const comConta: number[] = [];
    const semConta: number[] = [];
    // Uma rodada de aquecimento: a primeira chamada ao caminho sem conta
    // calcula o hash de referência, que é feito uma vez por processo.
    await umaMedida('ana@exemplo.com');
    await umaMedida('nao-existe-ninguem-aqui@exemplo.com');
    for (let i = 0; i < 21; i += 1) {
      comConta.push(await umaMedida('ana@exemplo.com'));
      semConta.push(await umaMedida('nao-existe-ninguem-aqui@exemplo.com'));
    }
    const mediana = (xs: number[]): number => {
      const ordenado = [...xs].sort((a, b) => a - b);
      return ordenado[Math.floor(ordenado.length / 2)]!;
    };

    const existente = mediana(comConta);
    const inexistente = mediana(semConta);
    const razao = existente / inexistente;
    const legenda =
      `conta existente ${existente.toFixed(2)} ms x ` +
      `inexistente ${inexistente.toFixed(2)} ms (razão ${razao.toFixed(2)})`;
    // A faixa é larga porque o que este teste precisa pegar é a ORDEM DE
    // GRANDEZA que existia antes — 2,8× aqui, ~100× em produção, onde o
    // custo do bcrypt é 10. Tirar o hash de referência põe a razão em dois
    // dígitos; ruído de ambiente não chega perto disso.
    expect(razao, legenda).toBeGreaterThan(0.4);
    expect(razao, legenda).toBeLessThan(2.5);
  });
});

// ---------------------------------------------------------------------------
// C3 — política de senha

describe('C3: política mínima de senha', () => {
  it('senha de 6 caracteres não é aceita num app de dado de saúde', async () => {
    const resposta = await chamar(h.app, 'POST', '/auth/register', {
      body: { name: 'Fraco de Senha', email: 'fraco@exemplo.com', password: '123456' },
    });
    expect(resposta.status, 'aceitou uma senha de 6 dígitos sequenciais').toBe(400);
  });

  it('senha comprida mas conhecida do mundo inteiro também não passa', async () => {
    for (const senha of ['password123', 'nutricionista', 'aaaaaaaaaaaa']) {
      const resposta = await chamar(h.app, 'POST', '/auth/register', {
        body: { name: 'Fraco', email: `fraco-${senha}@exemplo.com`, password: senha },
      });
      expect(resposta.status, `aceitou "${senha}"`).toBe(400);
    }
  });

  it('uma senha longa e própria passa, sem exigir símbolo nem maiúscula', async () => {
    const resposta = await chamar(h.app, 'POST', '/auth/register', {
      body: {
        name: 'Senha Boa',
        email: 'senha-boa@exemplo.com',
        password: 'cachorro azul na janela',
      },
    });
    expect(resposta.status).toBe(201);
  });

  it('a troca de senha usa a MESMA política do cadastro', async () => {
    const pessoa = await criarPaciente(h.app, ana, {
      email: 'politica@exemplo.com',
      name: 'Política de Senha',
    });
    const fraca = await chamar(h.app, 'POST', '/auth/change-password', {
      token: pessoa.token,
      body: { newPassword: '123456' },
    });
    expect(fraca.status, 'a troca de senha aceitou 6 caracteres').toBe(400);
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

// ---------------------------------------------------------------------------
// C4 — o que a revogação por contador garante, e o que ela não garante

describe('C4: o corte de sessão é por conta, e só por conta', () => {
  it('revogar a sessão de uma pessoa não derruba a de outra', async () => {
    const umaPessoa = await criarPaciente(h.app, ana, {
      email: 'uma-pessoa@exemplo.com',
      name: 'Uma Pessoa',
    });
    const outraPessoa = await criarPaciente(h.app, ana, {
      email: 'outra-pessoa@exemplo.com',
      name: 'Outra Pessoa',
    });

    const troca = await chamar(h.app, 'POST', '/auth/change-password', {
      token: umaPessoa.token,
      body: { newPassword: 'tres palavras minhas aqui' },
    });
    expect(troca.status).toBe(200);

    expect((await chamar(h.app, 'GET', '/me', { token: umaPessoa.token })).status).toBe(401);
    expect(
      (await chamar(h.app, 'GET', '/me', { token: outraPessoa.token })).status,
      'a revogação de uma conta derrubou a sessão de outra',
    ).toBe(200);
  });

  it('o token NÃO carrega dado pessoal — só id, papel e o contador', async () => {
    const [, corpo] = ana.token.split('.');
    const conteudo = JSON.parse(Buffer.from(corpo!, 'base64url').toString('utf8'));
    expect(Object.keys(conteudo).sort()).toEqual(['epoch', 'exp', 'iat', 'role', 'sub']);
  });
});
