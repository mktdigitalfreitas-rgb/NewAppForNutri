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
import { PERGUNTAS, triagemAtiva } from '../src/intake/perguntas.js';

/**
 * A REGRA INEGOCIÁVEL da decisão §23, como teste.
 *
 * O dono do projeto escolheu construir a estrutura da triagem com o arquivo
 * de perguntas **vazio**. A condição para isso ser seguro é que, vazio, a
 * função fique desligada de ponta a ponta — e não vire uma tela em branco com
 * um botão "pular", que é pior do que não ter a função.
 *
 * Este arquivo prova as quatro pontas:
 *   1. o primeiro acesso vai da troca de senha direto para Hoje;
 *   2. nenhuma rota do paciente responde;
 *   3. a rota da ficha do nutricionista não responde;
 *   4. nada é gravado.
 *
 * Quando as perguntas forem escritas, o bloco "com perguntas" deixa de ser
 * pulado e passa a cobrar o comportamento oposto, sem ninguém precisar
 * lembrar de voltar aqui.
 */
describe('triagem do primeiro acesso', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let outroNutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    nutri = await criarNutricionista(h.app, 'ana.triagem@exemplo.com');
    outroNutri = await criarNutricionista(h.app, 'bruno.triagem@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'paciente.triagem@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  describe('com o arquivo de perguntas vazio (estado de hoje)', () => {
    it('a lista de perguntas está mesmo vazia — se este teste falhar, leia os outros com atenção', () => {
      expect(PERGUNTAS).toHaveLength(0);
      expect(triagemAtiva()).toBe(false);
    });

    it('o primeiro acesso vai da troca de senha DIRETO para Hoje', async () => {
      // Um paciente só deste teste: trocar a senha revoga as sessões (M4), e
      // reaproveitar o token do `beforeAll` derrubaria os outros casos.
      const novo = await criarPaciente(h.app, nutri, { email: 'primeiro.acesso@exemplo.com' });

      // 1. O paciente entra com a senha que o profissional ditou.
      const entrada = await chamar(h.app, 'POST', '/auth/login', {
        body: { email: novo.email, password: novo.senhaTemporaria },
      });
      expect(entrada.status).toBe(200);
      expect(entrada.body.user.mustChangePassword).toBe(true);

      // 2. Troca a senha, que é a única porta obrigatória do primeiro acesso.
      const troca = await chamar(h.app, 'POST', '/auth/change-password', {
        token: entrada.body.token,
        body: { currentPassword: novo.senhaTemporaria, newPassword: 'senha-nova-do-paciente' },
      });
      expect(troca.status).toBe(200);

      // 3. E o passo seguinte é Hoje. Não existe tela de triagem no caminho.
      // A troca de senha derruba as sessões antigas (achado M4), então o
      // passo seguinte é consultado com o token que ela devolveu.
      const depois = await chamar(h.app, 'GET', '/me', { token: troca.body.token });
      expect(depois.status).toBe(200);
      expect(depois.body.nextStep).toBe('home');
    });

    it('nenhuma rota de triagem do paciente responde', async () => {
      const ler = await chamar(h.app, 'GET', '/me/intake', { token: paciente.token });
      const gravar = await chamar(h.app, 'POST', '/me/intake', {
        token: paciente.token,
        body: { answers: [{ questionCode: 'numeros', answerCode: 'a' }] },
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
      expect(nomes).toEqual([
        'answer_code',
        'created_at',
        'id',
        'patient_id',
        'question_code',
      ]);
      // Critério de aceite 6 da spec 10, escrito como alarme: se alguém
      // acrescentar um escore, este teste cai antes do código ir ao ar.
      for (const proibida of ['risk_score', 'risk_level', 'score', 'nivel', 'faixa']) {
        expect(nomes).not.toContain(proibida);
      }
    });
  });

  describe('autorização cruzada (vale assim que houver perguntas)', () => {
    it('nutricionista de fora não lê a triagem de paciente alheio', async () => {
      const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
        token: outroNutri.token,
      });
      // Hoje 404 porque a função está desligada; com perguntas, 404 porque a
      // ficha não é dele. Nos dois casos ele não descobre nada.
      expect(r.status).toBe(404);
    });

    it('paciente não alcança a rota do profissional', async () => {
      const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/intake`, {
        token: paciente.token,
      });
      expect([403, 404]).toContain(r.status);
    });
  });
});
