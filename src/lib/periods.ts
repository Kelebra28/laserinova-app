// Cortes de calendario del taller, siempre en hora de la Ciudad de México (sin horario de verano desde 2022).
// La semana de trabajo va de lunes a sábado. Lo que llega en domingo se atiende el lunes,
// así que cuenta para la semana que empieza al día siguiente.

export const SHOP_TZ = 'America/Mexico_City';
const TZ_OFFSET = '-06:00';

const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Fecha de calendario en CDMX: "2026-12-10". */
export const ymdOf = (d: Date) => ymdFmt.format(d);

/** Medianoche de ese día en CDMX. */
export const startOfDay = (ymd: string) => new Date(`${ymd}T00:00:00${TZ_OFFSET}`);

export function addDaysYmd(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = lunes … 6 = domingo. */
const weekdayOf = (ymd: string) => (new Date(`${ymd}T12:00:00Z`).getUTCDay() + 6) % 7;

/** Lunes de la semana de trabajo a la que pertenece el día. El domingo pasa al lunes siguiente. */
export function weekMondayOf(ymd: string): string {
  const wd = weekdayOf(ymd);
  return wd === 6 ? addDaysYmd(ymd, 1) : addDaysYmd(ymd, -wd);
}

/** Primer día del mes ("2026-12-01"). */
export const monthStartOf = (ymd: string) => `${ymd.slice(0, 7)}-01`;

export type Period = { start: Date; end: Date };

/**
 * Semana de trabajo que contiene a `now`: arranca el domingo a medianoche (lo del domingo cuenta para el lunes)
 * y termina el sábado a las 23:59. `offset` -1 da la semana pasada.
 */
export function workWeek(now: Date, offset = 0): Period & { monday: string; saturday: string } {
  const monday = addDaysYmd(weekMondayOf(ymdOf(now)), offset * 7);
  return { monday, saturday: addDaysYmd(monday, 5), start: startOfDay(addDaysYmd(monday, -1)), end: new Date(startOfDay(addDaysYmd(monday, 6)).getTime() - 1) };
}

/** Mes de calendario que contiene a `now`. `monthsBack` 1 da el mes pasado. */
export function calendarMonth(now: Date, monthsBack = 0): Period {
  let first = monthStartOf(ymdOf(now));
  for (let i = 0; i < Math.abs(monthsBack); i++) first = monthStartOf(addDaysYmd(first, -1));
  return monthByNumber(Number(first.slice(0, 4)), Number(first.slice(5, 7)));
}

/** Mes de calendario por número (1-12), para los filtros de mes y año. */
export function monthByNumber(year: number, month: number): Period {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const next = addDaysYmd(first, 32).slice(0, 8) + '01';
  return { start: startOfDay(first), end: new Date(startOfDay(next).getTime() - 1) };
}

