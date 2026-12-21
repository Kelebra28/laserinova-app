/**
 * Ubicaciones y contactos que manda el cliente por WhatsApp.
 * Se guardan como texto legible (lo lee el bot y la vista previa del chat) y aquí mismo se vuelven a
 * separar para pintar la tarjeta, así el formato vive en un solo lugar.
 */

export const LOCATION_PREFIX = '📍 Ubicación';
export const CONTACT_PREFIX = '👤 Contacto';

/** Tipos de mensaje entrante que despiertan al bot de clientes. */
export const BOT_TRIGGER_TYPES = ['TEXT', 'IMAGE', 'AUDIO', 'DOCUMENT', 'VIDEO', 'LOCATION', 'CONTACT'];

// ---------- Ubicación ----------

type MetaLocation = { latitude?: number; longitude?: number; name?: string; address?: string };

export function mapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

/** Texto y enlace al mapa de una ubicación de Meta. */
export function buildLocationMessage(loc: MetaLocation | undefined): { content: string; mediaUrl: string | null } {
  const lat = Number(loc?.latitude);
  const lng = Number(loc?.longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const lines = [
    loc?.name ? `${LOCATION_PREFIX}: ${loc.name}` : LOCATION_PREFIX,
    loc?.address,
    hasCoords ? `${lat}, ${lng}` : null,
  ].filter(Boolean);
  return { content: lines.join('\n'), mediaUrl: hasCoords ? mapsUrl(lat, lng) : null };
}

export function parseLocationMessage(content: string | null | undefined): { name: string | null; address: string | null } {
  const [first = '', ...rest] = (content || '').split('\n');
  const name = first.startsWith(`${LOCATION_PREFIX}: `) ? first.slice(LOCATION_PREFIX.length + 2) : null;
  // La última línea son las coordenadas; no se repiten en la tarjeta.
  const address = rest.filter((l) => !/^-?\d+(\.\d+)?, -?\d+(\.\d+)?$/.test(l.trim())).join(' ') || null;
  return { name, address };
}

// ---------- Contacto ----------

type MetaContact = {
  name?: { formatted_name?: string; first_name?: string };
  phones?: { phone?: string; wa_id?: string }[];
};

export type SharedContact = { name: string; phones: { label: string; digits: string }[] };

/** Una línea por contacto: "👤 Contacto: Nombre — +52 1 55…, +52…". */
export function buildContactsMessage(contacts: MetaContact[] | undefined): string {
  const lines = (contacts || []).map((c) => {
    const name = c.name?.formatted_name || c.name?.first_name || 'Sin nombre';
    const phones = (c.phones || []).map((p) => p.phone || (p.wa_id ? `+${p.wa_id}` : '')).filter(Boolean);
    return `${CONTACT_PREFIX}: ${name}${phones.length ? ` — ${phones.join(', ')}` : ''}`;
  });
  return lines.join('\n') || `${CONTACT_PREFIX}: sin datos`;
}

export function parseContactsMessage(content: string | null | undefined): SharedContact[] {
  return (content || '')
    .split('\n')
    .filter((l) => l.startsWith(`${CONTACT_PREFIX}: `))
    .map((l) => {
      const [name, phones = ''] = l.slice(CONTACT_PREFIX.length + 2).split(' — ');
      return {
        name,
        phones: phones
          .split(', ')
          .map((label) => ({ label, digits: label.replace(/\D/g, '') }))
          .filter((p) => p.digits.length >= 8),
      };
    });
}

// ---------- Palomitas ----------

/** Orden de los estados de un mensaje enviado: un aviso atrasado de Meta nunca baja de "leído" a "entregado". */
const STATUS_RANK: Record<string, number> = { SENDING: 0, SENT: 1, DELIVERED: 2, READ: 3 };

/** Estados que un aviso nuevo puede reemplazar (FAILED solo si aún no se leyó). */
export function statusesReplaceableBy(next: string): string[] {
  if (next === 'FAILED') return ['SENDING', 'SENT', 'DELIVERED'];
  const rank = STATUS_RANK[next];
  if (rank === undefined) return [];
  return Object.keys(STATUS_RANK).filter((s) => STATUS_RANK[s] < rank);
}

export function shouldReplaceStatus(current: string | null | undefined, next: string): boolean {
  return statusesReplaceableBy(next).includes(current || 'SENT');
}
