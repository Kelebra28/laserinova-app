import { prisma } from '@/lib/prisma';
import { stageOfStatus, type WhatsAppQuoteRow } from '@/lib/whatsapp-quotes';
import { isAdminPhone } from './whatsapp.service';

const SIMULATOR = /Simulador|^Cliente de Prueba/i;
// El borrador automático se crea unos segundos antes de que se guarde la respuesta del bot.
const DRAFT_MARGIN_MS = 10 * 60 * 1000;
const QUOTE_SENT_TEXT = /(comparto|env[ií]o|anexo|te mando)[^.]{0,40}cotizaci[oó]n|cotizaci[oó]n solicitada/i;

/** Todas las cotizaciones ligadas a un chat, más las que el bot pidió y nadie ha capturado en el CRM. */
export async function getWhatsAppQuotes(): Promise<WhatsAppQuoteRow[]> {
  const contactFields = { select: { id: true, name: true, phone: true } } as const;
  const [quotes, requests] = await Promise.all([
    prisma.quote.findMany({
      where: { active: true, contactId: { not: null } },
      select: { id: true, folio: true, project: true, status: true, total: true, createdAt: true, contact: contactFields },
    }),
    // Sin content ni mediaUrl: pueden pesar MB.
    prisma.whatsAppMessage.findMany({
      where: { aiTrace: { contains: 'notificar_solicitud_cotizacion' } },
      select: { id: true, contactId: true, timestamp: true, contact: contactFields },
      orderBy: { timestamp: 'asc' },
    }),
  ]);

  const real = (c: { name: string | null; phone: string }) => !SIMULATOR.test(c.name || '') && !isAdminPhone(c.phone);
  const base = (c: { id: string; name: string | null; phone: string }) => ({ contactId: c.id, name: c.name?.trim() || 'Sin nombre', phone: c.phone });

  const rows: WhatsAppQuoteRow[] = quotes.flatMap((q) =>
    q.contact && real(q.contact)
      ? [{ ...base(q.contact), id: q.id, stage: stageOfStatus(q.status), date: q.createdAt, title: q.project, quoteId: q.id, folio: q.folio, total: q.total }]
      : [],
  );

  const unquoted = requests.filter(
    (r) =>
      real(r.contact) &&
      !quotes.some((q) => q.contact?.id === r.contactId && q.createdAt.getTime() >= r.timestamp.getTime() - DRAFT_MARGIN_MS),
  );
  if (unquoted.length === 0) return rows;

  // Algunas se cotizan por fuera del CRM: si alguien del equipo ya mandó el documento o el texto, cuenta como enviada.
  const replies = await prisma.whatsAppMessage.findMany({
    where: {
      contactId: { in: [...new Set(unquoted.map((r) => r.contactId))] },
      direction: 'OUTBOUND',
      aiTrace: null,
      timestamp: { gte: unquoted[0].timestamp },
      type: { in: ['TEXT', 'DOCUMENT'] },
    },
    select: { contactId: true, type: true, content: true, timestamp: true },
  });

  for (const r of unquoted) {
    const sent = replies.some(
      (m) => m.contactId === r.contactId && m.timestamp > r.timestamp && (m.type === 'DOCUMENT' || QUOTE_SENT_TEXT.test(m.content || '')),
    );
    rows.push({ ...base(r.contact), id: r.id, stage: sent ? 'sent' : 'todo', date: r.timestamp, title: 'Solicitud por chat', quoteId: null, folio: null, total: null });
  }
  return rows;
}
