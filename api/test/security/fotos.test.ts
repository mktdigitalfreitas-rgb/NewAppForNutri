/**
 * Fotos de refeição: de quem é o arquivo?
 *
 * A foto do prato é o dado mais íntimo que este app guarda — mostra a casa,
 * a mesa, às vezes a pessoa. O PRD (§4) é explícito: foto é privada, nunca
 * URL pública.
 *
 * **Rodada 2: os cinco `it.fails` deste arquivo viraram `it` de verdade.**
 * Eles eram a prova executável dos achados A2 e B2 de `docs/SEGURANCA.md` —
 * o fiscal reproduziu os dois com `curl`, baixando (200, 69 bytes) e
 * reanalisando (200) a foto de uma paciente com o token de outro.
 *
 * O que mudou no código:
 *
 *  - a dona do arquivo é registrada NO UPLOAD (`photo_uploads`, migração 2),
 *    e não quando uma refeição passa a referenciá-lo;
 *  - `GET /photos/:arquivo` resolve a dona por `donaDaFoto()`
 *    (`src/security/fotos.ts`) e devolve 404 quando não há dona conhecida —
 *    para todo mundo, inclusive pacientes;
 *  - `photoFile` no corpo é validado pelo mesmo regex que serve a leitura, e
 *    toda rota que o aceita confere se o arquivo é de quem está gravando;
 *  - `UNIQUE` em `meal_logs.photo_file`, para o sequestro falhar no banco
 *    mesmo que alguém esqueça a checagem acima.
 */import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  hojeISO,
  PNG_1X1,
  type Harness,
  type Nutricionista,
  type Paciente,
} from '../apoio.js';

let h: Harness;
let ana: Nutricionista;
let bruno: Nutricionista;
let pacienteA: Paciente;
let pacienteB: Paciente;

/** Sobe uma foto como o paciente e devolve o nome do arquivo guardado. */
async function enviarFoto(paciente: Paciente): Promise<string> {
  const resposta = await chamar(h.app, 'POST', '/me/analyze-photo', {
    token: paciente.token,
    body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
  });
  if (resposta.status !== 200) {
    throw new Error(`não enviou a foto: ${JSON.stringify(resposta.body)}`);
  }
  return resposta.body.photoFile;
}

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  bruno = await criarNutricionista(h.app, 'bruno@exemplo.com');
  pacienteA = await criarPaciente(h.app, ana, {
    email: 'paciente-a@exemplo.com',
    name: 'Paciente A',
  });
  pacienteB = await criarPaciente(h.app, bruno, {
    email: 'paciente-b@exemplo.com',
    name: 'Paciente B',
  });
});

afterAll(async () => {
  await h.close();
});

// ---------------------------------------------------------------------------
// O que já está certo

describe('o que a rota de fotos já protege', () => {
  it('sem login não baixa foto nenhuma', async () => {
    const arquivo = await enviarFoto(pacienteA);
    const resposta = await chamar(h.app, 'GET', `/photos/${arquivo}`);
    expect(resposta.status).toBe(401);
  });

  it('o nome do arquivo é gerado pelo servidor, não aceito do cliente', async () => {
    const arquivo = await enviarFoto(pacienteA);
    // UUID v4 + extensão: nada que o cliente tenha escolhido.
    expect(arquivo).toMatch(/^[0-9a-f-]{36}\.(jpg|png|webp|gif)$/);
  });

  it('travessia de caminho no nome do arquivo é recusada na LEITURA', async () => {
    for (const nome of ['../../etc/passwd', '..%2F..%2Fetc%2Fpasswd', 'passwd', '....//x.jpg']) {
      const resposta = await chamar(h.app, 'GET', `/photos/${nome}`, { token: pacienteA.token });
      expect([400, 404], nome).toContain(resposta.status);
    }
  });

  it('o paciente dono baixa a própria foto depois de registrar a refeição', async () => {
    const arquivo = await enviarFoto(pacienteA);
    const refeicao = await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteA.token,
      body: { date: hojeISO(), title: 'Almoço', photoFile: arquivo },
    });
    expect(refeicao.status).toBe(201);
    const dono = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: pacienteA.token });
    expect(dono.status).toBe(200);
  });

  it('a nutricionista responsável baixa a foto do SEU paciente', async () => {
    const arquivo = await enviarFoto(pacienteA);
    await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteA.token,
      body: { date: hojeISO(), title: 'Jantar', photoFile: arquivo },
    });
    const dela = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: ana.token });
    expect(dela.status).toBe(200);
    // E o profissional de fora não.
    const dele = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: bruno.token });
    expect(dele.status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// A2 — foto ainda sem refeição: qualquer paciente lê

describe('A2: foto recém-enviada, antes de a refeição ser salva', () => {
  /**
   * `src/routes/photos.ts:29-31` — quando NÃO existe `meal_logs` apontando
   * para o arquivo, a rota só exige que quem pede seja paciente. Não
   * pergunta QUAL paciente. O único obstáculo entre o paciente B e a foto do
   * paciente A é adivinhar um UUID v4 — que é um obstáculo de verdade, mas
   * não é controle de acesso: é segredo no nome do arquivo.
   */
  it('o paciente B não lê a foto do paciente A', async () => {
    const arquivo = await enviarFoto(pacienteA);
    const resposta = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: pacienteB.token });
    expect(resposta.status).toBe(404);
  });

  /**
   * Pior que ler o arquivo: `POST /me/analyze-photo` aceita só o
   * `photoFile` e relê a imagem guardada (`src/routes/me.ts:452-459`), sem
   * conferir de quem ela é. O paciente B recebe a ANÁLISE do prato do
   * paciente A — os itens, os gramas, o que a pessoa comeu.
   */
  it('o paciente B não reanalisa a foto do paciente A', async () => {
    const arquivo = await enviarFoto(pacienteA);
    const resposta = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: pacienteB.token,
      body: { photoFile: arquivo },
    });
    expect(resposta.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// B2 — sequestro do arquivo por `photoFile` no corpo

describe('B2: `photoFile` no corpo não é verificado', () => {
  /**
   * `src/routes/me.ts:276` declara `photoFile: z.string().max(80)` — texto
   * qualquer. Não passa por `isValidPhotoName`, não confere dono, e vai
   * direto para `meal_logs.photo_file`.
   */
  it('`photoFile` não aceita texto que não é nome de arquivo', async () => {
    const resposta = await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteB.token,
      body: { date: hojeISO(), title: 'x', photoFile: '../../etc/passwd' },
    });
    expect(resposta.status).toBe(400);
  });

  /**
   * O pior caso, e o motivo de este achado não ser só "falta validar".
   *
   * `GET /photos/:arquivo` descobre o dono assim
   * (`src/routes/photos.ts:22-25`):
   *
   *     SELECT patient_id FROM meal_logs WHERE photo_file = @file LIMIT 1
   *
   * `LIMIT 1` sem `ORDER BY`: com DUAS linhas apontando para o mesmo
   * arquivo, qual delas decide a autorização é indefinido. Quando o paciente
   * B registra uma refeição com o arquivo do paciente A, a linha dele pode
   * ganhar — e aí:
   *
   *   - o paciente B passa a baixar a foto do paciente A;
   *   - o nutricionista do B, que não tem nada com o A, baixa também;
   *   - e o paciente A perde o acesso À PRÓPRIA FOTO, junto com a
   *     nutricionista que cuida dele.
   *
   * Não é só vazamento: é vazamento para um terceiro de fora da relação
   * clínica, e perda de acesso para quem é dono.
   */
  it('registrar a foto de outro não muda de quem ela é', async () => {
    const arquivo = await enviarFoto(pacienteA);
    await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteA.token,
      body: { date: hojeISO(), title: 'Almoço do A', photoFile: arquivo },
    });

    // O paciente B reivindica o arquivo do A.
    const sequestro = await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteB.token,
      body: { date: hojeISO(), title: 'roubada', photoFile: arquivo },
    });
    expect(sequestro.status, 'o registro com foto de outro deveria ser recusado').toBe(400);
  });

  /**
   * O caso DETERMINÍSTICO, e o que torna B2 um vazamento de verdade.
   *
   * Entre enviar a foto e salvar a refeição existe uma janela: o paciente
   * confere a análise antes de gravar, e pode abandonar a revisão. Nessa
   * janela não há NENHUMA linha em `meal_logs` apontando para o arquivo.
   *
   * Se o paciente B reivindicar o arquivo primeiro, a linha DELE passa a ser
   * a única que a consulta de `src/routes/photos.ts:22-25` encontra — e ele
   * vira, para todos os efeitos, o dono daquela foto. O paciente A fica
   * trancado para fora da própria imagem, e o nutricionista do B, que não
   * tem relação nenhuma com o A, passa a baixá-la.
   *
   * Isto não depende de ordem de linha nem de plano de consulta: a linha do
   * B é a única que existe.
   */
  it('quem reivindica primeiro o arquivo abandonado não vira dono', async () => {
    // O paciente A envia a foto e não chega a salvar a refeição.
    const arquivo = await enviarFoto(pacienteA);

    // O paciente B reivindica o arquivo.
    await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteB.token,
      body: { date: hojeISO(), title: 'roubada', photoFile: arquivo },
    });

    const intruso = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: pacienteB.token });
    const nutriDoIntruso = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: bruno.token });

    expect(intruso.status, 'o paciente B leu a foto do paciente A').toBe(404);
    expect(
      nutriDoIntruso.status,
      'um profissional de fora da relação clínica leu a foto do paciente A',
    ).toBe(404);
  });

  /**
   * A ordem das linhas, medida e registrada — sem afirmar o que o Postgres
   * não promete.
   *
   * Quando A salvou ANTES, `LIMIT 1` sem `ORDER BY` hoje devolve a linha
   * mais antiga, e o A continua dono. Mas isso não é garantia nenhuma do
   * Postgres: muda com o plano, com `VACUUM`, com uma atualização na linha.
   * Este teste não afirma qual lado ganha — ele afirma o que é inaceitável
   * nos dois casos: dono e intruso não podem ler a MESMA foto.
   */
  it('a foto nunca fica legível para o dono E para o intruso ao mesmo tempo', async () => {
    const arquivo = await enviarFoto(pacienteA);
    await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteA.token,
      body: { date: hojeISO(), title: 'Café do A', photoFile: arquivo },
    });
    await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteB.token,
      body: { date: hojeISO(), title: 'roubada', photoFile: arquivo },
    });

    const dono = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: pacienteA.token });
    const intruso = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: pacienteB.token });

    // Um dos dois tem de levar 404. Hoje é o intruso; se um dia for o dono,
    // vira defeito de disponibilidade e este teste continua cobrando.
    expect([dono.status, intruso.status].filter((s) => s === 200).length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Rodada 2: o que as correções acrescentaram

describe('a dona da foto, registrada desde o upload', () => {
  it('a foto sem refeição salva é do DONO, e só dele', async () => {
    const arquivo = await enviarFoto(pacienteA);
    const dono = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: pacienteA.token });
    expect(dono.status, 'o dono perdeu acesso à própria foto antes de salvar').toBe(200);
  });

  it('a nutricionista do dono NÃO vê a foto antes de a refeição ser salva', async () => {
    // Enquanto é rascunho, a foto é só da paciente. A relação clínica dá
    // acesso ao diário, não à gaveta de rascunho de quem ainda não decidiu
    // registrar aquela refeição.
    const arquivo = await enviarFoto(pacienteA);
    const dela = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: ana.token });
    expect(dela.status).toBe(404);
  });

  it('arquivo que nunca existiu é 404 para todo mundo', async () => {
    const inventado = '00000000-0000-4000-8000-000000000000.png';
    for (const [quem, token] of [
      ['paciente A', pacienteA.token],
      ['paciente B', pacienteB.token],
      ['nutricionista', ana.token],
    ] as const) {
      const resposta = await chamar(h.app, 'GET', `/photos/${inventado}`, { token });
      expect(resposta.status, quem).toBe(404);
    }
  });

  it('`/me/meals/from-analysis` também confere a dona do arquivo', async () => {
    const arquivo = await enviarFoto(pacienteA);
    const resposta = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: pacienteB.token,
      body: {
        date: hojeISO(),
        title: 'roubada',
        photoFile: arquivo,
        estimatedItems: [],
        items: [],
      },
    });
    expect(resposta.status).toBe(400);
  });

  it('o banco recusa duas refeições com o mesmo arquivo, mesmo do mesmo dono', async () => {
    // A defesa que NÃO depende de a rota lembrar de conferir: `UNIQUE` em
    // `meal_logs.photo_file` (migração 2). Vai direto ao banco, por baixo de
    // toda a autorização.
    const arquivo = await enviarFoto(pacienteA);
    await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteA.token,
      body: { date: hojeISO(), title: 'Primeira', photoFile: arquivo },
    });
    const segunda = await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteA.token,
      body: { date: hojeISO(), title: 'Segunda com a mesma foto', photoFile: arquivo },
    });
    expect(segunda.status, 'duas refeições ficaram com o mesmo arquivo').toBeGreaterThanOrEqual(400);
  });

  it('apagar a refeição apaga também o registro de dona', async () => {
    const arquivo = await enviarFoto(pacienteA);
    const criada = await chamar(h.app, 'POST', '/me/meals', {
      token: pacienteA.token,
      body: { date: hojeISO(), title: 'Para apagar', photoFile: arquivo },
    });
    expect(criada.status).toBe(201);
    const remocao = await chamar(h.app, 'DELETE', `/me/meals/${criada.body.meal.id}`, {
      token: pacienteA.token,
    });
    expect(remocao.status).toBeLessThan(300);
    // O arquivo foi removido do armazenamento: ninguém mais o lê.
    const depois = await chamar(h.app, 'GET', `/photos/${arquivo}`, { token: pacienteA.token });
    expect(depois.status).toBe(404);
  });
});
