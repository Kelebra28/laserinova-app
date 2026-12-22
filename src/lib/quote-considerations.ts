import { isSeasonalNoticeActive } from '@/lib/agents/seasonal-notice';

const DELIVERY_TIME = '- Tiempo de entrega: de 4 a 5 días hábiles.';
/** Temporal: vence junto con el aviso del bot (ver seasonal-notice.ts). */
const DELIVERY_TIME_SEASONAL =
  '- Tiempo de entrega: de 4 a 5 días hábiles, contados a partir del lunes 4 de enero de 2027. Por inventario, los trabajos nuevos inician en esa fecha.';

const OTHER_CONSIDERATIONS = [
  '- Formato de diseño: Se solicita que el cliente proporcione los diseños en formato vectorial (AI, CDR, SVG, PDF), o en alta resolución (JPG, PNG) si no es vectorial, para garantizar la calidad del grabado, corte e impresión.',
  '- 50% anticipo, 50% al programar envío o entrega.',
  '- El costo puede variar si hay cambios en medidas o diseño.',
  '- No incluye gastos de envío.',
  '- Vigencia de cotización 7 días.',
];

/** Aún sin aprobar. El trabajo de las aprobadas o en producción no se recorre a enero. */
const UNAPPROVED_STATUSES = ['DRAFT', 'CALCULATED', 'SENT'];

/** Términos del PDF: los que escribió el equipo o, si no hay, los de por defecto. */
export function getQuoteConsiderations(
  quote: { visibleConsiderations?: string | null; status?: string | null },
  now: Date = new Date(),
): string {
  if (quote.visibleConsiderations) return quote.visibleConsiderations;
  const seasonal = isSeasonalNoticeActive(now) && UNAPPROVED_STATUSES.includes(quote.status || 'DRAFT');
  return [seasonal ? DELIVERY_TIME_SEASONAL : DELIVERY_TIME, ...OTHER_CONSIDERATIONS].join('\n');
}
