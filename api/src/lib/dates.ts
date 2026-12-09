/**
 * Datas de calendário como texto `AAAA-MM-DD`.
 *
 * O PRD é explícito: o dia de um registro é o dia do APARELHO do paciente.
 * Por isso nada aqui converte fuso — as funções tratam a data como o rótulo
 * que ela é, e quem informa o dia é o app. `todayUtc()` existe só para os
 * scripts e para o fallback do servidor.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Soma dias a uma data ISO, sem passar por fuso local. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const base = Date.UTC(year, month - 1, day) + days * 86_400_000;
  return new Date(base).toISOString().slice(0, 10);
}

/** Dia da semana: 0 = domingo … 6 = sábado. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Todas as datas de `from` a `to`, inclusive. */
export function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let current = from;
  // Guarda contra um intervalo invertido ou absurdo vindo da query string.
  for (let i = 0; i < 4000 && current <= to; i += 1) {
    out.push(current);
    current = addDays(current, 1);
  }
  return out;
}

/** Quantos dias separam duas datas ISO (pode ser negativo). */
export function daysBetween(from: string, to: string): number {
  const parse = (value: string): number => {
    const [year, month, day] = value.split('-').map(Number) as [number, number, number];
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / 86_400_000);
}

/** Idade em anos a partir da data de nascimento, na data de referência. */
export function ageFromBirthDate(birthDate: string, on = todayUtc()): number | null {
  if (!isIsoDate(birthDate) || !isIsoDate(on)) return null;
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number];
  const [ry, rm, rd] = on.split('-').map(Number) as [number, number, number];
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}
