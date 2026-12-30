import { describe, expect, it } from 'vitest';
import { ptBR } from '@/i18n/pt-BR';
import { ACOES, motivoEmPalavras, type ItemDeAtencao } from './resumo';

const item = (parcial: Partial<ItemDeAtencao>): ItemDeAtencao => ({
  patientId: 1,
  name: 'Mariana',
  reason: 'sem_registro',
  action: 'abrir_conversa',
  ...parcial,
});

/** Todos os textos da tela do resumo, como o profissional os lê. */
const TEXTOS = (): string[] => Object.values(ptBR.resumoDaCarteira);

describe('os textos do resumo da carteira', () => {
  it('nenhum é de ranking, nota ou comparação entre pacientes', () => {
    // O risco ético desta spec: uma lista ordenada de pacientes é um placar a
    // um passo de distância. Este teste é o passo que não se dá.
    const proibido =
      /\b(ranking|r[áa]nking|placar|top \d|melhor(es)?|pior(es)?|pontua[çc][ãa]o|pontos|nota|pr[êe]mio|posi[çc][ãa]o|classifica|desempenho|produtividade)\b/i;
    for (const texto of TEXTOS()) {
      expect(texto, texto).not.toMatch(proibido);
    }
  });

  it('nenhum culpa o profissional nem o paciente', () => {
    const proibido = /\b(culpa|falhou|fracass|voc[êe] deveria|preguiç|desleix|abandonou)\b/i;
    for (const texto of TEXTOS()) {
      expect(texto, texto).not.toMatch(proibido);
    }
  });

  it('o cabeçalho diz, em palavras, que a lista é de cuidado', () => {
    expect(ptBR.resumoDaCarteira.subtitulo).toContain('precisa de você');
  });

  it('cada motivo vira uma frase, com os dias quando houver', () => {
    expect(motivoEmPalavras(item({ reasonDays: 4 }))).toBe('4 dias sem registrar');
    expect(motivoEmPalavras(item({ reasonDays: 1 }))).toBe('1 dia sem registrar');
    expect(motivoEmPalavras(item({ reasonDays: undefined }))).toBe('sem registrar nesta semana');
    expect(motivoEmPalavras(item({ reason: 'nunca_registrou' }))).toBe('ainda não registrou nada');
    expect(motivoEmPalavras(item({ reason: 'sem_retorno_seu' }))).toContain('retorno seu');
    expect(motivoEmPalavras(item({ reason: 'so_emoji' }))).toContain('emoji');
    expect(motivoEmPalavras(item({ reason: 'aderencia_caiu' }))).toContain('plano');
  });

  it('toda ação tem rótulo e destino dentro da ficha do paciente', () => {
    for (const acao of Object.values(ACOES)) {
      expect(acao.destino(7).startsWith('/paciente/7')).toBe(true);
    }
  });

  it('o bloco "indo bem" existe, para gerar contato positivo', () => {
    expect(ptBR.resumoDaCarteira.indoBem).toBe('Indo bem');
    expect(ptBR.resumoDaCarteira.indoBemAjuda.length).toBeGreaterThan(10);
  });
});
