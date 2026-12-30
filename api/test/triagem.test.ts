import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';
import { conjuntoDeTriagem } from '../src/intake/conjunto.js';
import { PERGUNTAS, PREFIRO_NAO_RESPONDER, TEXTO_DE_ABERTURA } from '../src/intake/perguntas.js';

/**
 * A triagem do primeiro acesso nos SEUS DOIS ESTADOS.
 *
 * A estrutura foi construída com o arquivo de perguntas vazio (decisão §23), e
 * a condição para isso ser seguro é que, vazio, tudo fique desligado de ponta
 * a ponta — e não vire uma tela em branco com um botão "pular", que é pior do
 * que não ter a função.
 *
 * Enquanto as perguntas eram lidas direto do módulo, esta suíte só conseguia
 * provar o estado em que o módulo estivesse: preencher o arquivo derrubava
 * quatro testes que eram justamente o guarda-corpo do estado desligado. Agora
 * o conjunto entra pelo `buildApp` (`src/intake/conjunto.ts`), e cada bloco
 * abaixo monta a sua própria API:
 *
 *   - **lista vazia** — 404 em tudo, `nextStep: 'home'`, `intakeEnabled` falso
 *     e nada gravado. Vale para sempre: o dono pode esvaziar a lista a
 *     qualquer momento;
 *   - **lista escrita** — as rotas respondem, o primeiro acesso passa pela
 *     triagem, a ficha mostra as respostas literais e a sugestão aparece **sem
 *     mudar chave nenhuma**.
 *
 * O que nenhum dos dois estados admite: pontuação, faixa, nível ou rótulo.
 */

// ---------------------------------------------------------------------------
// Estado 1: lista VAZIA — a função desligada de ponta a ponta

describe('triagem com o arquivo de perguntas VAZIO', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let outroNutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    h = await criarApp({ triagem: conjuntoDeTriagem([]) });
    nutri = await criarNutricionista(h.app, 'ana.triagem@exemplo.com');
    outroNutri = await criarNutricionista(h.app, 'bruno.triagem@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'paciente.triagem@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  it('o primeiro acesso vai da troca de senha DIRETO para Hoje', async () => {
    // Um paciente só deste teste: trocar a senha revoga as sessões (M4), e
    // reaproveitar o token do `beforeAll` derrubaria os outros casos.
    const novo = await criarPaciente(h.app, nutri, { email: 'primeiro.acesso@exemplo.com' });

    const entrada = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: novo.email, password: novo.senhaTemporaria },
    });
    expect(entrada.status).toBe(200);
    expect(entrada.body.user.mustChangePassword).toBe(true);

    const troca = await chamar(h.app, 'POST', '/auth/change-password', {
      token: entrada.body.token,
      body: { currentPassword: novo.senhaTemporaria, newPassword: 'senha-nova-do-paciente' },
    });
    expect(troca.status).toBe(200);

    // E o passo seguinte é Hoje. Não existe tela de triagem no caminho.
    const depois = await chamar(h.app, 'GET', '/me', { token: troca.body.token });
    expect(depois.status).toBe(200);
    expect(depois.body.nextStep).toBe('home');
  });

  it('a entrada também responde `home` (é dela que o app tira o passo)', async () => {
    const entrada = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: paciente.email, password: paciente.senhaTemporaria },
    });
    expect(entrada.status).toBe(200);
    expect(entrada.body.nextStep).toBe('home');
  });

  it('nenhuma rota de triagem do paciente responde', async () => {
    const ler = await chamar(h.app, 'GET', '/me/intake', { token: paciente.token });
    const gravar = await chamar(h.app, 'POST', '/me/intake', {
      token: paciente.token,
      body: { answers: [{ questionCode: 'calorias_na_tela', answerCode: 'ajuda' }] },
    });
    const apagar = await chamar(h.app, 'DELETE', '/me/intake', { token: paciente.token });

    expect(ler.status).toBe(404);
    expect(gravar.status).toBe(404);
    expect(apagar.status).toBe(404);
  });

  it('o bloco da ficha do nutricionista também não responde', async () => {
    const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: nutri.token,
    });
    expect(r.status).toBe(404);
  });

  it('a ficha diz que a função está desligada, para o app nem pedir', async () => {
    const r = await chamar(h.app, 'GET', `/patients/${paciente.id}`, { token: nutri.token });
    expect(r.status).toBe(200);
    expect(r.body.intakeEnabled).toBe(false);
  });

  it('nada foi gravado em intake_answers', async () => {
    const linhas = await h.db.all('SELECT * FROM intake_answers');
    expect(linhas).toHaveLength(0);
  });

  it('a tabela existe, e sem nenhuma coluna de escore ou nível de risco', async () => {
    const colunas = await h.db.all<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_name = 'intake_answers'`,
    );
    const nomes = colunas.map((c) => c.column_name).sort();
    expect(nomes).toEqual(['answer_code', 'created_at', 'id', 'patient_id', 'question_code']);
    // Critério de aceite 6 da spec 10, escrito como alarme: se alguém
    // acrescentar um escore, este teste cai antes do código ir ao ar.
    for (const proibida of ['risk_score', 'risk_level', 'score', 'nivel', 'faixa']) {
      expect(nomes).not.toContain(proibida);
    }
  });

  it('nutricionista de fora não lê a triagem de paciente alheio', async () => {
    const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: outroNutri.token,
    });
    expect(r.status).toBe(404);
  });

  it('paciente não alcança a rota do profissional', async () => {
    const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: paciente.token,
    });
    expect([403, 404]).toContain(r.status);
  });
});

// ---------------------------------------------------------------------------
// Estado 2: lista ESCRITA — a função ligada, com as perguntas aprovadas

describe('triagem com as perguntas escritas', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let outroNutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    // O padrão do `buildApp` é a lista aprovada; aqui ela entra explícita para
    // o teste não depender do padrão nem da ordem de importação.
    h = await criarApp({ triagem: conjuntoDeTriagem(PERGUNTAS, TEXTO_DE_ABERTURA) });
    nutri = await criarNutricionista(h.app, 'ana.ligada@exemplo.com');
    outroNutri = await criarNutricionista(h.app, 'bruno.ligada@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'paciente.ligada@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  it('o primeiro acesso passa pela triagem; depois de responder, vai para Hoje', async () => {
    const novo = await criarPaciente(h.app, nutri, { email: 'primeiro.ligado@exemplo.com' });
    const entrada = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: novo.email, password: novo.senhaTemporaria },
    });
    expect(entrada.body.nextStep).toBe('intake');

    const troca = await chamar(h.app, 'POST', '/auth/change-password', {
      token: entrada.body.token,
      body: { currentPassword: novo.senhaTemporaria, newPassword: 'senha-nova-do-paciente' },
    });
    const antes = await chamar(h.app, 'GET', '/me', { token: troca.body.token });
    expect(antes.body.nextStep).toBe('intake');

    const resposta = await chamar(h.app, 'POST', '/me/intake', {
      token: troca.body.token,
      body: { answers: [{ questionCode: 'calorias_na_tela', answerCode: 'tanto_faz' }] },
    });
    expect(resposta.status).toBe(200);

    // A triagem é feita UMA vez: quem já respondeu não é perguntado de novo.
    const depois = await chamar(h.app, 'GET', '/me', { token: troca.body.token });
    expect(depois.body.nextStep).toBe('home');
  });

  it('o paciente recebe a abertura e as perguntas, e NADA sobre si mesmo', async () => {
    const r = await chamar(h.app, 'GET', '/me/intake', { token: paciente.token });
    expect(r.status).toBe(200);
    expect(r.body.intro).toBe(TEXTO_DE_ABERTURA);
    expect(r.body.questions).toHaveLength(PERGUNTAS.length);
    expect(r.body.questions[0].code).toBe('calorias_na_tela');
    expect(r.body.questions[0].opcoes.length).toBeGreaterThanOrEqual(2);

    // Nem escore, nem faixa, nem rótulo, nem a sugestão: o paciente não lê
    // nada sobre si (critério de aceite 2 da spec 10).
    const texto = JSON.stringify(r.body);
    for (const proibido of ['score', 'risk', 'nivel', 'faixa', 'suggestHideNumbers']) {
      expect(texto).not.toContain(proibido);
    }
  });

  it('as perguntas falam dos números do app, não de sintoma', () => {
    // O enquadramento é a decisão clínica do dono (ver o cabeçalho de
    // `perguntas.ts`). Este teste é o alarme de quem for "melhorar" o texto.
    const texto = PERGUNTAS.map((p) => `${p.texto} ${p.opcoes.map((o) => o.texto).join(' ')}`)
      .join(' ')
      .toLowerCase();
    for (const palavra of [
      'vomit',
      'purga',
      'compuls',
      'jejum',
      'transtorno',
      'anorex',
      'bulim',
      'culpa',
      'vergonha',
      'corpo',
    ]) {
      expect(texto).not.toContain(palavra);
    }
  });

  it('resposta inventada não entra', async () => {
    const r = await chamar(h.app, 'POST', '/me/intake', {
      token: paciente.token,
      body: { answers: [{ questionCode: 'calorias_na_tela', answerCode: 'inventada' }] },
    });
    expect(r.status).toBe(400);

    const outra = await chamar(h.app, 'POST', '/me/intake', {
      token: paciente.token,
      body: { answers: [{ questionCode: 'pergunta_que_nao_existe', answerCode: 'ajuda' }] },
    });
    expect(outra.status).toBe(400);
  });

  it('"Prefiro não responder" vale para qualquer pergunta, e vira respostas em branco na ficha', async () => {
    const r = await chamar(h.app, 'POST', '/me/intake', {
      token: paciente.token,
      body: { answers: [{ questionCode: 'como_falar', answerCode: PREFIRO_NAO_RESPONDER }] },
    });
    expect(r.status).toBe(200);

    const ficha = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: nutri.token,
    });
    const resposta = (ficha.body.answers as { questionCode: string; answer: string | null }[]).find(
      (a) => a.questionCode === 'como_falar',
    );
    expect(resposta?.answer).toBeNull();
  });

  it('a ficha mostra as respostas LITERAIS e a sugestão, sem mudar chave nenhuma', async () => {
    const antes = await chamar(h.app, 'GET', `/patients/${paciente.id}`, { token: nutri.token });
    expect(antes.body.intakeEnabled).toBe(true);
    expect(antes.body.settings.showCalories).toBe(true);

    await chamar(h.app, 'POST', '/me/intake', {
      token: paciente.token,
      body: {
        answers: [
          { questionCode: 'calorias_na_tela', answerCode: 'atrapalha' },
          { questionCode: 'peso_na_tela', answerCode: 'ver_numero' },
        ],
      },
    });

    const ficha = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: nutri.token,
    });
    expect(ficha.status).toBe(200);
    expect(ficha.body.answered).toBe(true);
    const calorias = (
      ficha.body.answers as { questionCode: string; question: string; answer: string | null }[]
    ).find((a) => a.questionCode === 'calorias_na_tela');
    expect(calorias?.question).toBe(PERGUNTAS[0]!.texto);
    expect(calorias?.answer).toBe('Atrapalha, prefiro não ver');
    expect(ficha.body.suggestHideNumbers).toBe(true);

    // Sugestão, nunca ação: as chaves continuam exatamente como estavam.
    const depois = await chamar(h.app, 'GET', `/patients/${paciente.id}`, { token: nutri.token });
    expect(depois.body.settings.showCalories).toBe(true);
    expect(depois.body.settings.showWeight).toBe(true);

    // E nada de escore ou nível na resposta do profissional.
    const texto = JSON.stringify(ficha.body);
    for (const proibido of ['score', 'risk', 'nivel', 'faixa']) {
      expect(texto).not.toContain(proibido);
    }
  });

  it('responder de novo corrige, não duplica', async () => {
    await chamar(h.app, 'POST', '/me/intake', {
      token: paciente.token,
      body: { answers: [{ questionCode: 'peso_na_tela', answerCode: 'nao_ver' }] },
    });
    const ficha = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: nutri.token,
    });
    const doPeso = (ficha.body.answers as { questionCode: string; answerCode: string }[]).filter(
      (a) => a.questionCode === 'peso_na_tela',
    );
    expect(doPeso).toHaveLength(1);
    expect(doPeso[0]!.answerCode).toBe('nao_ver');
  });

  it('o paciente apaga as próprias respostas, e as chaves não voltam atrás', async () => {
    const apagar = await chamar(h.app, 'DELETE', '/me/intake', { token: paciente.token });
    expect(apagar.status).toBe(204);

    const ficha = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: nutri.token,
    });
    expect(ficha.body.answered).toBe(false);
    expect(ficha.body.suggestHideNumbers).toBe(false);
  });

  it('nutricionista de fora continua sem ler a triagem de paciente alheio', async () => {
    const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
      token: outroNutri.token,
    });
    expect(r.status).toBe(404);
  });

  it('a resposta que não sugere nada não faz sugestão nenhuma', async () => {
    const conjunto = conjuntoDeTriagem(PERGUNTAS, TEXTO_DE_ABERTURA);
    expect(
      conjunto.sugereOcultarNumeros([
        { question_code: 'como_falar', answer_code: 'sem_numeros' },
        { question_code: 'calorias_na_tela', answer_code: 'ajuda' },
        { question_code: 'peso_na_tela', answer_code: 'so_tendencia' },
      ]),
    ).toBe(false);
    expect(
      conjunto.sugereOcultarNumeros([
        { question_code: 'comeco_com_menos_numeros', answer_code: 'sim' },
      ]),
    ).toBe(true);
  });
});
