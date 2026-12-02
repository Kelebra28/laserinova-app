import { prisma } from '@/lib/prisma';
import { repriceChalanEstimate } from '@/lib/agents/chalan';
import { proposeAutoDraft } from './whatsapp-admin.service';

/** Hasta esta cantidad el bot arma la opción solo; más allá es mayoreo y lo ve una persona. */
export const MAX_AUTO_QUANTITY = 100;

export type QuantityChangeResult =
  | { ok: true; folio: string; quantity: number }
  | { ok: false; reason: 'NO_QUOTE' | 'OVER_LIMIT' | 'NOT_CALCULABLE'; detail: string };

interface ChalanPayload {
  project?: string;
  material?: string;
  width?: number;
  height?: number;
  qty?: number;
  estimatedTimeMin?: number | string;
  type?: string;
  description?: string;
}

/** Datos de la última estimación del Chalán en el chat (viajan codificados entre ||| |||). */
async function lastChalanPayload(contactId: string): Promise<ChalanPayload | null> {
  const msg = await prisma.whatsAppMessage.findFirst({
    where: { contactId, direction: 'INTERNAL', content: { startsWith: 'Estimación del Chalán' } },
    orderBy: { timestamp: 'desc' },
    select: { content: true },
  });
  const raw = msg?.content?.match(/\|\|\|([\s\S]+?)\|\|\|/)?.[1];
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw)) as ChalanPayload;
  } catch {
    return null;
  }
}

/**
 * El cliente pide otra cantidad de una cotización que ya se hizo. Si es corte o grabado y la cantidad
 * no pasa del límite, se recalcula con el mismo material y tiempo por pieza y se deja como otra opción
 * de la misma cotización, en borrador: un administrador la autoriza antes de que llegue al cliente.
 */
export async function proposeQuantityChange(params: {
  contact: { id: string; name: string | null; phone: string; clientId?: string | null };
  newQuantity: number;
  chatLink: string;
  chatPath: string;
}): Promise<QuantityChangeResult> {
  const { contact } = params;
  const quantity = Math.round(params.newQuantity);
  if (!Number.isFinite(quantity) || quantity < 1) return { ok: false, reason: 'NOT_CALCULABLE', detail: 'cantidad no válida' };
  if (quantity > MAX_AUTO_QUANTITY) return { ok: false, reason: 'OVER_LIMIT', detail: `${quantity} piezas es mayoreo` };

  const payload = await lastChalanPayload(contact.id);
  if (!payload?.project) return { ok: false, reason: 'NO_QUOTE', detail: 'no hay una estimación previa en este chat' };

  const original = await prisma.quote.findFirst({
    where: { contactId: contact.id, active: true, project: payload.project },
    orderBy: { createdAt: 'desc' },
    select: { id: true, folio: true },
  });
  if (!original) return { ok: false, reason: 'NO_QUOTE', detail: 'no hay cotización de este proyecto' };

  // Sin archivo del cliente la cotización era solo material: ese caso lo ve una persona.
  const hasFile = (await prisma.whatsAppMessage.count({ where: { contactId: contact.id, direction: 'INBOUND', type: 'DOCUMENT' } })) > 0;
  const pricing = hasFile
    ? await repriceChalanEstimate({
        materialName: payload.material || '',
        tipo: payload.type || '',
        widthCm: Number(payload.width),
        heightCm: Number(payload.height),
        timeMinPerPiece: Number(payload.estimatedTimeMin),
        quantity,
      })
    : null;
  if (!pricing) return { ok: false, reason: 'NOT_CALCULABLE', detail: 'no se pudo recalcular con confianza (producto, sin archivo o sin tiempo estimado)' };

  const draft = await proposeAutoDraft({
    contact,
    project: payload.project,
    description: payload.description,
    pricing,
    chatLink: params.chatLink,
    chatPath: params.chatPath,
    versionOfQuoteId: original.id,
  });
  return { ok: true, folio: draft.folio, quantity };
}
