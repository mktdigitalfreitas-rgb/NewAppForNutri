/**
 * Limite de taxa: a chave de contagem não pode ser escolhida pelo cliente.
 *
 * Este arquivo nasceu de um achado CONFIRMADO (A1 em `docs/SEGURANCA.md`): a
 * chave do limitador saía dos últimos 24 caracteres do cabeçalho
 * `Authorization`, que quem chama escreve. Variar o cabeçalho dava uma cota
 * nova a cada requisição, e o teto de 300/minuto virava enfeite — o que abre
 * força bruta de senha em `/auth/login` e de PIN em `/auth/register-patient`.
 *
 * A correção está em `src/security/limites.ts`. Os testes abaixo provam as
 * três propriedades que ela precisa ter ao mesmo tempo: fecha o desvio, e
 * ainda assim preserva a intenção original (cota por pessoa, para um
 * consultório atrás de um IP só não dividir a mesma cota).
 *
 * A contagem é lida no cabeçalho `x-ratelimit-remaining` da resposta. Em
 * teste o teto é 100.000 (`src/app.ts`), então nada é de fato bloqueado
 * aqui: o que se observa é QUAL BALDE cada requisição debitou.
 */
import type { FastifyRequest } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { enderecoDoCliente } from '../../src/security/limites.js';
import { criarApp, criarNutricionista, type Harness, type Nutricionista } from '../apoio.js';

let h: Harness;
let ana: Nutricionista;
let bruno: Nutricionista;

/** Bate em `/health` e devolve quanto sobrou no balde desta requisição. */
async function restante(authorization?: string): Promise<number> {
  const resposta = await h.app.inject({
    method: 'GET',
    url: '/health',
    headers: authorization === undefined ? {} : { authorization },
  });
  return Number(resposta.headers['x-ratelimit-remaining']);
}

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  bruno = await criarNutricionista(h.app, 'bruno@exemplo.com');
});

afterAll(async () => {
  await h.close();
});

describe('a cota não se renova trocando o cabeçalho', () => {
  /**
   * O teste do achado. Antes da correção, os três valores vinham iguais
   * (99999, 99999, 99999): cada cabeçalho diferente abria um balde novo.
   * Agora os três têm de ANDAR, porque nenhum desses tokens é válido e todos
   * caem no mesmo balde de IP.
   */
  it('tokens inventados e diferentes dividem o MESMO balde', async () => {
    const medidas = [
      await restante('Bearer token-inventado-aaaaaaaaaaaaaaaaaaaaaa1'),
      await restante('Bearer token-inventado-aaaaaaaaaaaaaaaaaaaaaa2'),
      await restante('Bearer token-inventado-aaaaaaaaaaaaaaaaaaaaaa3'),
    ];

    expect(medidas[1]).toBeLessThan(medidas[0]!);
    expect(medidas[2]).toBeLessThan(medidas[1]!);
  });

  it('um token inventado conta junto com quem não mandou token nenhum', async () => {
    const semToken = await restante();
    const comLixo = await restante('Bearer isto-nao-e-um-token');
    expect(comLixo).toBeLessThan(semToken);
  });

  it('cabeçalho malformado (sem "Bearer") também não ganha balde próprio', async () => {
    const antes = await restante('sei-la-o-que');
    const depois = await restante('outra-coisa-completamente-diferente');
    expect(depois).toBeLessThan(antes);
  });

  /**
   * O detalhe que fazia a versão antiga falhar: ela olhava só o FIM do
   * cabeçalho. Dois tokens que terminam igual contavam juntos, e dois que
   * terminam diferente contavam separado — nenhuma das duas coisas tem a ver
   * com quem está pedindo.
   */
  it('tokens que terminam igual, mas são de pessoas diferentes, não se confundem', async () => {
    const sufixo = 'mesmo-final-para-os-dois';
    const a = await restante(`Bearer ${ana.token}`);
    await restante(`Bearer aaaa${sufixo}`);
    const b = await restante(`Bearer ${ana.token}`);
    // O balde da Ana só andou pelas requisições DELA.
    expect(b).toBe(a - 1);
  });
});

describe('a intenção original foi preservada: cota por pessoa', () => {
  it('token válido tem balde próprio, separado do balde de IP', async () => {
    const anaAntes = await restante(`Bearer ${ana.token}`);
    // Uma rajada anônima, que antes dividiria a cota do consultório inteiro.
    for (let i = 0; i < 5; i += 1) await restante();
    const anaDepois = await restante(`Bearer ${ana.token}`);
    expect(anaDepois).toBe(anaAntes - 1);
  });

  it('dois profissionais logados não dividem a cota', async () => {
    const anaAntes = await restante(`Bearer ${ana.token}`);
    for (let i = 0; i < 5; i += 1) await restante(`Bearer ${bruno.token}`);
    const anaDepois = await restante(`Bearer ${ana.token}`);
    expect(anaDepois).toBe(anaAntes - 1);
  });
});

// ---------------------------------------------------------------------------
// M3 — o endereço que o cliente escreve não escolhe o balde

describe('M3: o cliente não escolhe o próprio endereço', () => {
  /**
   * `trustProxy` ligado faz o Fastify adotar o PRIMEIRO valor do
   * `X-Forwarded-For` como `request.ip`, e a função de borda repassa todo
   * cabeçalho do cliente para dentro da requisição interna. O resultado era
   * que `X-Forwarded-For: 1.2.3.4` vindo do atacante virava o `request.ip`
   * dele — balde novo a cada requisição, e qualquer bloqueio por IP nascendo
   * inútil.
   *
   * `enderecoDoCliente` passa a usar o ÚLTIMO salto da cadeia, que é o
   * endereço que o proxy mais próximo observou e o único que o cliente não
   * consegue escolher. Testado na função, não pela rota: sob `NODE_ENV=test`
   * o `trustProxy` é falso, então pela rota não dava para exercitar isto.
   */
  const pedido = (xff?: string): FastifyRequest =>
    ({
      headers: xff === undefined ? {} : { 'x-forwarded-for': xff },
      ip: '10.0.0.9',
    }) as unknown as FastifyRequest;

  it('sem X-Forwarded-For, vale o endereço que o servidor observou', () => {
    expect(enderecoDoCliente(pedido())).toBe('10.0.0.9');
  });

  it('com a cadeia completa, vale o ÚLTIMO salto, não o primeiro', () => {
    // 1.2.3.4 é o que o atacante escreveu; 203.0.113.7 é o que o proxy viu.
    expect(enderecoDoCliente(pedido('1.2.3.4, 203.0.113.7'))).toBe('203.0.113.7');
  });

  it('variar o endereço inventado não abre balde novo', () => {
    const baldes = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      baldes.add(enderecoDoCliente(pedido(`10.9.9.${i}, 203.0.113.7`)));
    }
    expect(baldes.size, 'o cliente conseguiu escolher o próprio balde').toBe(1);
  });

  it('cabeçalho vazio ou só com vírgulas cai no endereço observado', () => {
    for (const valor of ['', '   ', ',', ' , , ']) {
      expect(enderecoDoCliente(pedido(valor))).toBe('10.0.0.9');
    }
  });
});
