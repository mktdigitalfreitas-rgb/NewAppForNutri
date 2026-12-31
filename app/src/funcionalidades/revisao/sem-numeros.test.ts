/**
 * O critério 10 do PRD §8, conferido no código-fonte: **com "mostrar
 * calorias" desligada, nenhum número de energia aparece em tela nenhuma.**
 *
 * Por que uma varredura de fonte e não um teste de componente: a chave é a
 * AUSÊNCIA de um campo na resposta da API, e o jeito de furá-la é sempre o
 * mesmo — um `?? 0` que transforma "não existe" em "zero" e imprime
 * "0 kcal". Isso não quebra tipo, não quebra teste de unidade e não aparece
 * em revisão de código: aparece na tela de uma paciente a quem a
 * nutricionista decidiu não mostrar número. É exatamente o defeito pelo qual
 * o fiscal reprovou a API nesta rodada.
 *
 * A varredura é do mesmo feitio da de `src/tema/respiro-das-telas.test.ts`,
 * que já guarda o vão da barra.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

function varrer(pasta: string, prefixo = ''): { arquivo: string; fonte: string }[] {
  const saida: { arquivo: string; fonte: string }[] = [];
  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    const caminho = join(pasta, entrada.name);
    if (entrada.isDirectory()) {
      if (entrada.name === 'node_modules') continue;
      saida.push(...varrer(caminho, `${prefixo}${entrada.name}/`));
      continue;
    }
    if (!entrada.name.endsWith('.tsx') && !entrada.name.endsWith('.ts')) continue;
    if (entrada.name.endsWith('.test.ts') || entrada.name.endsWith('.test.tsx')) continue;
    saida.push({ arquivo: `${prefixo}${entrada.name}`, fonte: readFileSync(caminho, 'utf8') });
  }
  return saida;
}

/**
 * As telas e os módulos de funcionalidade. `src/ui` fica de fora de propósito:
 * é do designer, e o conserto do lado de cá é NÃO CHAMAR o componente que
 * imprime número sem conferir — não reescrevê-lo.
 */
const telas = varrer(join(RAIZ, 'app'), 'app/');
const funcionalidades = varrer(join(RAIZ, 'src', 'funcionalidades'), 'src/funcionalidades/');
const tudo = [...telas, ...funcionalidades];

describe('nenhum zero inventado no lugar do número escondido', () => {
  it('a varredura achou os arquivos (se vier vazia, o caminho mudou)', () => {
    expect(telas.length).toBeGreaterThanOrEqual(30);
    expect(funcionalidades.length).toBeGreaterThanOrEqual(20);
  });

  /**
   * `kcal ?? 0`, `kcal || 0`, `Number(kcal) || 0` e parentes.
   *
   * O campo ausente tem de continuar ausente até a hora de decidir se a linha
   * aparece. Quem precisa somar o que existe filtra antes (ver
   * `TotalDaRevisao`), e não completa com zero.
   */
  it('nenhuma tela transforma a caloria ausente em zero', () => {
    const proibido = /\b(kcal|kcalTotal|kcalGoal|protein_?G?g?|carb_?G?g?|fat_?G?g?)\s*(\?\?|\|\|)\s*0\b/i;
    for (const { arquivo, fonte } of tudo) {
      const linhas = fonte.split('\n');
      for (const [indice, linha] of linhas.entries()) {
        // Comentário não é código: este arquivo e outros CITAM o padrão
        // proibido para explicar por que ele é proibido.
        const inicio = linha.trim();
        if (inicio.startsWith('*') || inicio.startsWith('//') || inicio.startsWith('/*')) continue;
        // A soma de um acumulador JÁ FILTRADO é legítima: ver `somar()` em
        // `registrar.tsx`, que descarta os itens sem caloria antes de somar.
        if (/total\.(kcal|protein_g|carb_g|fat_g) \+/.test(linha)) continue;
        expect(
          proibido.test(linha),
          `${arquivo}:${indice + 1} completa com zero um número que pode estar escondido:\n  ${linha.trim()}`,
        ).toBe(false);
      }
    }
  });

  /**
   * A tela da foto só chama `PhotoReview` quando há número para mostrar.
   *
   * `PhotoReview` imprime `{Math.round(total)} kcal` sem conferir se há
   * total; `kcalTotal` ausente vira `0`. Enquanto o componente não tiver o
   * prop `mostrarNumeros` (pedido no BOARD), a guarda vive aqui.
   */
  it('a revisão da foto não chama PhotoReview sem números', () => {
    const foto = telas.find((t) => t.arquivo.endsWith('analisar-foto.tsx'));
    expect(foto, 'a tela da foto sumiu do caminho esperado').toBeTruthy();
    const fonte = foto!.fonte;
    expect(fonte).toContain('<PhotoReview');
    // O ramo sem números existe…
    expect(fonte).toContain('ListaEmRevisao');
    // …e é ele que decide qual dos dois aparece.
    expect(
      /\{!mostrarNumeros[^}]*\?[\s\S]{0,600}<PhotoReview/.test(fonte),
      'PhotoReview deixou de estar atrás da guarda de "mostrar calorias"',
    ).toBe(true);
  });

  /**
   * `ListaEmRevisao` é o caminho de quem não vê número. Ela não pode imprimir
   * "kcal" fora do ramo que confere o prop.
   */
  it('a lista sem números só escreve kcal dentro da guarda', () => {
    const lista = funcionalidades.find((f) => f.arquivo.endsWith('lista-em-revisao.tsx'));
    expect(lista).toBeTruthy();
    const fonte = lista!.fonte;
    // Todo trecho que escreve a palavra está dentro de `mostrarNumeros`.
    const semComentario = fonte
      .split('\n')
      .filter((linha) => !linha.trim().startsWith('*') && !linha.trim().startsWith('//'))
      .join('\n');
    const usos = semComentario.match(/kcal/g) ?? [];
    expect(usos.length).toBeGreaterThan(0);
    expect(semComentario).toContain('mostrarNumeros && linha.item.kcal !== undefined');
    expect(semComentario).toContain('{mostrarNumeros ? <TotalDaRevisao');
  });
});
