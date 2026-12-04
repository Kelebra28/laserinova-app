// Ligas para contactar a un número de WhatsApp (lógica pura).

/** WhatsApp manda los móviles de México como 521XXXXXXXXXX; para marcar sobra el 1. */
export function dialNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `+${digits.replace(/^521(\d{10})$/, '52$1')}`;
}

export const telLink = (phone: string) => `tel:${dialNumber(phone)}`;

export const whatsAppLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

/** Tarjeta de contacto para guardarlo en el teléfono o la Mac. */
export function vCard(name: string, phone: string): string {
  const safe = name.replace(/[\r\n]+/g, ' ').replace(/([\;,])/g, '\\$1');
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:;${safe};;;`, `FN:${safe}`, `TEL;TYPE=CELL:${dialNumber(phone)}`, 'END:VCARD'].join('\r\n');
}
