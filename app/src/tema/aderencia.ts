import type { EstadoDeAderencia } from '@/api/tipos';
import type { Cores } from './cores';

/**
 * Cor, rótulo e explicação de cada estado de aderência.
 *
 * Duas escolhas que não são estéticas, e que a direção visual nova NÃO muda:
 *
 *  1. Cada estado tem cor E rótulo. Cor sozinha não serve: cerca de uma em cada
 *     doze pessoas com olhos masculinos não distingue verde de vermelho, e esta
 *     é a informação central da tela.
 *  2. `no_data` é CINZA, não vermelho. "Não sei" não é "não fez", e pintar o dia
 *     de vermelho diria ao paciente que ele falhou num dia em que ele apenas
 *     não registrou.
 *
 * `missed` usa `alerta` porque aqui o vermelho descreve o plano, não acusa a
 * pessoa, e vem sempre com a palavra "Fora do plano" ao lado. É a única exceção
 * à regra de reservar `alerta` para erro de sistema (ver DESIGN.md).
 */
export function aparenciaDaAderencia(
  estado: EstadoDeAderencia,
  cores: Cores,
): { cor: string; fundo: string; rotulo: string; explicacao: string } {
  switch (estado) {
    case 'full':
      return {
        cor: cores.sucesso,
        fundo: cores.sucessoFraco,
        rotulo: 'Em dia',
        explicacao: 'Você cumpriu o plano.',
      };
    case 'partial':
      return {
        cor: cores.aviso,
        fundo: cores.avisoFraco,
        rotulo: 'Em parte',
        explicacao: 'Você cumpriu parte do plano.',
      };
    case 'missed':
      return {
        cor: cores.alerta,
        fundo: cores.alertaFraco,
        rotulo: 'Fora do plano',
        explicacao: 'O dia ficou longe do combinado.',
      };
    case 'no_data':
      return {
        cor: cores.textoApagado,
        fundo: cores.neutroFraco,
        rotulo: 'Sem registro',
        // Esta frase é a decisão de produto escrita na tela.
        explicacao: 'Não há registro deste dia — o que não quer dizer que você não cumpriu.',
      };
  }
}

/*
  `corDeIcone` morava aqui e saiu na Rodada 7.

  Ela normalizava o `ColorValue` que o navegador de abas entregava ao ícone de
  cada aba. A pílula desenha os próprios ícones e escolhe a própria cor
  (`principal` no ativo, `textoFraco` nos outros), então o navegador não
  entrega cor nenhuma a ninguém, e a função ficou sem um único chamador.
  Função sem chamador é peso morto que a próxima pessoa lê achando que vale.
*/
