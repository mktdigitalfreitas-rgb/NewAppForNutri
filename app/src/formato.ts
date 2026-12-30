/**
 * Formatação em português do Brasil.
 *
 * As datas chegam da API como texto `AAAA-MM-DD`, e são partidas à mão em vez
 * de passadas para `new Date(...)`. Não é preciosismo: `new Date('2026-12-09')`
 * é interpretado como meia-noite em UTC, e num fuso a oeste isso volta um dia.
 * O paciente veria "8 de dezembro" onde ele registrou dia 9.
 */
import { t } from '@/i18n';

/**
 * Os nomes vêm do catálogo de i18n, não de uma constante aqui: era o último
 * texto de interface fora dele. Lidos a cada chamada, de propósito — trocar o
 * idioma em tempo de execução precisa mudar o que já está na tela.
 */
const MESES = (): string[] => [
  t('datas.mes1'), t('datas.mes2'), t('datas.mes3'), t('datas.mes4'),
  t('datas.mes5'), t('datas.mes6'), t('datas.mes7'), t('datas.mes8'),
  t('datas.mes9'), t('datas.mes10'), t('datas.mes11'), t('datas.mes12'),
];
const MESES_CURTOS = (): string[] => [
  t('datas.mesCurto1'), t('datas.mesCurto2'), t('datas.mesCurto3'), t('datas.mesCurto4'),
  t('datas.mesCurto5'), t('datas.mesCurto6'), t('datas.mesCurto7'), t('datas.mesCurto8'),
  t('datas.mesCurto9'), t('datas.mesCurto10'), t('datas.mesCurto11'), t('datas.mesCurto12'),
];
const DIAS = (): string[] => [
  t('datas.dia0'), t('datas.dia1'), t('datas.dia2'), t('datas.dia3'),
  t('datas.dia4'), t('datas.dia5'), t('datas.dia6'),
];
const DIAS_CURTOS = (): string[] => [
  t('datas.diaCurto0'), t('datas.diaCurto1'), t('datas.diaCurto2'), t('datas.diaCurto3'),
  t('datas.diaCurto4'), t('datas.diaCurto5'), t('datas.diaCurto6'),
];

/**
 * Quebra "2026-12-29" em números.
 *
 * Aceita valor ausente de propósito. Um formatador de data não pode ter o
 * poder de derrubar uma tela: quando a API deixou de mandar um campo de data,
 * `data.split` estourou aqui e o app FECHOU no aparelho — e a tela que
 * quebrou não tinha defeito nenhum. Dado faltando vira texto vazio lá na
 * ponta; tela em branco se explica, app que some não.
 */
function partes(data: string | null | undefined): {
  ano: number;
  mes: number;
  dia: number;
} | null {
  if (typeof data !== 'string' || data.length === 0) return null;
  /**
   * Também aceita um INSTANTE ISO (`2026-12-30T03:31:35.108Z`), convertido
   * para o dia no fuso do aparelho.
   *
   * Sem isto, `'2026-12-30T03:31:35.108Z'.split('-')` dava dia `NaN` e a tela
   * imprimia "Respondido em , NaN dez" — apareceu na ficha do paciente
   * (respostas do primeiro acesso) e em "Termos aceitos em" nos dois perfis.
   */
  if (data.includes('T')) {
    const instante = new Date(data);
    if (Number.isNaN(instante.getTime())) return null;
    return {
      ano: instante.getFullYear(),
      mes: instante.getMonth() + 1,
      dia: instante.getDate(),
    };
  }
  const [ano = '0', mes = '1', dia = '1'] = data.split('-');
  return { ano: Number(ano), mes: Number(mes), dia: Number(dia) };
}

/** A data de hoje no fuso do APARELHO. O dia é o do paciente. */
export function hoje(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

export function somarDias(data: string, dias: number): string {
  const p = partes(data);
  if (!p) return hoje();
  const { ano, mes, dia } = p;
  // Construído com números, não com texto: aqui o Date é local, e somar dias
  // atravessa fim de mês e ano bissexto sem conta manual.
  const d = new Date(ano, mes - 1, dia + dias);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const g = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${g}`;
}

export function diaDaSemana(data: string): number {
  const p = partes(data);
  if (!p) return new Date().getDay();
  return new Date(p.ano, p.mes - 1, p.dia).getDay();
}

/** "9 de dezembro" — e "9 de dezembro de 2025" quando o ano não é o atual. */
export function dataLonga(data: string): string {
  const p = partes(data);
  if (!p) return '';
  const { ano, mes, dia } = p;
  const anoAtual = new Date().getFullYear();
  const base = `${dia} de ${MESES()[mes - 1] ?? ''}`;
  return ano === anoAtual ? base : `${base} de ${ano}`;
}

/** "qua, 9 dez" */
export function dataCurta(data: string): string {
  const p = partes(data);
  if (!p) return '';
  return `${DIAS_CURTOS()[diaDaSemana(data)] ?? ''}, ${p.dia} ${MESES_CURTOS()[p.mes - 1] ?? ''}`;
}

/** O nome do dia da semana pelo número (0 = domingo), sem precisar de data. */
export function nomeDoDiaDaSemana(dia: number, forma: 'curto' | 'longo' = 'longo'): string {
  const lista = forma === 'curto' ? DIAS_CURTOS() : DIAS();
  return lista[((dia % 7) + 7) % 7] ?? '';
}

/** "qua, 9 dez, 14:05" — data e hora de um instante ISO, no fuso do aparelho. */
export function dataHoraCurta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${dataCurta(`${d.getFullYear()}-${mes}-${dia}`)}, ${horaDe(iso)}`;
}

export function nomeDoDia(data: string): string {
  return DIAS()[diaDaSemana(data)] ?? '';
}

/**
 * De qualquer um dos dois formatos para o DIA `AAAA-MM-DD`.
 *
 * Quem compara datas como texto (e aqui se compara) precisa dos dois lados no
 * mesmo formato — senão um instante nunca é "Hoje".
 */
export function comoDia(data: string): string {
  const p = partes(data);
  if (!p) return '';
  return `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`;
}

/** "Hoje", "Ontem", "Amanhã" ou a data — como uma pessoa diria. */
export function dataRelativa(entrada: string): string {
  const data = comoDia(entrada);
  const agora = hoje();
  if (data === agora) return 'Hoje';
  if (data === somarDias(agora, -1)) return 'Ontem';
  if (data === somarDias(agora, 1)) return 'Amanhã';
  return dataLonga(data);
}

/** "agora", "há 5 min", "há 3 h", "ontem", ou a data. Para o feed. */
export function quandoFoi(iso: string): string {
  const quando = new Date(iso).getTime();
  if (Number.isNaN(quando)) return '';
  const minutos = Math.floor((Date.now() - quando) / 60_000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return new Date(iso).toLocaleDateString('pt-BR');
}

export function horaDe(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Número com vírgula decimal, como se escreve em português. */
export function numero(valor: number, casas = 1): string {
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

export function inteiro(valor: number): string {
  return Math.round(valor).toLocaleString('pt-BR');
}

export function gramas(valor: number): string {
  // Abaixo de 10 g a fração importa (azeite, castanha); acima dela, não.
  return valor < 10 ? `${numero(valor, 1)} g` : `${inteiro(valor)} g`;
}

export function peso(valor: number): string {
  return `${numero(valor, 1)} kg`;
}

/** "+1,2 kg" / "−3,0 kg" — com o sinal, porque a direção é o que importa. */
export function variacao(valor: number, unidade = 'kg'): string {
  const sinal = valor > 0 ? '+' : valor < 0 ? '−' : '';
  return `${sinal}${numero(Math.abs(valor), 1)} ${unidade}`;
}

/** "3 dias" / "1 dia" — plural certo, que é o tipo de detalhe que denuncia. */
export function plural(quantidade: number, singular: string, pluralForma?: string): string {
  const forma = quantidade === 1 ? singular : (pluralForma ?? `${singular}s`);
  return `${quantidade} ${forma}`;
}

/**
 * O primeiro nome, pulando o tratamento.
 *
 * Sem pular, "Dra. Ana Ribeiro" virava "Olá, Dra." na tela inicial do
 * profissional — que é como ninguém é chamado.
 */
const TRATAMENTOS = new Set(['dr', 'dra', 'sr', 'sra', 'prof', 'profa']);

export function primeiroNome(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean);
  const primeira = palavras[0];
  if (primeira === undefined) return nome;
  const semPonto = primeira.replace(/\.$/, '').toLowerCase();
  if (TRATAMENTOS.has(semPonto) && palavras.length > 1) return palavras[1] ?? primeira;
  return primeira;
}

export function iniciais(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean);
  const primeira = palavras[0]?.[0] ?? '?';
  const ultima = palavras.length > 1 ? palavras[palavras.length - 1]?.[0] ?? '' : '';
  return (primeira + ultima).toUpperCase();
}
