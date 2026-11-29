/** Cada refresco del tablero vuelve a renderizarlo en el servidor y gasta CPU del plan de Vercel. */
export const TASKS_REFRESH_MS = 3 * 60_000;
/** Al volver a la pestaña solo se refresca si pasó al menos este tiempo desde el último refresco. */
export const TASKS_FOCUS_MIN_MS = 60_000;
