/**
 * Auditoria de acesso ao dado do paciente (achado M6, LGPD art. 37 e 46).
 *
 * A pergunta que estes testes cobram: **quem leu a ficha de quem, e quando?**
 * Até a Rodada 3 nenhuma linha do sistema respondia isso — `GET
 * /patients/:id/report` devolvia o histórico clínico inteiro de uma pessoa e
 * não deixava rastro nenhum.
 *
 * Os quatro primeiros testes falhavam antes da correção (a tabela
 * `access_audit` não existia; a consulta erra com "relation does not exist").
 *
 * O quinto é o que me importa mais e é o que torna a auditoria defensável:
 * **o registro não pode virar um segundo vazamento.** Ele procura, em todas as
 * colunas de texto da tabela, o nome e o e-mail do paciente — e exige zero
 * ocorrências. Auditoria que copia dado sensível é mais um arquivo com dado
 * sensível, e é justamente o que ninguém lembra de proteger.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  PNG_1X1,
  type Harness,
  type Nutricionista,
  type Paciente,
} from '../apoio.js';

let h: Harness;
let ana: Nutricionista;
let bruno: Nutricionista;
let paciente: Paciente;

interface LinhaAuditoria {
  actor_user_id: number;
  actor_role: string;
  patient_id: number;
  resource: string;
  action: string;
  created_at: string;
}

const auditoria = async (): Promise<LinhaAuditoria[]> =>
  h.db.all<LinhaAuditoria>('SELECT * FROM access_audit ORDER BY id ASC');

const limpar = async (): Promise<void> => {
  await h.db.run('DELETE FROM access_audit');
};

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  bruno = await criarNutricionista(h.app, 'bruno@exemplo.com');
  paciente = await criarPaciente(h.app, ana, {
    email: 'paciente-auditado@exemplo.com',
    name: 'Mariana Nogueira Prado',
  });
});

afterAll(async () => {
  await h.close();
});

describe('auditoria de acesso (M6)', () => {
  it('registra o acesso da profissional ao relatório, ao diário e à ficha', async () => {
    await limpar();

    for (const rota of [
      `/patients/${paciente.id}`,
      `/patients/${paciente.id}/report`,
      `/patients/${paciente.id}/diary`,
      `/patients/${paciente.id}/progress`,
    ]) {
      const r = await chamar(h.app, 'GET', rota, { token: ana.token });
      expect(r.status, rota).toBe(200);
    }

    const linhas = await auditoria();
    expect(linhas.map((l) => l.resource)).toEqual([
      'ficha',
      'relatorio',
      'diario',
      'progresso',
    ]);
    for (const linha of linhas) {
      expect(linha.actor_user_id).toBe(ana.id);
      expect(linha.actor_role).toBe('nutritionist');
      expect(linha.patient_id).toBe(paciente.id);
      expect(linha.action).toBe('GET');
      expect(typeof linha.created_at).toBe('string');
    }
  });

  it('registra também a escrita, não só a leitura', async () => {
    await limpar();
    const r = await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
      token: ana.token,
      body: { showCalories: true },
    });
    expect(r.status).toBe(200);

    const linhas = await auditoria();
    expect(linhas).toHaveLength(1);
    const linha = linhas[0]!;
    expect(linha.resource).toBe('configuracoes');
    expect(linha.action).toBe('PATCH');
  });

  it('registra a profissional baixando a foto da paciente, e NÃO a própria paciente', async () => {
    const envio = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: paciente.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    expect(envio.status).toBe(200);
    const arquivo: string = envio.body.photoFile;

    // Enquanto é rascunho a foto é só da paciente; salvar a refeição é o que
    // a torna visível para a profissional.
    const salvou = await chamar(h.app, 'POST', '/me/meals', {
      token: paciente.token,
      body: { title: 'almoço', photoFile: arquivo },
    });
    expect(salvou.status).toBe(201);

    await limpar();

    const dela = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: paciente.token });
    expect(dela.status).toBe(200);
    expect(await auditoria()).toHaveLength(0); // a paciente lendo o próprio dado não é acesso de terceiro

    const profissional = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: ana.token });
    expect(profissional.status).toBe(200);

    const linhas = await auditoria();
    expect(linhas).toHaveLength(1);
    const linha = linhas[0]!;
    expect(linha.resource).toBe('foto');
    expect(linha.actor_user_id).toBe(ana.id);
    expect(linha.patient_id).toBe(paciente.id);
    // O NOME DO ARQUIVO não entra: ele é a chave que dá acesso à imagem.
    expect(JSON.stringify(linha)).not.toContain(arquivo.slice(0, 8));
  });

  it('não registra o acesso recusado — e o recusado continua 404', async () => {
    await limpar();
    const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/report`, {
      token: bruno.token,
    });
    expect(r.status).toBe(404);
    // Gravar a tentativa criaria um índice de "quem tentou qual id", que é
    // informação nova e que hoje não existe em lugar nenhum. O 404 já não
    // confirma sequer que o paciente existe; o log não pode confirmar.
    expect(await auditoria()).toHaveLength(0);
  });

  it('o registro não carrega nenhum dado pessoal', async () => {
    await limpar();
    const r = await chamar(h.app, 'GET', `/patients/${paciente.id}/report`, { token: ana.token });
    expect(r.status).toBe(200);

    const linhas = await auditoria();
    expect(linhas).toHaveLength(1);

    const texto = JSON.stringify(linhas).toLowerCase();
    for (const agulha of [
      'mariana',
      'nogueira',
      'prado',
      'paciente-auditado',
      '@exemplo.com',
      'kg',
    ]) {
      expect(texto, `vazou "${agulha}" na auditoria`).not.toContain(agulha);
    }

    // E as colunas são exatamente estas — uma coluna nova de texto é o jeito
    // mais provável de o dado pessoal entrar aqui depois.
    expect(Object.keys(linhas[0]!).sort()).toEqual([
      'action',
      'actor_role',
      'actor_user_id',
      'created_at',
      'id',
      'patient_id',
      'resource',
    ]);
  });

  it('o rastro sobrevive à exclusão da ficha auditada', async () => {
    await limpar();
    const descartavel = await criarPaciente(h.app, ana, { email: 'vai-sumir@exemplo.com' });
    const leu = await chamar(h.app, 'GET', `/patients/${descartavel.id}/report`, {
      token: ana.token,
    });
    expect(leu.status).toBe(200);

    const apagou = await chamar(h.app, 'DELETE', `/patients/${descartavel.id}`, {
      token: ana.token,
    });
    expect(apagou.status).toBe(200);

    // Sem chave estrangeira para `patients`, de propósito: com CASCADE,
    // excluir a conta apagaria junto a prova de quem a acessou — e é
    // exatamente depois da exclusão que alguém pergunta.
    const linhas = await auditoria();
    expect(linhas.some((l) => l.patient_id === descartavel.id)).toBe(true);
  });
});
