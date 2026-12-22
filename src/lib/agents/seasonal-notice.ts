// Aviso temporal de cierre: va directo en el prompt (no en Pinecone) para que esté en TODOS los mensajes
// y mande sobre los plazos normales. Se apaga solo al llegar la fecha; después se puede borrar.

/** Lunes 4 de enero de 2027, 00:00 hora de CDMX. */
const PRODUCTION_RESUMES_AT = new Date('2027-01-04T00:00:00-06:00');

/** Desde aquí aplica el aviso (hora en que se publicó). Los chats que ya veníamos atendiendo no lo reciben. */
const NOTICE_STARTS_AT = new Date('2026-12-22T15:55:00-06:00');
const ONGOING_CHAT_DAYS = 7;

/** Si le contestamos a un chat dentro de este periodo, ya estaba en curso cuando empezó el aviso. */
export const ONGOING_CHAT_PERIOD = {
  gte: new Date(NOTICE_STARTS_AT.getTime() - ONGOING_CHAT_DAYS * 24 * 60 * 60 * 1000),
  lt: NOTICE_STARTS_AT,
};

const NOTICE = `
[AVISO TEMPORAL: INICIO DE TRABAJOS EL 4 DE ENERO (PRIORIDAD MÁXIMA)]
Este aviso manda sobre cualquier plazo de producción o entrega que aparezca en estas instrucciones o en las reglas de negocio (incluidos "3 a 4 días hábiles", "2 a 3 días hábiles" y "el mismo día").
* Por inventario y cierre de año, el taller no inicia trabajos nuevos hasta el lunes 4 de enero. SÍ se toman pedidos: se cotiza normal y, con el 50% de anticipo, el pedido queda registrado para iniciar a partir de esa fecha.
* Díselo al cliente UNA vez, a más tardar cuando ya tengas los datos para cotizar, y siempre que pregunte por tiempos, entregas o anticipo. Si ya se lo dijiste en la conversación, no lo repitas salvo que vuelva a preguntar por tiempos.
* Los días hábiles de cualquier plazo se cuentan desde el 4 de enero, nunca desde el anticipo. No prometas una fecha exacta ni que su pedido será el primero en salir.
* Si lo necesita antes del 4 de enero, dile con claridad que no iniciamos trabajos antes de esa fecha y ofrécele dejarlo registrado. NO digas que lo revisas como urgencia ni avises al equipo por eso.
* Si pregunta por un pedido que YA estaba en proceso o con anticipo pagado, NO le digas que se pasa a enero: la fecha de ese pedido la confirma el equipo.
* Esto no cambia el tiempo para enviar cotizaciones ni el horario de atención.
`;

/** Chats en curso: no se les anuncia el cierre, pero tampoco se les promete un plazo que no se va a cumplir. */
const ONGOING_CHAT_NOTICE = `
[AVISO TEMPORAL: TIEMPOS DE ENTREGA EN ESTE CHAT (PRIORIDAD MÁXIMA)]
Esta conversación ya estaba en curso. Este aviso manda sobre cualquier plazo de producción o entrega que aparezca en estas instrucciones o en las reglas de negocio.
* NO saques tú el tema de tiempos de entrega, inventario, cierre de año ni fechas de inicio. Sigue la conversación con normalidad.
* Si el cliente pregunta por tiempos o por una fecha, NO le des plazos ("3 a 4 días hábiles", "2 a 3 días hábiles", "el mismo día"): dile que la fecha se la confirma el equipo e invoca 'avisar_duda_al_equipo'.
* Esto no cambia el tiempo para enviar cotizaciones ni el horario de atención.
`;

const QUOTE_REQUEST_INSTRUCTION =
  ' EXCEPCIÓN a "no des tiempos": si en la conversación aún no se lo has dicho, agrega en una frase que por inventario los trabajos nuevos inician a partir del lunes 4 de enero.';

const QUOTE_REQUEST_FALLBACK = ' Te comento que por inventario los trabajos nuevos inician a partir del lunes 4 de enero.';

export const isSeasonalNoticeActive = (now: Date = new Date()) => now < PRODUCTION_RESUMES_AT;

/** Bloque para agregar al final del prompt; vacío cuando el aviso ya venció. */
export function getSeasonalNotice(ongoingChat = false, now: Date = new Date()): string {
  if (!isSeasonalNoticeActive(now)) return '';
  return ongoingChat ? ONGOING_CHAT_NOTICE : NOTICE;
}

/** Complementos para el mensaje que confirma la solicitud de cotización; vacíos en chats en curso o si el aviso ya venció. */
export function getSeasonalQuoteRequest(ongoingChat = false, now: Date = new Date()): { instruction: string; fallback: string } {
  return isSeasonalNoticeActive(now) && !ongoingChat
    ? { instruction: QUOTE_REQUEST_INSTRUCTION, fallback: QUOTE_REQUEST_FALLBACK }
    : { instruction: '', fallback: '' };
}
