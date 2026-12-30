/**
 * "Este plano é mesmo desta pessoa?" — a comparação de nomes da importação.
 *
 * **Por que isto existe.** O layout do PDF é sempre o mesmo, mas o arquivo
 * pode vir de qualquer consultório: outro logotipo, outro nutricionista, outro
 * paciente no cabeçalho. O exemplo real traz "Daniel Braga Pereira, 25 anos"
 * no topo. O erro mais provável do mundo real não é o leitor trocar 100 g por
 * 1000 g — é a nutricionista ter dois PDFs de nomes parecidos na pasta de
 * downloads e importar o errado na ficha errada. **Plano trocado é comida
 * errada.**
 *
 * **O que esta função faz, e o que ela NÃO faz.** Ela classifica a relação
 * entre o nome que o arquivo declara e o nome do paciente em quem se está
 * importando. Ela **não decide nada**: não bloqueia, não cancela, não corrige.
 * Pode ser apelido, nome de casada, nome social, abreviação, ou a pessoa pode
 * ter mudado de nutricionista e trazido o plano antigo. Quem decide é a
 * profissional — o app avisa alto e sai da frente.
 *
 * Três resultados, e a razão de serem três:
 *
 *  - `igual` — os nomes batem depois de normalizar. Nada a dizer; a conferência
 *    vira uma linha discreta de confirmação.
 *  - `parecido` — compartilham o primeiro nome **ou** o último, mas não os
 *    dois. É o caso de "Maria Silva" × "Maria Silva Costa", e também o de dois
 *    irmãos. Merece um aviso, não um susto.
 *  - `diferente` — não compartilham nada. É o caso do PDF errado, e é onde o
 *    aviso é forte.
 *
 * Sem React: é comparação de texto, a coisa mais testável que existe.
 */

/** O quanto o nome do arquivo e o do paciente se parecem. */
export type RelacaoDeNomes = 'igual' | 'parecido' | 'diferente';

/**
 * Tira acento, caixa, pontuação e partículas ("de", "da", "dos", "e").
 *
 * As partículas saem porque são ruído de comparação em português: "Daniel
 * Braga de Pereira" e "Daniel Braga Pereira" são a mesma pessoa, e manter o
 * "de" faria o último nome virar "de".
 */
const PARTICULAS = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'del', 'di']);

export function pedacosDoNome(nome: string): string[] {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((pedaco) => pedaco.length > 0 && !PARTICULAS.has(pedaco));
}

/**
 * Compara o nome declarado no arquivo com o do paciente de destino.
 *
 * Nome vazio de qualquer um dos lados devolve `igual`: sem dado para comparar,
 * inventar um alarme seria pior do que calar — a tela ainda mostra os dois
 * nomes, e a pessoa lê.
 */
export function compararNomes(noArquivo: string, doPaciente: string): RelacaoDeNomes {
  const a = pedacosDoNome(noArquivo);
  const b = pedacosDoNome(doPaciente);
  if (a.length === 0 || b.length === 0) return 'igual';

  const mesmoPrimeiro = a[0] === b[0];
  const mesmoUltimo = a[a.length - 1] === b[b.length - 1];

  // Nome por nome, na ordem, ignorando o que um tem a mais: "Maria Silva" é
  // igual a "Maria Silva" mesmo que um dos cadastros tenha o nome do meio.
  if (mesmoPrimeiro && mesmoUltimo) {
    const menor = Math.min(a.length, b.length);
    const todosBatem = a.slice(0, menor).every((pedaco, i) => pedaco === b[i]);
    return todosBatem || a.length !== b.length ? 'igual' : 'parecido';
  }

  if (mesmoPrimeiro || mesmoUltimo) return 'parecido';

  // Último recurso: algum nome em comum em qualquer posição ("Ana Costa" ×
  // "Ana Maria Costa Lima" já caiu no caso de cima; este pega inversões).
  const emComum = a.filter((pedaco) => b.includes(pedaco));
  return emComum.length > 0 ? 'parecido' : 'diferente';
}
