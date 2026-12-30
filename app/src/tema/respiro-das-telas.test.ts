import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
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

/**
 * A varredura desce em SUBPASTA.
 *
 * Sem `recursive`, uma tela em `(paciente)/refeicao/nova.tsx` passava calada —
 * e o projeto já usa subpasta em rota. O teste parecia cobrir o grupo de abas
 * inteiro e cobria só o primeiro nível.
 */
function varrer(dir: string, rotulo: string): { arquivo: string; fonte: string }[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((nome) => nome.endsWith('.tsx') && !nome.endsWith('_layout.tsx'))
    .map((nome) => ({
      arquivo: `${rotulo}/${nome.split(sep).join('/')}`,
      fonte: readFileSync(join(dir, nome), 'utf8'),
    }));
}

/**
 * A varredura SEGUE a delegação para `src/funcionalidades/`.
 *
 * Uma tela de rota pode ser uma casca de três linhas: desde a Rodada 9 as duas
 * telas de Configurações são exatamente isso — a mesma tela, com a única
 * diferença (para onde "Sua conta" leva) resolvida em cada rota. A varredura
 * lia só o arquivo da rota e acusava "não usa Tela/Screen" numa casca que usa,
 * por delegação — e, pior, deixaria passar uma casca que delegasse para um
 * componente SEM moldura nenhuma.
 *
 * Então ela resolve um nível: todo import de `@/funcionalidades/...` que apareça
 * como elemento no JSX tem a sua fonte concatenada à da tela. Um nível basta e
 * é de propósito: seguir a cadeia inteira transformaria este teste num
 * resolvedor de módulos, e a moldura de tela, por regra do projeto, mora no
 * primeiro componente que a tela desenha.
 */
function fonteComDelegacao(fonte: string): string {
  const imports = [
    ...fonte.matchAll(/import\s*\{([^}]+)\}\s*from\s*'@\/funcionalidades\/([^']+)'/g),
  ];
  const partes: string[] = [fonte];
  for (const achado of imports) {
    const nomes = achado[1] ?? '';
    const caminho = achado[2] ?? '';
    const usados = nomes
      .split(',')
      .map((n) => n.trim().split(/\s+as\s+/).pop()!.trim())
      .filter((n) => n && new RegExp(`<${n}\\b`).test(fonte));
    if (usados.length === 0) continue;
    for (const extensao of ['.tsx', '.ts']) {
      const alvo = join(__dirname, '..', 'funcionalidades', `${caminho}${extensao}`);
      try {
        partes.push(readFileSync(alvo, 'utf8'));
        break;
      } catch {
        // Caminho que não existe com esta extensão: tenta a próxima.
      }
    }
  }
  return partes.join('\n');
}

function telasDe(
  ...pastas: string[]
): { arquivo: string; fonte: string; fonteCrua: string }[] {
  return pastas
    .flatMap((pasta) => varrer(join(RAIZ_DAS_ROTAS, pasta), pasta))
    .map(({ arquivo, fonte }) => ({
      arquivo,
      // `fonte` inclui o componente delegado: é nela que se procura a moldura.
      fonte: fonteComDelegacao(fonte),
      // `fonteCrua` é só o arquivo da rota: é nela que se procura o que a TELA
      // escreveu à mão.
      fonteCrua: fonte,
    }));
}

/** As telas que vivem debaixo da pílula: tudo o que está nos dois grupos de abas. */
const comPilula = telasDe('(paciente)', '(nutricionista)');
/** As telas que NÃO têm pílula nenhuma: entrada e a ficha de um paciente. */
const semPilula = telasDe('entrada', 'paciente/[id]');

describe('o vão de baixo das telas', () => {
  /*
    Os números são os de hoje: 17 telas de aba e 11 sem aba. São um piso de
    sanidade — se o caminho das rotas mudar, a varredura vem vazia e todos os
    outros testes deste arquivo passam sem olhar nada. Quem apagar uma tela de
    propósito baixa o número junto, conscientemente.
  */
  it('a varredura encontrou as telas (se vier vazia, o caminho mudou)', () => {
    expect(comPilula.length).toBeGreaterThanOrEqual(17);
    expect(semPilula.length).toBeGreaterThanOrEqual(11);
  });

  /**
   * A varredura desce em subpasta — conferido de verdade, não de olho.
   *
   * Enquanto nenhuma rota de aba usava subpasta, trocar `recursive` por nada
   * não fazia diferença nenhuma aqui, e a primeira tela aninhada entraria no
   * app sem ninguém conferir o vão dela. Este caso monta a situação.
   */
  it('enxerga a tela que mora em subpasta', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'respiro-'));
    try {
      mkdirSync(join(raiz, 'refeicao'), { recursive: true });
      writeFileSync(join(raiz, 'index.tsx'), '<Tela>');
      writeFileSync(join(raiz, 'refeicao', '_layout.tsx'), 'layout');
      writeFileSync(join(raiz, 'refeicao', 'nova.tsx'), 'tela solta, sem moldura');
      const achadas = varrer(raiz, '(grupo)').map((t) => t.arquivo);
      expect(achadas).toContain('(grupo)/refeicao/nova.tsx');
      expect(achadas).toContain('(grupo)/index.tsx');
      // `_layout.tsx` fica de fora em qualquer nível: layout não é tela.
      expect(achadas).not.toContain('(grupo)/refeicao/_layout.tsx');
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it('toda tela de aba usa a moldura, que é quem reserva o espaço da pílula', () => {
    for (const { arquivo, fonte } of comPilula) {
      expect(/<(Tela|Screen)\b/.test(fonte), `${arquivo} não usa Tela/Screen`).toBe(true);
    }
  });

  /**
   * A exceção, e por que ela é estreita.
   *
   * Uma tela de aba não mexe na reserva da barra: foi assim que o vão ficou
   * errado quando a pílula mudou de altura. A única dispensa é a tela que, no
   * computador, se desenha DENTRO do painel de pacientes — lá quem reserva o
   * espaço do trilho é o painel, e a moldura reservá-lo de novo abriria 240 px
   * de buraco à esquerda da ficha. A dispensa exige a palavra `Painel` no
   * arquivo: ninguém a ganha por engano.
   */
  it('nenhuma tela de aba desliga a reserva da barra (salvo dentro do painel)', () => {
    for (const { arquivo, fonte } of comPilula) {
      if (fonte.includes('PainelDePacientes')) continue;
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
    for (const { arquivo, fonteCrua } of [...comPilula, ...semPilula]) {
      expect(fonteCrua.includes('paddingBottom'), `${arquivo} escreve o vão na mão`).toBe(false);
    }
  });

  /**
   * A área segura do topo entra UMA vez.
   *
   * `<SafeAreaView>` sem `edges` reserva os quatro lados; como a moldura já
   * cuida do rodapé e do vão da pílula, o topo acabava somado duas vezes e o
   * conteúdo descia. Era o caso do ramo "sem dados" de "Hoje" — o estado que
   * quase nunca aparece em desenvolvimento, e por isso ninguém via.
   */
  it('toda tela de aba declara edges={[\'top\']} na área segura', () => {
    for (const { arquivo, fonte } of comPilula) {
      const todas = fonte.match(/<SafeAreaView[^>]*>/g) ?? [];
      for (const tag of todas) {
        expect(tag.includes("edges={['top']}"), `${arquivo}: ${tag}`).toBe(true);
      }
    }
  });

  /**
   * O cabeçalho inteiro existe em TODOS os estados da tela.
   *
   * "Hoje" montava o cabeçalho só no ramo com conteúdo: sem internet, a pessoa
   * caía numa tela de erro sem cabeçalho nenhum — sem porta para a conversa
   * (na época, um botão ali) e, hoje, sem a engrenagem, que é por onde se sai
   * da conta e se mexe na acessibilidade. O cabeçalho nasce antes do
   * `if (!dados)`, e isto trava a montagem única.
   *
   * Na Rodada 8 o botão daquele canto deixou de ser a Conversa e passou a ser
   * a engrenagem: a Conversa voltou a ser destino da barra, com o ponto de
   * mensagem nova sobre o ícone dela. O teste seguiu o botão.
   */
  it('"Hoje" monta o cabeçalho com a engrenagem antes do ramo sem dados', () => {
    const fonte = comPilula.find((t) => t.arquivo === '(paciente)/index.tsx')!.fonte;
    expect(fonte.indexOf('<BotaoDeAjustes')).toBeLessThan(fonte.indexOf('if (!dados)'));
    // Um só: o cabeçalho é montado uma vez e usado nos dois ramos.
    expect((fonte.match(/<BotaoDeAjustes/g) ?? []).length).toBe(1);
    expect((fonte.match(/\{cabecalho\}/g) ?? []).length).toBe(2);
    // E o botão de Conversa do cabeçalho não existe mais em tela nenhuma.
    expect(fonte.includes('<BotaoDeConversa')).toBe(false);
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
