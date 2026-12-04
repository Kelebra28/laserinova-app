export type QuoteStage = 'todo' | 'to_send' | 'sent' | 'won' | 'lost';

export const STAGE_STYLES: Record<QuoteStage, { label: string; badge: string }> = {
  todo: { label: 'Por hacer', badge: 'bg-red-50 text-red-700' },
  to_send: { label: 'Por enviar', badge: 'bg-amber-50 text-amber-700' },
  sent: { label: 'Enviada', badge: 'bg-violet-50 text-violet-700' },
  won: { label: 'Aceptada', badge: 'bg-emerald-50 text-emerald-700' },
  lost: { label: 'Rechazada', badge: 'bg-gray-100 text-gray-600' },
};

export const PENDING_STAGES: QuoteStage[] = ['todo', 'to_send'];

export type StageFilter = 'pending' | 'done' | 'all' | QuoteStage;

export const VIEW_TABS: { key: StageFilter; label: string }[] = [
  { key: 'pending', label: 'Pendientes' },
  { key: 'done', label: 'Hechas' },
  { key: 'all', label: 'Todas' },
];

/** Tarjetas de resumen: cada una filtra por su etapa. */
export const SUMMARY_CARDS: { stage: QuoteStage; label: string; hint: string; accent: string }[] = [
  { stage: 'todo', label: 'Por hacer', hint: 'Pidieron precio y no hay cotización', accent: 'text-red-600' },
  { stage: 'to_send', label: 'Por enviar', hint: 'En borrador, falta mandarla', accent: 'text-amber-600' },
  { stage: 'sent', label: 'Enviadas', hint: 'Esperando al cliente', accent: 'text-violet-600' },
  { stage: 'won', label: 'Aceptadas', hint: 'Ya dijeron que sí', accent: 'text-emerald-600' },
];

/** Días de espera a partir de los cuales una pendiente se marca. */
export const WAIT_WARNING_DAYS = 2;
export const WAIT_LATE_DAYS = 5;
