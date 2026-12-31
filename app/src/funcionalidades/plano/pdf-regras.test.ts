/**
 * As decisões puras do seletor de PDF. O seletor em si (que abre a gaveta do
 * sistema) é teste manual — ver `docs/ROTEIRO_DE_TESTE.md`.
 */
import { describe, expect, it } from 'vitest';
import { nomeCurto, pareceSerPdf, semCabecalhoDeDados } from './pdf-regras';

describe('pareceSerPdf', () => {
  it('aceita pelo tipo declarado', () => {
    expect(pareceSerPdf('plano', 'application/pdf')).toBe(true);
  });

  it('aceita pela extensão quando o seletor não diz o tipo', () => {
    // Acontece em gerenciador de arquivos de Android: `mimeType` vem vazio.
    expect(pareceSerPdf('Plano Alimentar.PDF')).toBe(true);
  });

  it('recusa o que não é PDF, para a pessoa saber antes de esperar o envio', () => {
    expect(pareceSerPdf('foto.jpg', 'image/jpeg')).toBe(false);
    expect(pareceSerPdf('plano.docx')).toBe(false);
  });
});

describe('nomeCurto', () => {
  it('deixa o nome como está quando cabe', () => {
    expect(nomeCurto(' plano.pdf ')).toBe('plano.pdf');
  });

  it('corta o nome gigante, que a API recusa em 160', () => {
    const curto = nomeCurto(`${'a'.repeat(300)}.pdf`);
    expect(curto.length).toBeLessThanOrEqual(160);
    expect(curto.endsWith('.pdf')).toBe(true);
  });

  it('nome vazio vira um nome, e não um 400 do servidor', () => {
    expect(nomeCurto('   ')).toBe('plano.pdf');
  });
});

describe('semCabecalhoDeDados', () => {
  it('tira o prefixo que o navegador põe', () => {
    expect(semCabecalhoDeDados('data:application/pdf;base64,JVBERi0x')).toBe('JVBERi0x');
  });

  it('não mexe no base64 puro do celular', () => {
    expect(semCabecalhoDeDados('JVBERi0x')).toBe('JVBERi0x');
  });
});
