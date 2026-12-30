import { useCallback, useEffect, useState } from 'react';
import { gravarGuardado, lerGuardado } from '@/estado/guardado';
import { saneiaVisao } from '@/tema';
import type {
  PreferenciaDeMovimento,
  PreferenciaDeTema,
  PreferenciaDeTransparencia,
  Visao,
} from '@/tema';

/**
 * A escolha de aparência guardada no aparelho.
 *
 * O `<ProvedorDeAparencia/>` de `src/tema/` não faz I/O de propósito (regra do
 * BOARD §1: `tema/` e `ui/` não tocam em disco). Ele recebe o valor inicial e
 * avisa a cada troca; guardar é trabalho daqui.
 *
 * **Por que a raiz espera o carregamento.** O provedor é NÃO CONTROLADO: ele
 * lê `preferenciaInicial` uma única vez, na primeira renderização. Montar
 * antes de ler o disco fixaria "sistema" para sempre e a escolha da pessoa
 * só valeria depois de fechar e abrir o app — o tipo de defeito que passa
 * despercebido em desenvolvimento, onde ninguém reabre o app.
 *
 * **O logout apaga esta chave junto com o resto** (`limparTudoDoAparelho`), e
 * isso é aceito: é uma preferência visual, não dado de saúde, e um aparelho
 * emprestado voltando ao padrão do sistema não machuca ninguém.
 */
const CHAVE = 'aparencia';

export interface Aparencia {
  tema: PreferenciaDeTema;
  movimento: PreferenciaDeMovimento;
  /** Conforto visual: `'opaco'` desliga o vidro da moldura (Rodada 5). */
  transparencia: PreferenciaDeTransparencia;
  /**
   * O leiaute no computador (Rodada 8): o do computador ou a largura de um
   * telefone. Guardada junto da aparência de propósito — é a MESMA leitura de
   * disco que a raiz já espera antes de desenhar, então a escolha vale desde o
   * primeiro pixel e ninguém vê o leiaute piscar de um para o outro.
   *
   * Ela é apagada no logout, como o resto desta chave. É uma preferência de
   * largura, não dado de saúde, e a entrada é justamente a tela em que o
   * leiaute de computador mais vale — voltar ao padrão ali não machuca
   * ninguém. Se incomodar, o conserto é uma chave fora de
   * `limparTudoDoAparelho()`, e não mudar nada aqui.
   */
  visao: Visao;
}

const PADRAO: Aparencia = {
  tema: 'sistema',
  movimento: 'sistema',
  transparencia: 'sistema',
  visao: 'computador',
};

const TEMAS: PreferenciaDeTema[] = ['sistema', 'claro', 'escuro'];
const MOVIMENTOS: PreferenciaDeMovimento[] = ['sistema', 'normal', 'reduzido'];
const TRANSPARENCIAS: PreferenciaDeTransparencia[] = ['sistema', 'opaco'];

/**
 * Até a Rodada 5 havia uma terceira opção, `'vidro'`, que na prática fazia o
 * mesmo que `'sistema'` (o código só consultava a preferência para `'opaco'`).
 * Ela saiu; quem já tinha esse valor gravado no aparelho cai em `'sistema'`,
 * que é o que ele sempre significou. Sem isto, a pessoa abriria o app com a
 * chave aparentemente em branco.
 */
const TRANSPARENCIA_APOSENTADA = 'vidro';

/** Nunca confiamos no que está em disco: arquivo editado à mão não derruba o app. */
function sanear(cru: unknown): Aparencia {
  const valor = (cru ?? {}) as Partial<Aparencia>;
  return {
    tema: TEMAS.includes(valor.tema as PreferenciaDeTema) ? (valor.tema as PreferenciaDeTema) : 'sistema',
    movimento: MOVIMENTOS.includes(valor.movimento as PreferenciaDeMovimento)
      ? (valor.movimento as PreferenciaDeMovimento)
      : 'sistema',
    transparencia:
      (valor.transparencia as string) === TRANSPARENCIA_APOSENTADA
        ? 'sistema'
        : TRANSPARENCIAS.includes(valor.transparencia as PreferenciaDeTransparencia)
          ? (valor.transparencia as PreferenciaDeTransparencia)
          : 'sistema',
    visao: saneiaVisao(valor.visao),
  };
}

export function useAparenciaGuardada(): {
  carregada: boolean;
  aparencia: Aparencia;
  guardarTema: (valor: PreferenciaDeTema) => void;
  guardarMovimento: (valor: PreferenciaDeMovimento) => void;
  guardarTransparencia: (valor: PreferenciaDeTransparencia) => void;
  guardarVisao: (valor: Visao) => void;
} {
  const [carregada, setCarregada] = useState(false);
  const [aparencia, setAparencia] = useState<Aparencia>(PADRAO);

  useEffect(() => {
    let vivo = true;
    void lerGuardado<unknown>(CHAVE).then((cru) => {
      if (!vivo) return;
      if (cru) setAparencia(sanear(cru));
      setCarregada(true);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const guardar = useCallback((proxima: Aparencia) => {
    setAparencia(proxima);
    void gravarGuardado(CHAVE, proxima);
  }, []);

  return {
    carregada,
    aparencia,
    guardarTema: useCallback(
      (tema: PreferenciaDeTema) => guardar({ ...aparencia, tema }),
      [aparencia, guardar],
    ),
    guardarMovimento: useCallback(
      (movimento: PreferenciaDeMovimento) => guardar({ ...aparencia, movimento }),
      [aparencia, guardar],
    ),
    guardarTransparencia: useCallback(
      (transparencia: PreferenciaDeTransparencia) => guardar({ ...aparencia, transparencia }),
      [aparencia, guardar],
    ),
    guardarVisao: useCallback((visao: Visao) => guardar({ ...aparencia, visao }), [
      aparencia,
      guardar,
    ]),
  };
}
