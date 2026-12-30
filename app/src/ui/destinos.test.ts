import { describe, expect, it } from 'vitest';
import { destinoAtivo, type DestinoDeAba } from './destinos';

const destinos: DestinoDeAba[] = [
  { rota: 'index', rotulo: 'Hoje', icone: 'today-outline', iconeAtivo: 'today' },
  { rota: 'plano', rotulo: 'Plano', icone: 'restaurant-outline', iconeAtivo: 'restaurant' },
  {
    rota: 'progresso',
    rotulo: 'Progresso',
    icone: 'trending-up-outline',
    iconeAtivo: 'trending-up',
    tambem: ['diario'],
  },
  { rota: 'perfil', rotulo: 'Perfil', icone: 'person-outline', iconeAtivo: 'person' },
];

describe('destinoAtivo', () => {
  it('acende o destino da rota em foco', () => {
    expect(destinoAtivo(destinos, 'plano')?.rota).toBe('plano');
  });

  it('o Diário acende o item do Progresso: é a mesma casa', () => {
    expect(destinoAtivo(destinos, 'diario')?.rota).toBe('progresso');
  });

  it('tela de dentro, aberta por botão, não acende item nenhum', () => {
    for (const rota of ['registrar', 'analisar-foto', 'medidas', 'lembretes', 'triagem']) {
      expect(destinoAtivo(destinos, rota)).toBeNull();
    }
  });

  it('a Conversa saiu da barra: estando nela, nenhum item mente dizendo onde a pessoa está', () => {
    expect(destinoAtivo(destinos, 'conversa')).toBeNull();
  });
});
