/**
 * CORS com LISTA de endereços.
 *
 * O site mudou de hospedagem e, como `CORS_ORIGIN` aceitava um endereço só,
 * autorizar o novo derrubou o antigo no mesmo instante — e o apagão não
 * aparece em log nenhum, porque quem recusa é o navegador. Estes testes
 * travam as três situações: origem na lista, origem fora da lista, e
 * requisição sem `Origin` (o app no celular).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  listaDeOrigens,
  origemPermitida,
  problemasNasOrigens,
  varyComOrigin,
} from '../src/cors.js';
import { criarApp, type Harness } from './apoio.js';

const SITE = 'https://nutriapp.github.io';
const ANTIGO = 'https://nutriapp.netlify.app';
const INTRUSO = 'https://site-do-atacante.example';

describe('listaDeOrigens', () => {
  it('lê uma lista separada por vírgula, com espaços e vírgula sobrando', () => {
    expect(listaDeOrigens(` ${SITE} , ${ANTIGO} ,, `)).toEqual([SITE, ANTIGO]);
  });

  it('um endereço só continua valendo (é a configuração de hoje)', () => {
    expect(listaDeOrigens(SITE)).toEqual([SITE]);
  });

  it('vazia quando não há nada configurado', () => {
    expect(listaDeOrigens('')).toEqual([]);
    expect(listaDeOrigens('   ')).toEqual([]);
  });

  it('barra no fim e maiúsculas não fazem diferença', () => {
    expect(listaDeOrigens('HTTPS://NutriApp.github.io/')).toEqual([SITE]);
  });

  /**
   * O defeito que o fiscal pegou antes de o dono sentir: o site mora em
   * SUBPASTA (`.../NewAppForNutri/`) e era assim que o nosso próprio
   * `.env.example` mandava configurar. Mas o navegador manda `Origin` SEM
   * caminho, então a comparação nunca batia e o site ficava mudo — sem erro,
   * sem log, sem pista.
   */
  it('endereço com caminho vira a ORIGEM dele', () => {
    expect(listaDeOrigens('https://dono.github.io/NewAppForNutri/')).toEqual([
      'https://dono.github.io',
    ]);
    expect(listaDeOrigens('https://dono.github.io/a/b?c=1#d')).toEqual([
      'https://dono.github.io',
    ]);
  });

  it('a porta faz parte da origem, e a porta padrão some', () => {
    expect(listaDeOrigens('http://localhost:8081/')).toEqual(['http://localhost:8081']);
    expect(listaDeOrigens('https://x.com:443')).toEqual(['https://x.com']);
    expect(listaDeOrigens('http://x.com:80/app')).toEqual(['http://x.com']);
  });

  it('o que não é endereço de navegador é DESCARTADO, não aceito pela metade', () => {
    // Sem esquema o `URL` não resolve; com esquema estranho não é origem de
    // navegador. Nos dois casos, entrar na lista seria pior: uma entrada
    // quebrada que casa com algo.
    expect(listaDeOrigens('localhost:8081')).toEqual([]);
    expect(listaDeOrigens('dono.github.io')).toEqual([]);
    expect(listaDeOrigens('file:///tmp/site')).toEqual([]);
    expect(listaDeOrigens('javascript:alert(1)')).toEqual([]);
  });

  it('a mesma origem escrita de dois jeitos entra uma vez só', () => {
    expect(listaDeOrigens(`${SITE},${SITE}/app/,HTTPS://NUTRIAPP.GITHUB.IO`)).toEqual([SITE]);
  });
});

describe('problemasNasOrigens', () => {
  it('denuncia o endereço com caminho e diz qual é o certo', () => {
    const problemas = problemasNasOrigens('https://dono.github.io/NewAppForNutri');
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toContain('https://dono.github.io');
    expect(problemas[0]).toContain('caminho');
  });

  it('denuncia o que não é endereço', () => {
    expect(problemasNasOrigens('localhost:8081')[0]).toContain('http://');
  });

  it('cala a boca quando está certo', () => {
    expect(problemasNasOrigens(`${SITE}, http://localhost:8081`)).toEqual([]);
  });

  /**
   * O apagão mudo pela porta mais comum (achado P8): a variável esquecida
   * numa troca de hospedagem dava `corsOrigens: 0` e `corsAvisos: []`.
   */
  it('denuncia a lista VAZIA, que é a forma mais provável do apagão', () => {
    for (const vazia of ['', '   ', ',,', ' , ']) {
      const problemas = problemasNasOrigens(vazia);
      expect(problemas).toHaveLength(1);
      expect(problemas[0]).toContain('CORS_ORIGIN');
      expect(problemas[0]).toMatch(/vazia|não foi configurada/);
    }
  });

  it('denuncia a lista que ficou vazia porque nada nela era endereço', () => {
    const problemas = problemasNasOrigens('localhost:8081, isto-nao-e-endereco');
    // Um aviso por entrada errada, mais o aviso de que não sobrou nenhuma.
    expect(problemas).toHaveLength(3);
    expect(problemas[problemas.length - 1]).toContain('nenhuma origem válida');
  });

  it('a entrada consertável NÃO vira aviso de lista vazia', () => {
    const problemas = problemasNasOrigens('https://dono.github.io/NewAppForNutri');
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toContain('caminho');
  });
});

describe('varyComOrigin', () => {
  it('acrescenta Origin a um Vary que já existe', () => {
    expect(varyComOrigin('Accept-Encoding')).toBe('Accept-Encoding, Origin');
  });

  it('não repete Origin', () => {
    expect(varyComOrigin('Origin')).toBe('Origin');
    expect(varyComOrigin('accept-encoding, origin')).toBe('accept-encoding, origin');
  });

  it('sem Vary nenhum, escreve só Origin', () => {
    expect(varyComOrigin(undefined)).toBe('Origin');
    expect(varyComOrigin('')).toBe('Origin');
  });

  it('`*` já varia com tudo', () => {
    expect(varyComOrigin('*')).toBe('*');
  });
});

describe('origemPermitida', () => {
  const lista = [SITE, ANTIGO];

  it('devolve a origem que bateu, não a lista', () => {
    expect(origemPermitida(lista, SITE)).toBe(SITE);
    expect(origemPermitida(lista, ANTIGO)).toBe(ANTIGO);
  });

  it('recusa quem não está na lista', () => {
    expect(origemPermitida(lista, INTRUSO)).toBeNull();
    // Nada de prefixo valendo por origem: `...github.io.atacante.com` é outro
    // site, e `https://nutriapp.github.io.br` também.
    expect(origemPermitida(lista, `${SITE}.atacante.example`)).toBeNull();
    expect(origemPermitida(lista, 'http://nutriapp.github.io')).toBeNull();
  });

  it('sem Origin não há CORS nenhum', () => {
    expect(origemPermitida(lista, undefined)).toBeNull();
    expect(origemPermitida(lista, '')).toBeNull();
    // `Origin: null` é o que um arquivo local ou um iframe de areia manda.
    expect(origemPermitida(lista, 'null')).toBeNull();
  });

  it('cabeçalho repetido (array) é recusado', () => {
    expect(origemPermitida(lista, [SITE, INTRUSO])).toBeNull();
  });

  it('com a lista vazia, ninguém passa', () => {
    expect(origemPermitida([], SITE)).toBeNull();
  });
});

describe('a API responde os cabeçalhos de CORS', () => {
  let h: Harness;

  beforeAll(async () => {
    // Duas origens ao mesmo tempo: o site novo e o antigo, que é justamente o
    // que a configuração de um endereço só não permitia.
    h = await criarApp({ corsOrigins: [SITE, ANTIGO] });
  });

  afterAll(async () => {
    await h.close();
  });

  it('origem na lista recebe a SUA origem de volta', async () => {
    for (const origem of [SITE, ANTIGO]) {
      const resposta = await h.app.inject({
        method: 'GET',
        url: '/health',
        headers: { origin: origem },
      });
      expect(resposta.headers['access-control-allow-origin']).toBe(origem);
      expect(resposta.headers['vary']).toContain('Origin');
    }
  });

  it('origem fora da lista não recebe cabeçalho nenhum', async () => {
    const resposta = await h.app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: INTRUSO },
    });
    expect(resposta.headers['access-control-allow-origin']).toBeUndefined();
    // O `Vary` fica mesmo assim: a resposta depende do `Origin`, e sem ele um
    // cache compartilhado entregaria a resposta liberada a quem foi recusado.
    expect(resposta.headers['vary']).toContain('Origin');
  });

  it('sem Origin (o app no celular) não recebe cabeçalho nenhum', async () => {
    const resposta = await h.app.inject({ method: 'GET', url: '/health' });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('a sondagem OPTIONS responde 204 e libera a origem da lista', async () => {
    const resposta = await h.app.inject({
      method: 'OPTIONS',
      url: '/auth/login',
      headers: { origin: ANTIGO, 'access-control-request-method': 'POST' },
    });
    expect(resposta.statusCode).toBe(204);
    expect(resposta.headers['access-control-allow-origin']).toBe(ANTIGO);
    expect(resposta.headers['access-control-allow-headers']).toContain('Authorization');
  });

  it('a sondagem de quem está fora não é liberada', async () => {
    const resposta = await h.app.inject({
      method: 'OPTIONS',
      url: '/auth/login',
      headers: { origin: INTRUSO, 'access-control-request-method': 'POST' },
    });
    expect(resposta.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('a origem com caminho na CONFIGURAÇÃO continua liberando o site', async () => {
    // É o cenário do dono: GitHub Pages em subpasta configurado com a
    // subpasta junto. A lista reduz à origem, e o site volta a funcionar.
    const outro = await criarApp({ corsOrigins: listaDeOrigens(`${SITE}/NewAppForNutri/`) });
    try {
      const resposta = await outro.app.inject({
        method: 'GET',
        url: '/health',
        headers: { origin: SITE },
      });
      expect(resposta.headers['access-control-allow-origin']).toBe(SITE);
    } finally {
      await outro.close();
    }
  });

  it('o `Vary` do CORS não apaga o `Vary` que já estava na resposta', async () => {
    const outro = await criarApp({ corsOrigins: [SITE] });
    outro.app.get('/teste-vary', async (_pedido, resposta) => {
      resposta.header('Vary', 'Accept-Encoding');
      return { ok: true };
    });
    try {
      const resposta = await outro.app.inject({
        method: 'GET',
        url: '/teste-vary',
        headers: { origin: SITE },
      });
      expect(resposta.headers['vary']).toContain('Accept-Encoding');
      expect(resposta.headers['vary']).toContain('Origin');
    } finally {
      await outro.close();
    }
  });

  it('nunca responde `*` nem a lista inteira', async () => {
    const resposta = await h.app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: SITE },
    });
    const cabecalho = resposta.headers['access-control-allow-origin'];
    expect(cabecalho).not.toBe('*');
    expect(cabecalho).not.toContain(',');
  });
});
