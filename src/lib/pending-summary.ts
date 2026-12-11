// Lógica pura del resumen de pendientes de WhatsApp para los administradores (sin BD ni envíos).

export type PendingKind = 'waiting' | 'quote' | 'doubt';

export type PendingItem = {
  contactId: string;
  name: string;
  phone: string;
  kind: PendingKind;
  /** Desde cuándo está pendiente. */
  since: Date;
  detail: string;
};

export type PendingMessage = {
  direction: string;
  type: string;
  content: string | null;
  timestamp: Date;
  aiTrace: string | null;
};

export type PendingContact = { id: string; name: string | null; phone: string; messages: PendingMessage[] };

export const PENDING_GROUPS: { kind: PendingKind; icon: string; label: string }[] = [
  { kind: 'waiting', icon: '🔴', label: 'Esperan respuesta' },
  { kind: 'quote', icon: '🟡', label: 'Cotizaciones por enviar' },
  { kind: 'doubt', icon: '🟠', label: 'Dudas que avisó el bot' },
];

/** Un "gracias", "ok" o emoji solo no es un pendiente. */
const CLOSING = /^((ok(ey|i)?|oki|vale|va|listo|perfecto|excelente|enterado|gracias|muchas gracias|mil gracias|muy amable|de nada|igualmente|saludos|bonito d[ií]a|quedo (atent[oa]|(super )?pendiente|en espera)|s[ií],? gracias|👍🏻|👍|🙏|😊|☺️|🎭 sticker)[\s,.!¡]*)+$/i;

const QUOTE_SENT_TEXT = /(comparto|env[ií]o|anexo|te mando)[^.]{0,40}cotizaci[oó]n|cotizaci[oó]n solicitada/i;

function waitingDetail(m: PendingMessage): string {
  if (m.type === 'DOCUMENT') return `mandó archivo ${(m.content || '').slice(0, 35)}`.trim();
  if (m.type === 'IMAGE') return 'mandó una imagen';
  if (m.type === 'AUDIO') return 'mandó un audio';
  const text = (m.content || '').replace(/^↪️ En respuesta a «[^»]*»\s*/, '').replace(/\s+/g, ' ').trim();
  return `"${text.slice(0, 45)}${text.length > 45 ? '…' : ''}"`;
}

/** Devuelve el pendiente más urgente del contacto (uno solo por cliente) o null si no tiene. */
export function classifyContact(contact: PendingContact): PendingItem | null {
  const msgs = [...contact.messages].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  const base = { contactId: contact.id, name: contact.name?.trim() || 'Sin nombre', phone: contact.phone };
  const visible = msgs.filter((m) => m.direction !== 'INTERNAL' && m.type !== 'REACTION');
  const isHuman = (m: PendingMessage) => m.direction === 'OUTBOUND' && !m.aiTrace;

  // 1. El cliente escribió al final y nadie le contestó. Cuenta desde su primer mensaje sin respuesta.
  const lastOutIdx = visible.map((m) => m.direction).lastIndexOf('OUTBOUND');
  const unanswered = visible.slice(lastOutIdx + 1).filter((m) => !CLOSING.test((m.content || '').trim()));
  if (unanswered.length > 0) {
    return { ...base, kind: 'waiting', since: unanswered[0].timestamp, detail: waitingDetail(unanswered[unanswered.length - 1]) };
  }

  // 2. El bot pidió la cotización y no se ve que se haya enviado.
  const request = [...msgs].reverse().find((m) => m.aiTrace?.includes('notificar_solicitud_cotizacion'));
  if (request) {
    const sent = visible.some(
      (m) =>
        m.timestamp > request.timestamp &&
        m.direction === 'OUTBOUND' &&
        (/^Cotizaci[oó]n LI-/i.test(m.content || '') || (isHuman(m) && (m.type === 'DOCUMENT' || QUOTE_SENT_TEXT.test(m.content || '')))),
    );
    if (!sent) return { ...base, kind: 'quote', since: request.timestamp, detail: 'cotización sin enviar' };
  }

  // 3. El bot avisó una duda o pidió un humano y después no ha escrito nadie del equipo.
  const note = [...msgs].reverse().find((m) => m.direction === 'INTERNAL' && /Ya se avisó al equipo/i.test(m.content || ''));
  if (note && !msgs.some((m) => isHuman(m) && m.timestamp > note.timestamp)) {
    const reason = /«([^»]*)»|\(motivo: ([^)]*)\)/i.exec(note.content || '');
    return { ...base, kind: 'doubt', since: note.timestamp, detail: (reason?.[1] || reason?.[2] || 'duda sin atender').slice(0, 60) };
  }

  return null;
}

/** 5215512345678 -> "+52 55 1234 5678" (WhatsApp lo vuelve tocable). */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const mx = /^521?(\d{10})$/.exec(digits);
  if (!mx) return `+${digits}`;
  const n = mx[1];
  return /^(55|56|33|81)/.test(n)
    ? `+52 ${n.slice(0, 2)} ${n.slice(2, 6)} ${n.slice(6)}`
    : `+52 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
}

export function formatAge(since: Date, now: Date): string {
  const minutes = Math.max(0, Math.round((now.getTime() - since.getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h` : `${Math.floor(hours / 24)} d`;
}

/** Del más viejo al más nuevo: primero quien lleva más tiempo esperando. */
export const sortByOldest = (items: PendingItem[]) => [...items].sort((a, b) => a.since.getTime() - b.since.getTime());

/** "resumen" o "pendientes" solos (con "porfa", signos o mayúsculas). Una frase más larga no es el comando. */
const SUMMARY_COMMAND = /^(dame |m[aá]nda(me)? |p[aá]sa(me)? )?(el |los )?(resumen( de (los )?pendientes)?|pendientes)( por ?fa(vor)?)?$/;

export function isSummaryCommand(text: string): boolean {
  const clean = text.toLowerCase().replace(/[^a-záéíóúñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return SUMMARY_COMMAND.test(clean);
}

export const NO_PENDING_MESSAGE = '✅ No hay pendientes por contestar esta semana.';

/** En el mensaje van solo unos cuantos nombres; la lista completa está en la liga. */
export const SUMMARY_TOP = 3;
const NAME_MAX = 24;

const SHORT_LABEL: Record<PendingKind, { one: string; many: string; line: string }> = {
  waiting: { one: 'espera', many: 'esperan', line: 'espera respuesta' },
  quote: { one: 'cotización', many: 'cotizaciones', line: 'cotización' },
  doubt: { one: 'duda', many: 'dudas', line: 'duda' },
};

const shortName = (name: string) => (name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1).trim()}…` : name);

/**
 * Mensaje corto para los administradores: cuántos hay esta semana (lunes a sábado), los 3 más urgentes y la liga.
 * La liga va en la segunda línea para que sobreviva si WhatsApp lo manda como plantilla (que se recorta).
 * Lo que quedó de la semana pasada solo se cuenta, para no perderlo sin llenar el mensaje.
 */
export function buildSummaryMessage(
  items: PendingItem[],
  opts: { now: Date; link: string; olderCount?: number },
): string {
  const lines = [`📋 Pendientes de esta semana: ${items.length}`, `Ver todo: ${opts.link}`];
  const counts = PENDING_GROUPS.map((g) => ({ ...g, n: items.filter((i) => i.kind === g.kind).length })).filter((g) => g.n > 0);
  if (counts.length) lines.push(counts.map((g) => `${g.icon} ${g.n} ${g.n === 1 ? SHORT_LABEL[g.kind].one : SHORT_LABEL[g.kind].many}`).join(' · '));

  // Urgencia: primero quien espera respuesta, luego dudas, luego cotizaciones; dentro de cada una, el que lleva más tiempo.
  const order: PendingKind[] = ['waiting', 'doubt', 'quote'];
  const top = order.flatMap((k) => sortByOldest(items.filter((i) => i.kind === k))).slice(0, SUMMARY_TOP);
  if (top.length) {
    lines.push('', 'Lo más urgente:');
    for (const i of top) lines.push(`• ${shortName(i.name)} – ${SHORT_LABEL[i.kind].line}, ${formatAge(i.since, opts.now)}`);
  }
  if (opts.olderCount) lines.push('', `➕ ${opts.olderCount} sin atender de la semana pasada`);
  return lines.join('\n');
}
