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
import { listaDeOrigens, origemPermitida } from '../src/cors.js';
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
