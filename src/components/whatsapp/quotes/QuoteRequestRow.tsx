import Link from 'next/link';
import { FileText, MessageCircle, Phone, Plus } from 'lucide-react';
import { STAGE_STYLES, WAIT_LATE_DAYS, WAIT_WARNING_DAYS } from '@/constants/whatsapp-quotes.constants';
import { formatPhone } from '@/lib/pending-summary';
import { telLink } from '@/lib/phone-links';
import { isPending, waitingDays, type WhatsAppQuoteRow } from '@/lib/whatsapp-quotes';

const money = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
const day = (d: Date) => new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', weekday: 'short', day: 'numeric', month: 'short' });
const ICON_BUTTON = 'flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50';
const MAIN_BUTTON = 'flex h-9 w-28 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold';

function waitBadge(days: number) {
  const label = days === 0 ? 'Hoy' : days === 1 ? 'Desde ayer' : `${days} días esperando`;
  const tone = days >= WAIT_LATE_DAYS ? 'bg-red-50 text-red-700' : days >= WAIT_WARNING_DAYS ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-600';
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{label}</span>;
}

/** La acción principal depende de lo que falta: capturarla o revisarla. */
function mainAction(row: WhatsAppQuoteRow) {
  if (!row.quoteId) {
    if (row.stage !== 'todo') return <span className="w-28 text-center text-[11px] text-gray-400">Enviada por chat</span>;
    return <Link href={`/dashboard/quotes/new?contactId=${row.contactId}`} prefetch={false} className={`${MAIN_BUTTON} bg-gray-900 text-white hover:bg-gray-700`}><Plus size={14} />Cotizar</Link>;
  }
  const tone = row.stage === 'to_send' ? 'bg-gray-900 text-white hover:bg-gray-700' : 'border border-gray-200 text-gray-700 hover:bg-gray-50';
  return <Link href={`/dashboard/quotes/${row.quoteId}`} prefetch={false} className={`${MAIN_BUTTON} ${tone}`}><FileText size={14} />{row.stage === 'to_send' ? 'Revisar' : 'Ver'}</Link>;
}

export default function QuoteRequestRow({ row, now }: { row: WhatsAppQuoteRow; now: Date }) {
  const stage = STAGE_STYLES[row.stage];
  const initial = Array.from(row.name).find((c) => /[\p{L}\p{N}]/u.test(c))?.toUpperCase() ?? '#';
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 hover:bg-gray-50/60">
      <div className="flex min-w-[16rem] flex-1 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">{initial}</span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-gray-900">{row.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${stage.badge}`}>{stage.label}</span>
            {isPending(row.stage) && waitBadge(waitingDays(new Date(row.date), now))}
          </p>
          <p className="truncate text-xs text-gray-500">{[row.title, row.folio, day(row.date), formatPhone(row.phone)].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <span className="w-24 text-right text-sm font-semibold tabular-nums text-emerald-700">{row.total === null ? '' : money(row.total)}</span>
      <div className="flex items-center gap-2">
        <a href={telLink(row.phone)} className={ICON_BUTTON} title={`Llamar a ${formatPhone(row.phone)}`} aria-label={`Llamar a ${row.name}`}><Phone size={15} /></a>
        <Link href={`/dashboard/chats?c=${row.contactId}`} prefetch={false} className={`${ICON_BUTTON} text-violet-700`} title="Abrir chat" aria-label={`Abrir chat de ${row.name}`}><MessageCircle size={15} /></Link>
        {mainAction(row)}
      </div>
    </li>
  );
}
