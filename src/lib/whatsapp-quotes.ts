// Lógica pura del apartado de cotizaciones de WhatsApp: etapas y agrupación por mes y semana.
import { ACCEPTED_STATUSES } from '@/components/quotes/statusStyles';
import { PENDING_STAGES, type QuoteStage, type StageFilter } from '@/constants/whatsapp-quotes.constants';

export type WhatsAppQuoteRow = {
  id: string;
  contactId: string;
  name: string;
  phone: string;
  stage: QuoteStage;
  /** Cuándo se pidió o se creó. */
  date: Date;
  title: string;
  quoteId: string | null;
  folio: string | null;
  total: number | null;
};

export type WeekGroup = { key: string; label: string; rows: WhatsAppQuoteRow[] };
export type MonthGroup = { key: string; label: string; total: number; pending: number; weeks: WeekGroup[] };

export function stageOfStatus(status: string): QuoteStage {
  if (status === 'SENT') return 'sent';
  if (ACCEPTED_STATUSES.includes(status)) return 'won';
  if (status === 'REJECTED' || status === 'CANCELLED') return 'lost';
  return 'to_send';
}

export const isPending = (stage: QuoteStage) => PENDING_STAGES.includes(stage);

export function matchesFilter(stage: QuoteStage, filter: StageFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'pending') return isPending(stage);
  if (filter === 'done') return !isPending(stage);
  return stage === filter;
}

const DAY = 24 * 60 * 60 * 1000;

export function waitingDays(date: Date, now: Date): number {
  return Math.max(0, Math.round((localDay(now).getTime() - localDay(date).getTime()) / DAY));
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Busca por nombre, folio, proyecto o teléfono (con o sin espacios). */
export function matchesSearch(row: WhatsAppQuoteRow, query: string): boolean {
  const q = plain(query.trim());
  if (!q) return true;
  if (plain(`${row.name} ${row.folio ?? ''} ${row.title}`).includes(q)) return true;
  const digits = q.replace(/[\s+()-]/g, '');
  return /^\d{3,}$/.test(digits) && row.phone.includes(digits);
}

/** Fecha de calendario en la Ciudad de México, puesta a medianoche UTC para poder restar días. */
function localDay(date: Date): Date {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  return new Date(`${ymd}T00:00:00Z`);
}

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', ...opts }).format(d);

/** Mes → semana (lunes a sábado; lo del domingo cuenta para el lunes siguiente), de lo más nuevo a lo más viejo o al revés. Una semana a caballo se parte entre los dos meses. */
export function groupByMonthAndWeek(rows: WhatsAppQuoteRow[], oldestFirst = false): MonthGroup[] {
  const months: MonthGroup[] = [];
  const direction = oldestFirst ? -1 : 1;
  for (const row of [...rows].sort((a, b) => direction * (b.date.getTime() - a.date.getTime()))) {
    const day = localDay(row.date);
    const monthKey = day.toISOString().slice(0, 7);
    const wd = (day.getUTCDay() + 6) % 7; // 0 = lunes … 6 = domingo
    const monday = new Date(day.getTime() + (wd === 6 ? DAY : -wd * DAY));
    const weekKey = monday.toISOString().slice(0, 10);

    let month = months.find((m) => m.key === monthKey);
    if (!month) {
      month = { key: monthKey, label: fmt(day, { month: 'long', year: 'numeric' }), total: 0, pending: 0, weeks: [] };
      months.push(month);
    }
    let week = month.weeks.find((w) => w.key === weekKey);
    if (!week) {
      const short: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
      week = { key: weekKey, label: `Semana del ${fmt(monday, short)} al ${fmt(new Date(monday.getTime() + 5 * DAY), short)}`, rows: [] };
      month.weeks.push(week);
    }
    week.rows.push(row);
    month.total++;
    if (isPending(row.stage)) month.pending++;
  }
  return months;
}
