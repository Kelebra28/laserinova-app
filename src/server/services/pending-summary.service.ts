import { prisma } from '@/lib/prisma';
import { buildSummaryMessage, classifyContact, sortByOldest, type PendingItem } from '@/lib/pending-summary';
import { workWeek } from '@/lib/periods';
import { isAdminPhone, notifyAdmin } from './whatsapp.service';

export const PENDING_PATH = '/dashboard/chats/pendientes';
const SUMMARY_REMIND_WITHIN_MS = 19 * 60 * 60 * 1000;

/**
 * Pendientes desde el arranque de la semana pasada (semanas de lunes a sábado; lo del domingo cuenta para el lunes).
 * Lo más viejo ya no es un pendiente accionable.
 */
export async function getPendingItems(now = new Date()): Promise<PendingItem[]> {
  const since = workWeek(now, -1).start;
  const contacts = await prisma.whatsAppContact.findMany({
    where: { archived: false, messages: { some: { timestamp: { gte: since } } } },
    select: {
      id: true,
      name: true,
      phone: true,
      // Sin mediaUrl: las fotos en base64 harían la consulta muy lenta.
      messages: {
        where: { timestamp: { gte: since } },
        select: { direction: true, type: true, content: true, timestamp: true, aiTrace: true },
      },
    },
  });
  const items = contacts.filter((c) => !isAdminPhone(c.phone)).map(classifyContact);
  return sortByOldest(items.filter((i): i is PendingItem => i !== null));
}

/** Arma el texto del resumen de la semana sin mandarlo. Sin pendientes, el texto viene vacío. */
export async function getPendingSummary() {
  const now = new Date();
  const all = await getPendingItems(now);
  const weekStart = workWeek(now).start;
  const thisWeek = all.filter((i) => i.since >= weekStart);
  const olderCount = all.length - thisWeek.length;
  if (all.length === 0) return { total: 0, text: '' };
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'https://app.laserinova.com').replace(/\/$/, '');
  return { total: all.length, text: buildSummaryMessage(thisWeek, { now, link: `${base}${PENDING_PATH}`, olderCount }) };
}

/** Arma el resumen y, salvo en modo prueba, lo manda a los administradores (WhatsApp y push). */
export async function sendPendingSummary({ dryRun = false }: { dryRun?: boolean } = {}) {
  const { total, text } = await getPendingSummary();
  const sent = total > 0 && !dryRun;
  // El de la tarde avisa si la ventana de 24 h se cierra antes del resumen de mañana (18 h después).
  if (sent) await notifyAdmin(text, PENDING_PATH, { remindWithinMs: SUMMARY_REMIND_WITHIN_MS });
  return { sent, total, text };
}
