import { describe, expect, it } from 'vitest';
import { decidirContagem } from './contagem';

const base = {
  ativo: true,
  temToken: true,
  aberturaTerminou: true,
  rotaEmFoco: 'index',
  rotaDaConversa: 'conversa',
  ultimaRotaContada: null as string | null,
};

describe('decidirContagem', () => {
  it('conta quando há destino Conversa e a abertura já terminou', () => {
    expect(decidirContagem(base)).toBe('contar');
  });

  /**
   * A promessa do desempenho: o contador do ponto NÃO entra no caminho da
   * abertura. Ele depende do leiaute, que é a primeira coisa a montar — e foi
   * por isso que este teste existe antes do código que o usa.
   */
  it('não busca nada antes de a abertura terminar, em nenhuma combinação', () => {
    for (const rotaEmFoco of ['index', 'plano', 'conversa', null]) {
      for (const ultimaRotaContada of [null, 'index']) {
        expect(
          decidirContagem({ ...base, aberturaTerminou: false, rotaEmFoco, ultimaRotaContada }),
        ).toBe('esperando-abertura');
      }
    }
  });

  /**
   * Com `messages_enabled` desligada o destino não existe no app e a rota
   * responde 403 no servidor. O app nem pergunta.
   */
  it('com as mensagens desligadas não se busca nada', () => {
    expect(decidirContagem({ ...base, ativo: false })).toBe('desligado');
    // Nem mesmo depois da abertura, e nem na própria rota da conversa.
    expect(decidirContagem({ ...base, ativo: false, rotaEmFoco: 'conversa' })).toBe('desligado');
  });

  it('sem token não se busca nada', () => {
    expect(decidirContagem({ ...base, temToken: false })).toBe('desligado');
  });

  it('dentro da Conversa o ponto apaga sem perguntar ao servidor', () => {
    expect(decidirContagem({ ...base, rotaEmFoco: 'conversa' })).toBe('lendo');
  });

  it('não repete o pedido enquanto a rota em foco for a mesma', () => {
    expect(decidirContagem({ ...base, rotaEmFoco: 'plano', ultimaRotaContada: 'plano' })).toBe(
      'ja-contado',
    );
  });

  it('sair da Conversa reconta: é assim que o ponto some sozinho', () => {
    expect(decidirContagem({ ...base, rotaEmFoco: 'index', ultimaRotaContada: 'conversa' })).toBe(
      'contar',
    );
  });
});
