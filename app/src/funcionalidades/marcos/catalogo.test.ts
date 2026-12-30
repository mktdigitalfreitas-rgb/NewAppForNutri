import { describe, expect, it } from 'vitest';
import { t } from '@/i18n';
import { TEXTOS_DE_MARCO, textoDoMarco } from './catalogo';

/**
 * Este teste não é sobre código: é sobre a ÉTICA dos textos (spec 04).
 *
 * Ele existe para falhar no dia em que alguém — pessoa ou modelo — escrever
 * "não perca sua sequência" num app de nutrição. A função inteira foi
 * desenhada para ser o oposto disso.
 */
const TODOS_OS_TEXTOS = (): string[] =>
  Object.values(TEXTOS_DE_MARCO)
    .flatMap((marco) => [t(marco.titulo), t(marco.proximo)])
    .concat([t('marcos.noSeuRitmo'), t('marcos.tituloDaFaixa'), t('marcos.aCaminho')]);

describe('os textos dos marcos', () => {
  it('nenhum fala em perder, acabar, zerar ou manter sequência', () => {
    const proibido =
      /\b(perde|perdeu|perder|perca|zera|zerou|acabar|acaba|expira|sequ[êe]ncia|corrente|streak|n[ãa]o deixe|[úu]ltima chance|hoje ainda|antes que)\b/i;
    for (const texto of TODOS_OS_TEXTOS()) {
      expect(texto, texto).not.toMatch(proibido);
    }
  });

  it('nenhum compara, premia ou classifica', () => {
    const proibido =
      /\b(melhor|pior|recorde|r[áa]nking|ranking|top|n[íi]vel|pontos?|pontua[çc][ãa]o|moeda|troféu|trof[ée]u|primeiro lugar|outros pacientes)\b/i;
    for (const texto of TODOS_OS_TEXTOS()) {
      expect(texto, texto).not.toMatch(proibido);
    }
  });

  it('nenhum contém caloria, quilo ou qualquer resultado corporal', () => {
    const proibido = /\b(kcal|caloria|calorias|kg|quilo|quilos|gordura|emagre|magr|peso ideal)\b/i;
    for (const texto of TODOS_OS_TEXTOS()) {
      expect(texto, texto).not.toMatch(proibido);
    }
  });

  it('o marco de peso é sobre registrar, não sobre o valor', () => {
    expect(t('marcos.primeiroPeso')).toBe('Primeiro peso registrado.');
  });

  it('todo marco do catálogo tem texto, e um código desconhecido não quebra', () => {
    for (const codigo of Object.keys(TEXTOS_DE_MARCO)) {
      expect(textoDoMarco(codigo)).not.toBeNull();
      expect(t(TEXTOS_DE_MARCO[codigo]!.titulo).length).toBeGreaterThan(0);
    }
    expect(textoDoMarco('marco_que_nao_existe')).toBeNull();
  });

  it('os códigos do app são os mesmos que a API concede', () => {
    // Se a API ganhar um marco novo e ninguém escrever o texto, este teste
    // avisa antes de a tela mostrar um código cru ao paciente.
    expect(Object.keys(TEXTOS_DE_MARCO).sort()).toEqual([
      'primeira_refeicao',
      'primeira_semana',
      'primeiro_peso',
      'refeicoes_10',
      'refeicoes_100',
      'refeicoes_30',
      'refeicoes_60',
      'semanas_4',
    ]);
  });
});
