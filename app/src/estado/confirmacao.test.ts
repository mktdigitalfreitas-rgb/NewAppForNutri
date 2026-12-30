import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  aplicarConfirmacao,
  decidirConfirmacao,
  sairDaSessao,
  type DesfechoDaConfirmacao,
  type EfeitosDaSessao,
} from './confirmacao';
import { controleDeVigencia } from './vigencia';
import type { Usuario } from '@/api/tipos';

/**
 * As duas correções de segurança da abertura, agora com teste que MORDE.
 *
 * O fiscal apagou três coisas de `sessao.tsx` e os 181 testes passaram nas
 * três. Estes testes existem para que isso não se repita: cada bloco abaixo
 * nomeia o mutante que ele mata, e os três foram conferidos apagando o
 * conserto e vendo o teste ficar vermelho.
 *
 *  - **M1** — a guarda `if (!entrada.aindaVale()) return { tipo: 'ignorar' }`
 *    de `decidirConfirmacao` (conserto R4-1).
 *  - **M2** — o `await efeitos.esvaziarAparelho()` do ramo 401 de
 *    `aplicarConfirmacao` (conserto R4-2).
 *  - **M3** — `anotarSaida()` e `esvaziarAparelho()` de `sairDaSessao`.
 */

const PESSOA: Usuario = {
  id: 7,
  role: 'patient',
  name: 'Ana Paula',
  email: 'ana@exemplo.com',
  mustChangePassword: false,
};

const RESPOSTA: DesfechoDaConfirmacao = {
  tipo: 'resposta',
  resposta: { user: PESSOA, nextStep: 'home' },
};

function efeitosDublê(): EfeitosDaSessao & { ordem: string[] } {
  const ordem: string[] = [];
  return {
    ordem,
    anotarSaida: vi.fn(() => void ordem.push('anotarSaida')),
    esvaziarAparelho: vi.fn(async () => void ordem.push('esvaziarAparelho')),
    guardarToken: vi.fn(async () => void ordem.push('guardarToken')),
    apagarIdentidade: vi.fn(async () => void ordem.push('apagarIdentidade')),
    anotarIdentidade: vi.fn(async () => void ordem.push('anotarIdentidade')),
    mostrarSessao: vi.fn(() => void ordem.push('mostrarSessao')),
    mostrarToken: vi.fn(() => void ordem.push('mostrarToken')),
    limparSessao: vi.fn(() => void ordem.push('limparSessao')),
    marcar: vi.fn(() => void ordem.push('marcar')),
  };
}

describe('decidirConfirmacao', () => {
  it('aplica a confirmação que chega com a sessão ainda de pé', () => {
    const acao = decidirConfirmacao({
      desfecho: RESPOSTA,
      aindaVale: () => true,
      jaMostrando: true,
      token: 'tok',
    });
    expect(acao).toEqual({
      tipo: 'aplicar',
      token: 'tok',
      usuario: PESSOA,
      dados: { ficha: null, proximoPasso: 'home' },
    });
  });

  /** M1: sem a guarda, isto vira `aplicar` e o teste fica vermelho. */
  it('IGNORA a resposta que chega depois de a pessoa SAIR (R4-1)', () => {
    const vigencia = controleDeVigencia();
    // A tela apareceu em 400 ms pelo disco, a pessoa tocou em "Sair" aos 2 s,
    // e aos 8 s o `/auth/me` da abertura respondeu 200 com o dono anterior.
    vigencia.anotarSaida();
    const acao = decidirConfirmacao({
      desfecho: RESPOSTA,
      aindaVale: vigencia.aindaVale,
      jaMostrando: true,
      token: 'tok',
    });
    expect(acao).toEqual({ tipo: 'ignorar' });
  });

  it('IGNORA também quando o provedor já saiu da árvore', () => {
    const vigencia = controleDeVigencia();
    vigencia.desmontou();
    expect(
      decidirConfirmacao({
        desfecho: RESPOSTA,
        aindaVale: vigencia.aindaVale,
        jaMostrando: false,
        token: 'tok',
      }),
    ).toEqual({ tipo: 'ignorar' });
  });

  /**
   * A vigência é consultada no INSTANTE da decisão, não antes do `await`.
   *
   * Este é o jeito de o defeito voltar sem ninguém ver: ler `aindaVale()` ao
   * montar a entrada, do lado de fora, e passar o `boolean`. Por isso o
   * parâmetro é uma função — aqui ela só passa a devolver `false` depois de a
   * entrada já estar montada, como acontece de verdade.
   */
  it('lê a vigência na hora de decidir, não na hora de pedir', () => {
    const vigencia = controleDeVigencia();
    const entrada = {
      desfecho: RESPOSTA,
      aindaVale: vigencia.aindaVale,
      jaMostrando: true,
      token: 'tok',
    };
    vigencia.anotarSaida(); // o "Sair" acontece DEPOIS de o pedido sair
    expect(decidirConfirmacao(entrada)).toEqual({ tipo: 'ignorar' });
  });

  it('401 derruba a sessão, mesmo que a pessoa já tenha saído', () => {
    for (const aindaVale of [() => true, () => false]) {
      expect(
        decidirConfirmacao({
          desfecho: { tipo: 'erro', sessaoExpirou: true },
          aindaVale,
          jaMostrando: true,
          token: 'tok',
        }),
      ).toEqual({ tipo: 'derrubarSessao' });
    }
  });

  it('sem internet, a sessão guardada continua valendo', () => {
    expect(
      decidirConfirmacao({
        desfecho: { tipo: 'erro', sessaoExpirou: false },
        aindaVale: () => true,
        jaMostrando: true,
        token: 'tok',
      }),
    ).toEqual({ tipo: 'seguirComGuardado', token: 'tok', mostrar: false });
  });

  it('sem internet e sem tela ainda, libera a tela com o token do disco', () => {
    expect(
      decidirConfirmacao({
        desfecho: { tipo: 'erro', sessaoExpirou: false },
        aindaVale: () => true,
        jaMostrando: false,
        token: 'tok',
      }),
    ).toEqual({ tipo: 'seguirComGuardado', token: 'tok', mostrar: true });
  });

  it('sem internet, quem saiu não volta a ver a tela liberada', () => {
    expect(
      decidirConfirmacao({
        desfecho: { tipo: 'erro', sessaoExpirou: false },
        aindaVale: () => false,
        jaMostrando: false,
        token: 'tok',
      }),
    ).toEqual({ tipo: 'seguirComGuardado', token: 'tok', mostrar: false });
  });
});

describe('aplicarConfirmacao', () => {
  it('a ação de ignorar não toca em NADA (R4-1)', async () => {
    const efeitos = efeitosDublê();
    await aplicarConfirmacao({ tipo: 'ignorar' }, efeitos);
    expect(efeitos.ordem).toEqual([]);
  });

  it('a confirmação válida põe a sessão na tela e regrava a identidade', async () => {
    const efeitos = efeitosDublê();
    await aplicarConfirmacao(
      { tipo: 'aplicar', token: 'tok', usuario: PESSOA, dados: { ficha: null, proximoPasso: null } },
      efeitos,
    );
    expect(efeitos.mostrarSessao).toHaveBeenCalledWith('tok', PESSOA, {
      ficha: null,
      proximoPasso: null,
    });
    expect(efeitos.anotarIdentidade).toHaveBeenCalledOnce();
    expect(efeitos.esvaziarAparelho).not.toHaveBeenCalled();
  });

  /** M2: sem o `esvaziarAparelho` do ramo 401, isto fica vermelho. */
  it('401 ESVAZIA o aparelho antes de zerar a sessão (R4-2)', async () => {
    const efeitos = efeitosDublê();
    await aplicarConfirmacao({ tipo: 'derrubarSessao' }, efeitos);
    expect(efeitos.esvaziarAparelho).toHaveBeenCalledOnce();
    expect(efeitos.guardarToken).toHaveBeenCalledWith(null);
    expect(efeitos.apagarIdentidade).toHaveBeenCalledOnce();
    expect(efeitos.limparSessao).toHaveBeenCalledOnce();
    // A ordem é parte do conserto: lembretes e cache saem ANTES de a sessão
    // sumir da tela, porque depois disso a tela já pode ter desmontado.
    expect(efeitos.ordem).toEqual([
      'anotarSaida',
      'esvaziarAparelho',
      'guardarToken',
      'apagarIdentidade',
      'limparSessao',
      'marcar',
    ]);
  });

  it('401 anota a saída: nada em viagem volta a valer depois dele', async () => {
    const efeitos = efeitosDublê();
    await aplicarConfirmacao({ tipo: 'derrubarSessao' }, efeitos);
    expect(efeitos.anotarSaida).toHaveBeenCalledOnce();
  });

  it('sem internet, o token guardado não é apagado', async () => {
    const efeitos = efeitosDublê();
    await aplicarConfirmacao({ tipo: 'seguirComGuardado', token: 'tok-guardado', mostrar: true }, efeitos);
    expect(efeitos.mostrarToken).toHaveBeenCalledWith('tok-guardado');
    expect(efeitos.guardarToken).not.toHaveBeenCalled();
    expect(efeitos.esvaziarAparelho).not.toHaveBeenCalled();
  });
});

describe('sairDaSessao', () => {
  /** M3: apagar qualquer uma das duas primeiras linhas deixa isto vermelho. */
  it('anota a saída, esvazia o aparelho e só então zera a sessão', async () => {
    const ordem: string[] = [];
    const anotarSaida = vi.fn(() => void ordem.push('anotarSaida'));
    const esvaziarAparelho = vi.fn(async () => void ordem.push('esvaziarAparelho'));
    const limparTudo = vi.fn(async () => void ordem.push('limparTudo'));

    await sairDaSessao({ anotarSaida, esvaziarAparelho, limparTudo });

    expect(anotarSaida).toHaveBeenCalledOnce();
    expect(esvaziarAparelho).toHaveBeenCalledOnce();
    expect(limparTudo).toHaveBeenCalledOnce();
    expect(ordem).toEqual(['anotarSaida', 'esvaziarAparelho', 'limparTudo']);
  });

  it('a saída já vale para a confirmação que ainda está em viagem', async () => {
    const vigencia = controleDeVigencia();
    await sairDaSessao({
      anotarSaida: vigencia.anotarSaida,
      esvaziarAparelho: async () => {},
      limparTudo: async () => {},
    });
    // É esta a ligação entre "Sair" e o R4-1: depois do logout, a decisão
    // sobre a resposta em viagem só pode ser "ignorar".
    expect(vigencia.aindaVale()).toBe(false);
    expect(
      decidirConfirmacao({
        desfecho: RESPOSTA,
        aindaVale: vigencia.aindaVale,
        jaMostrando: true,
        token: 'tok',
      }),
    ).toEqual({ tipo: 'ignorar' });
  });
});

/**
 * O fio entre o provedor e a regra.
 *
 * Os testes acima só valem enquanto `sessao.tsx` DELEGAR. Se amanhã alguém
 * reescrever a decisão dentro do `useEffect` — que é de onde ela veio —, os
 * mutantes voltam a sobreviver sem que nada acuse. Esta varredura é barata e
 * é o único jeito de amarrar as duas pontas sem montar React aqui.
 */
describe('o provedor de sessão delega a decisão', () => {
  const fonte = readFileSync(join(__dirname, 'sessao.tsx'), 'utf8');

  it('usa decidirConfirmacao e aplicarConfirmacao na abertura', () => {
    expect(fonte).toContain('decidirConfirmacao(');
    expect(fonte).toContain('aplicarConfirmacao(');
  });

  it('usa sairDaSessao no "Sair"', () => {
    expect(fonte).toContain('sairDaSessao(');
  });

  it('passa a vigência como função, para ser lida depois do await', () => {
    // `aindaVale: vigencia.current.aindaVale()` — com os parênteses — leria
    // antes do `await` e traria o defeito R4-1 de volta.
    expect(/aindaVale:\s*(\(\)\s*=>\s*)?vigencia\.current\.aindaVale\b/.test(fonte)).toBe(true);
    expect(/aindaVale:\s*vigencia\.current\.aindaVale\(\)/.test(fonte)).toBe(false);
  });
});
