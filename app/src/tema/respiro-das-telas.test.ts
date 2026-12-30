import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * O vão de baixo, varrido NAS TELAS.
 *
 * `respiro.test.ts` trava a conta; este trava o uso dela. A barra de abas
 * virou pílula na Rodada 7 e o espaço que ela ocupa passou de 70 para 86 px:
 * nenhuma tela precisou ser editada porque todas tiram o vão de `Tela`/
 * `Screen`, que chamam `respiroDaTela`. Este teste é o que mantém isso
 * verdadeiro — basta uma tela desenhar a própria rolagem, ou passar
 * `comBarraDeAbas={false}` por engano, para o último cartão dela terminar
 * debaixo da pílula sem que nada acuse.
 *
 * O caso que motivou a varredura: a tela "Hoje" tem TRÊS estados (conteúdo do
 * dia, tarja de "sem internet" sobre o cache, e o vazio da primeiríssima
 * abertura), e os três desenham a sua própria `Tela`. Dois deles quase nunca
 * aparecem em desenvolvimento.
 */

const RAIZ_DAS_ROTAS = join(__dirname, '..', '..', 'app');

function telasDe(...pastas: string[]): { arquivo: string; fonte: string }[] {
  return pastas.flatMap((pasta) => {
    const dir = join(RAIZ_DAS_ROTAS, pasta);
    return readdirSync(dir)
      .filter((nome) => nome.endsWith('.tsx') && nome !== '_layout.tsx')
      .map((nome) => ({
        arquivo: `${pasta}/${nome}`,
        fonte: readFileSync(join(dir, nome), 'utf8'),
      }));
  });
}

/** As telas que vivem debaixo da pílula: tudo o que está nos dois grupos de abas. */
const comPilula = telasDe('(paciente)', '(nutricionista)');
/** As telas que NÃO têm pílula nenhuma: entrada e a ficha de um paciente. */
const semPilula = telasDe('entrada', 'paciente/[id]');

describe('o vão de baixo das telas', () => {
  it('a varredura encontrou as telas (se vier vazia, o caminho mudou)', () => {
    expect(comPilula.length).toBeGreaterThanOrEqual(17);
    expect(semPilula.length).toBeGreaterThanOrEqual(10);
  });

  it('toda tela de aba usa a moldura, que é quem reserva o espaço da pílula', () => {
    for (const { arquivo, fonte } of comPilula) {
      expect(/<(Tela|Screen)\b/.test(fonte), `${arquivo} não usa Tela/Screen`).toBe(true);
    }
  });

  it('nenhuma tela de aba desliga a reserva da barra', () => {
    for (const { arquivo, fonte } of comPilula) {
      expect(
        fonte.includes('comBarraDeAbas'),
        `${arquivo} mexe na reserva da barra, e tem barra`,
      ).toBe(false);
    }
  });

  it('as telas SEM barra desligam a reserva, para não sobrar buraco', () => {
    for (const { arquivo, fonte } of semPilula) {
      if (!/<(Tela|Screen)\b/.test(fonte)) continue;
      expect(
        fonte.includes('comBarraDeAbas={false}'),
        `${arquivo} reserva espaço para uma barra que não existe`,
      ).toBe(true);
    }
  });

  it('nenhuma tela escreve o vão na mão', () => {
    // Um `paddingBottom` escrito à mão numa tela é um número que não segue a
    // pílula: foi assim que o vão ficou em 70 depois que a barra foi para 86.
    for (const { arquivo, fonte } of [...comPilula, ...semPilula]) {
      expect(fonte.includes('paddingBottom'), `${arquivo} escreve o vão na mão`).toBe(false);
    }
  });

  it('os três estados de "Hoje" passam todos pela mesma moldura', () => {
    const hoje = comPilula.find((t) => t.arquivo === '(paciente)/index.tsx');
    expect(hoje).toBeDefined();
    const fonte = hoje!.fonte;
    // Conteúdo, vazio-sem-cache e erro: cada estado tem a sua `<Tela>`, e
    // nenhum deles é um `ScrollView` solto.
    expect((fonte.match(/<Tela\b/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(fonte.includes('<ScrollView')).toBe(false);
    // A tarja de "sem internet" mora DENTRO da `Tela`, com o conteúdo do
    // cache: se virasse faixa fixa no topo, comeria a primeira dobra.
    expect(fonte.includes("t('hoje.offline'")).toBe(true);
  });
});
