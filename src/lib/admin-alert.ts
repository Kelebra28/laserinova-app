// Lógica pura de los avisos por WhatsApp a los administradores (sin BD ni envíos).
// Solo se manda texto libre dentro de la ventana de 24 h, que es gratis; nunca plantillas, que Meta cobra.

/** Los avisos al administrador caben en un vistazo: el motivo o la duda va en una línea corta. */
export const ALERT_REASON_MAX_CHARS = 90;

export function shortAlert(text: unknown, max: number = ALERT_REASON_MAX_CHARS): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trim()}…` : clean;
}

/** Si la ventana de 24 h se cierra antes de esto, el aviso lleva el recordatorio para que el administrador escriba. */
export const ADMIN_REMIND_WITHIN_MS = 4 * 60 * 60 * 1000;

/** Línea al final del aviso. Un mensaje cualquiera reabre la ventana; una reacción no cuenta. */
export function windowReminder(remainingMs: number): string {
  const hours = Math.max(1, Math.round(remainingMs / 3_600_000));
  return `⏳ En ${hours} h dejo de poder escribirte gratis. Mándame un "hola" para seguir recibiendo avisos.`;
}

/**
 * Saludos y agradecimientos que solo mantienen abierta la ventana. Ojo: "ok", "sí", "va" y "dale" NO van aquí,
 * porque con un borrador pendiente autorizan y lo mandan al cliente.
 */
const KEEP_ALIVE = /^(hola|holi|buenas|buen d[ií]a|buenos d[ií]as|buenas tardes|buenas noches|gracias|muchas gracias|listo|enterado|👍(🏻|🏼|🏽|🏾|🏿)?|👌|🙏)[\s!.¡]*$/i;

export function isKeepAlive(text: string): boolean {
  return KEEP_ALIVE.test(text.trim());
}
