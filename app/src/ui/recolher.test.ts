import { describe, expect, it } from 'vitest';
import {
  LIMIAR_DE_TOPO,
  PASSO_DE_ROLAGEM,
  proximoEstadoDaBarra,
  type EstadoDaBarra,
} from './recolher';

/**
 * A regra que decide se a pílula de navegação está aberta ou encolhida. Ela
 * roda a cada quadro de rolagem, na thread de UI: um erro aqui não aparece num
 * print, aparece como uma barra que pisca — ou que nunca encolhe — na mão de
 * quem usa.
 */

/**
 * Uma rolagem de verdade: N quadros andando `porQuadro` pixels cada.
 *
 * É o teste que faltava. A versão anterior da regra media o deslocamento de
 * UM quadro contra os 6 px, e isso passava em todos os testes de "pulo
 * grande" enquanto falhava na rolagem real de um aparelho de 120 Hz, onde
 * cada quadro anda a METADE do que anda a 60 Hz. Aqui a conta é feita quadro
 * a quadro, como no aparelho.
 */
function rolar(
  inicio: EstadoDaBarra,
  yInicial: number,
  porQuadro: number,
  quadros: number,
): { estado: EstadoDaBarra; trocas: number; y: number } {
  let estado = inicio;
  let y = yInicial;
  let trocas = 0;
  for (let i = 0; i < quadros; i += 1) {
    y += porQuadro;
    const proximo = proximoEstadoDaBarra({ y, ancora: estado.ancora, recolhida: estado.recolhida });
    if (proximo.recolhida !== estado.recolhida) trocas += 1;
    estado = proximo;
  }
  return { estado, trocas, y };
}

const ABERTA = (y: number): EstadoDaBarra => ({ recolhida: false, ancora: y });
const ENCOLHIDA = (y: number): EstadoDaBarra => ({ recolhida: true, ancora: y });

describe('proximoEstadoDaBarra', () => {
  it('encolhe quando a rolagem desce o suficiente de uma vez', () => {
    const y = 200;
    expect(
      proximoEstadoDaBarra({ y, ancora: y - PASSO_DE_ROLAGEM - 1, recolhida: false }).recolhida,
    ).toBe(true);
  });

  it('abre de novo quando a rolagem sobe o suficiente', () => {
    const y = 200;
    expect(
      proximoEstadoDaBarra({ y, ancora: y + PASSO_DE_ROLAGEM + 1, recolhida: true }).recolhida,
    ).toBe(false);
  });

  it('perto do topo a barra está sempre aberta, mesmo descendo', () => {
    for (const y of [0, 10, LIMIAR_DE_TOPO]) {
      expect(proximoEstadoDaBarra({ y, ancora: y - 100, recolhida: true })).toEqual({
        recolhida: false,
        ancora: y,
      });
    }
  });

  it('o repique de "puxar para atualizar" (y negativo) não encolhe a barra', () => {
    expect(proximoEstadoDaBarra({ y: -80, ancora: 0, recolhida: true }).recolhida).toBe(false);
  });

  it('descer muito de uma vez (salto de rolagem) encolhe', () => {
    expect(proximoEstadoDaBarra({ y: 2000, ancora: 100, recolhida: false }).recolhida).toBe(true);
  });
});

/**
 * O achado desta rodada: os 6 px são DISTÂNCIA, não velocidade.
 *
 * Com a âncora reescrita a cada evento, o teto virava uma exigência de
 * 6 px/quadro: 360 px/s a 60 Hz e 720 px/s a 120 Hz. Numa tela de 120 Hz —
 * a maioria dos Android novos — uma rolagem tranquila fica muito abaixo
 * disso, e a pílula podia não encolher nunca no aparelho do dono.
 */
describe('o acúmulo vale em qualquer taxa de atualização', () => {
  const RITMOS = [
    { nome: '60 Hz, rolagem lenta (120 px/s)', porQuadro: 2 },
    { nome: '120 Hz, rolagem lenta (120 px/s)', porQuadro: 1 },
    { nome: '120 Hz, rolagem comum (360 px/s)', porQuadro: 3 },
    { nome: '144 Hz, rolagem comum (430 px/s)', porQuadro: 3 },
    { nome: '60 Hz, rolagem rápida (900 px/s)', porQuadro: 15 },
  ];

  for (const { nome, porQuadro } of RITMOS) {
    it(`encolhe descendo a ${nome}`, () => {
      // Meia tela de rolagem (cerca de 350 px) é o mínimo que qualquer pessoa
      // faz antes de esperar a pílula sair da frente.
      const quadros = Math.ceil(350 / porQuadro);
      const { estado } = rolar(ABERTA(100), 100, porQuadro, quadros);
      expect(estado.recolhida).toBe(true);
    });

    it(`abre de volta subindo a ${nome}`, () => {
      const descida = rolar(ABERTA(100), 100, porQuadro, Math.ceil(350 / porQuadro));
      const subida = rolar(descida.estado, descida.y, -porQuadro, Math.ceil(100 / porQuadro));
      expect(subida.estado.recolhida).toBe(false);
    });
  }

  it('a 120 Hz, encolhe depois de pouco mais de 6 px andados', () => {
    // 1 px por quadro: no sexto quadro o acumulado passa de 6.
    const { estado, trocas } = rolar(ABERTA(100), 100, 1, 7);
    expect(estado.recolhida).toBe(true);
    expect(trocas).toBe(1);
  });
});

describe('o tremor da mão não faz a pílula piscar', () => {
  it('vaivém de 2 px em volta do mesmo ponto não muda o estado', () => {
    for (const inicial of [ABERTA(300), ENCOLHIDA(300)]) {
      let estado = inicial;
      let trocas = 0;
      for (let i = 0; i < 120; i += 1) {
        const y = 300 + (i % 2 === 0 ? 2 : -2);
        const proximo = proximoEstadoDaBarra({
          y,
          ancora: estado.ancora,
          recolhida: estado.recolhida,
        });
        if (proximo.recolhida !== estado.recolhida) trocas += 1;
        estado = proximo;
      }
      expect(trocas).toBe(0);
      expect(estado.recolhida).toBe(inicial.recolhida);
    }
  });

  it('um movimento isolado abaixo do passo não decide nada', () => {
    for (const delta of [-PASSO_DE_ROLAGEM, -2, 0, 2, PASSO_DE_ROLAGEM]) {
      expect(
        proximoEstadoDaBarra({ y: 300, ancora: 300 - delta, recolhida: true }).recolhida,
      ).toBe(true);
      expect(
        proximoEstadoDaBarra({ y: 300, ancora: 300 - delta, recolhida: false }).recolhida,
      ).toBe(false);
    }
  });

  it('a âncora segue o extremo enquanto o movimento é pequeno', () => {
    // Aberta, esperando uma descida: a âncora acompanha o ponto mais ALTO,
    // para que a descida seguinte seja medida de lá.
    expect(proximoEstadoDaBarra({ y: 295, ancora: 300, recolhida: false }).ancora).toBe(295);
    expect(proximoEstadoDaBarra({ y: 303, ancora: 300, recolhida: false }).ancora).toBe(300);
    // Encolhida, esperando uma subida: acompanha o ponto mais BAIXO.
    expect(proximoEstadoDaBarra({ y: 305, ancora: 300, recolhida: true }).ancora).toBe(305);
    expect(proximoEstadoDaBarra({ y: 297, ancora: 300, recolhida: true }).ancora).toBe(300);
  });

  it('descer um pouco e voltar ao mesmo ponto não encolhe', () => {
    // 5 px para baixo (abaixo do passo), 5 px de volta: nada acontece, e a
    // âncora não "andou junto" a ponto de disparar na volta.
    let estado: EstadoDaBarra = ABERTA(300);
    for (const y of [301, 303, 305, 303, 301, 300, 299]) {
      estado = proximoEstadoDaBarra({ y, ancora: estado.ancora, recolhida: estado.recolhida });
      expect(estado.recolhida).toBe(false);
    }
  });
});
