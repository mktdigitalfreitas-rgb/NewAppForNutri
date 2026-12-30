/**
 * O cabeçalho do documento — que é INFORMAÇÃO DE CONFERÊNCIA, e nada mais.
 *
 * ===========================================================================
 * A regra que este arquivo existe para cumprir
 * ===========================================================================
 *
 * **Nada daqui pode tocar o cadastro do paciente.** O PDF traz o nome, a
 * idade e às vezes a foto de OUTRA pessoa: a pessoa para quem aquele plano
 * foi escrito. Se a nutricionista importar o arquivo errado na ficha da
 * Helena — e esse é o erro mais provável do mundo real, porque os arquivos
 * se chamam todos "plano.pdf" —, nada do cabeçalho pode sobrescrever nome,
 * idade ou qualquer outro campo da Helena.
 *
 * O que se faz com estes dados é UMA coisa só: mostrá-los na tela de
 * revisão, com a frase "este PDF diz ser de Fulano, 25 anos", para a pessoa
 * perceber que pegou o arquivo errado antes de aprovar. Plano trocado é
 * comida errada.
 *
 * Pelo mesmo motivo, o nutricionista que assina o PDF **não** vira o
 * "nutricionista responsável" do perfil. Esse campo é quem cadastrou o
 * paciente no aplicativo; o do documento é a autoria do documento, guardada
 * à parte e com outro nome (`profissional`).
 *
 * ===========================================================================
 * Nada aqui é âncora de marca
 * ===========================================================================
 *
 * Não há lista de consultórios, nem logotipo, nem posição fixa. O que se
 * reconhece é forma: um e-mail tem arroba, um telefone tem dígitos em grupo,
 * "IDADE 34 anos" é a palavra idade seguida de número. O nome do paciente é
 * procurado logo abaixo de um RÓTULO ("informações do cliente", "dados do
 * paciente"), que é a convenção do formato, e não o nome de ninguém.
 */
import type { Linha } from './colunas.js';

export interface CabecalhoDoDocumento {
  /** De quem o PDF diz ser. Nunca escreve no cadastro. */
  pacienteNoDocumento: string | null;
  /** A idade declarada no PDF, em anos. Nunca escreve no cadastro. */
  idadeNoDocumento: number | null;
  /** Quem assina o documento. NÃO é o "nutricionista responsável" do perfil. */
  profissional: string | null;
  /** Marca do consultório, quando dá para isolar. Só para mostrar. */
  consultorio: string | null;
  /** Contatos achados no topo, sem interpretação. */
  contatos: string[];
  /** Tudo que foi lido como cabeçalho, cru, para quem quiser conferir. */
  linhas: string[];
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const TELEFONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4}/;
const IDADE = /\bidade\b[^0-9]{0,8}(\d{1,3})\s*anos?/i;
const IDADE_SOLTA = /^(\d{1,3})\s*anos?$/i;

const ROTULO_DE_PACIENTE =
  /^(informa[çc][õo]es|dados|ficha)\s+(do|da|de)\s+(cliente|paciente|aluno)/i;
const ROTULO_DE_PROFISSIONAL = /^(dr|dra|nutricionista|nutri)\b[.\s]/i;

/** Parece nome de pessoa: duas a seis palavras, inicial maiúscula, sem dígito. */
function pareceNome(texto: string): boolean {
  const limpo = texto.trim();
  if (limpo.length < 5 || limpo.length > 70) return false;
  if (/\d/.test(limpo)) return false;
  if (EMAIL.test(limpo)) return false;
  const palavras = limpo.split(/\s+/);
  if (palavras.length < 2 || palavras.length > 6) return false;
  // Caixa alta inteira é marca ("CLÍNICA RAIZ"), não nome de pessoa escrito.
  if (limpo === limpo.toUpperCase()) return false;
  return palavras.every((palavra) => /^[A-ZÀ-Þ]/.test(palavra) || palavra.length <= 3);
}

export function lerCabecalho(linhas: Linha[]): CabecalhoDoDocumento {
  const textos = linhas.map((linha) => linha.texto.trim()).filter((t) => t.length > 0);

  let pacienteNoDocumento: string | null = null;
  let idadeNoDocumento: number | null = null;
  let profissional: string | null = null;
  let consultorio: string | null = null;
  const contatos: string[] = [];

  for (let i = 0; i < textos.length; i += 1) {
    const texto = textos[i]!;

    const idade = IDADE.exec(texto);
    if (idade && idadeNoDocumento === null) idadeNoDocumento = Number(idade[1]);
    const idadeSolta = IDADE_SOLTA.exec(texto);
    if (idadeSolta && idadeNoDocumento === null) idadeNoDocumento = Number(idadeSolta[1]);

    const email = EMAIL.exec(texto);
    if (email) contatos.push(email[0]);
    else {
      const telefone = TELEFONE.exec(texto);
      // Só conta como telefone se a linha for praticamente só ele — senão
      // "100 gramas 2024" vira telefone.
      if (telefone && telefone[0].replace(/\D/g, '').length >= 10 && texto.length <= 24) {
        contatos.push(texto);
      }
    }

    if (ROTULO_DE_PROFISSIONAL.test(texto) && !profissional) {
      profissional = texto.replace(/\s+/g, ' ').trim();
    }

    if (ROTULO_DE_PACIENTE.test(texto)) {
      // O nome vem logo abaixo do rótulo — é a convenção do formato.
      for (let j = i + 1; j < Math.min(textos.length, i + 4); j += 1) {
        if (pareceNome(textos[j]!)) {
          pacienteNoDocumento = textos[j]!.trim();
          break;
        }
      }
    }
  }

  /**
   * Sem rótulo, o paciente é o PRIMEIRO nome de pessoa do cabeçalho que não
   * seja o do profissional. É palpite, e por isso só entra quando não há
   * nada melhor — e, como tudo aqui, só serve para ser mostrado.
   */
  if (!pacienteNoDocumento) {
    for (const texto of textos) {
      if (texto === profissional) continue;
      if (ROTULO_DE_PROFISSIONAL.test(texto)) continue;
      if (pareceNome(texto)) {
        pacienteNoDocumento = texto;
        break;
      }
    }
  }

  // A marca: a primeira linha toda em caixa alta, sem dígito e sem arroba.
  for (const texto of textos) {
    if (consultorio) break;
    if (/\d|@/.test(texto)) continue;
    if (texto.length < 4 || texto.length > 48) continue;
    if (ROTULO_DE_PACIENTE.test(texto)) continue;
    if (texto === texto.toUpperCase()) consultorio = texto;
  }

  return {
    pacienteNoDocumento,
    idadeNoDocumento,
    profissional,
    consultorio,
    contatos: [...new Set(contatos)].slice(0, 6),
    linhas: textos.slice(0, 20),
  };
}

// ---------------------------------------------------------------------------
// A conferência

export interface AvisoDeConferencia {
  codigo: 'nome-diferente' | 'idade-diferente' | 'sem-nome-no-pdf';
  mensagem: string;
}

/** Sem acento, sem pontuação, minúsculo: para comparar nome com nome. */
function normalizar(nome: string): string[] {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((parte) => parte.length > 2 && !['dos', 'das', 'de', 'da', 'do'].includes(parte));
}

/**
 * O nome do PDF parece o do paciente?
 *
 * Generoso de propósito: um prenome e um sobrenome em comum bastam, porque
 * cadastro e documento raramente escrevem o nome inteiro igual ("Ana M.
 * Souza" × "Ana Maria de Souza"). O objetivo não é validar identidade — é
 * pegar o arquivo DE OUTRA PESSOA, que não tem nada em comum.
 */
export function nomesCombinam(doDocumento: string, doCadastro: string): boolean {
  const a = new Set(normalizar(doDocumento));
  const b = normalizar(doCadastro);
  if (a.size === 0 || b.length === 0) return false;
  const comuns = b.filter((parte) => a.has(parte)).length;
  return comuns >= Math.min(2, b.length);
}

export function conferirCabecalho(
  cabecalho: CabecalhoDoDocumento,
  paciente: { nome: string; idade: number | null },
): AvisoDeConferencia[] {
  const avisos: AvisoDeConferencia[] = [];

  if (!cabecalho.pacienteNoDocumento) {
    avisos.push({
      codigo: 'sem-nome-no-pdf',
      mensagem:
        'Não achei o nome do paciente dentro deste PDF, então não dá para eu conferir ' +
        'se o arquivo é mesmo deste cadastro. Confira você antes de aprovar.',
    });
  } else if (!nomesCombinam(cabecalho.pacienteNoDocumento, paciente.nome)) {
    avisos.push({
      codigo: 'nome-diferente',
      mensagem:
        `Atenção: este PDF diz ser de "${cabecalho.pacienteNoDocumento}", e esta ficha é ` +
        `de "${paciente.nome}". Confira se não trocou o arquivo — nada do PDF foi ` +
        'escrito no cadastro, mas o plano seria o da outra pessoa.',
    });
  }

  if (
    cabecalho.idadeNoDocumento !== null &&
    paciente.idade !== null &&
    Math.abs(cabecalho.idadeNoDocumento - paciente.idade) > 1
  ) {
    avisos.push({
      codigo: 'idade-diferente',
      mensagem:
        `O PDF diz ${cabecalho.idadeNoDocumento} anos e o cadastro diz ${paciente.idade}. ` +
        'Pode ser um plano antigo, ou o arquivo de outra pessoa.',
    });
  }

  return avisos;
}
