import { prisma } from '@/lib/prisma';
import { WINDOW_MS, windowState } from '@/lib/whatsapp-window';
import { toTemplateVariable } from '@/lib/admin-alert';
import { REPLY_HINT } from '@/lib/doubt-reply';
import { saveDoubtRefs } from '@/server/services/doubt-ref.service';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { GoogleGenerativeAI, FunctionDeclaration, SchemaType } from '@google/generative-ai';
import { suggestionTag, type SuggestionDecision } from '@/server/services/quote-suggestion.service';
import { notificationEmitter } from '@/lib/notification-emitter';
import { getSecretarySystemPrompt } from '@/lib/agents/secretary/prompt';
import { getRelevantRules } from '@/lib/agents/secretary/knowledge-base';
import { executeChalanEstimate } from '@/lib/agents/chalan';
import { sendPushToAdmins } from '@/lib/push';
import { generateQuotePDF } from '@/lib/pdf';
import { resolveProductUnitPrice, modelCostKey } from '@/lib/calculations';
import { productSpecs, productSpecsLines } from '@/lib/product-specs';
import { proposeQuantityChange } from './quote-quantity.service';
import { getProductPricingGlobals, getModelMaxCostMap } from '@/lib/product-pricing';

const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

export async function sendMessageToMeta(to: string, messageData: any) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.error("Faltan variables de entorno para WhatsApp API");
    return null;
  }

  const url = `https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/messages`;

  // Meta entrega los números de México como 521XXXXXXXXXX, pero la lista de destinatarios
  // (y el formato oficial actual) usa 52XXXXXXXXXX. Sin esto responde #131030.
  const normalizedTo = to.replace(/^521(\d{10})$/, '52$1');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalizedTo,
      ...messageData
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    console.error('Error enviando mensaje a Meta:', data);
    throw new Error(data.error?.message || 'Error desconocido al enviar mensaje');
  }

  return data;
}

/** Sube un documento (ej. PDF de cotización) a Meta y lo manda al número; devuelve el id del mensaje. */
/** Sube un archivo a Meta y devuelve su media id (sirve para mensajes normales y para encabezados de plantilla). */
async function uploadMediaToMeta(buffer: Buffer, filename: string, mimeType: string): Promise<string> {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) throw new Error('Faltan variables de entorno para WhatsApp API');

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), filename);
  form.append('type', mimeType);
  form.append('messaging_product', 'whatsapp');

  const uploadRes = await fetch(`https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` },
    body: form,
  });
  const upload = await uploadRes.json();
  if (!uploadRes.ok) throw new Error(upload.error?.message || 'Error subiendo el archivo a Meta');
  return upload.id as string;
}

export async function sendDocumentToMeta(to: string, buffer: Buffer, filename: string, caption?: string, mimeType = 'application/pdf') {
  const mediaId = await uploadMediaToMeta(buffer, filename, mimeType);
  const sent = await sendMessageToMeta(to, {
    type: 'document',
    document: { id: mediaId, filename, ...(caption ? { caption } : {}) },
  });
  return (sent?.messages?.[0]?.id as string | undefined) ?? null;
}

// Formatos que WhatsApp acepta como cada tipo de mensaje; lo demás viaja como documento (como en la app).
const META_IMAGE = ['image/jpeg', 'image/png'];
const META_VIDEO = ['video/mp4', 'video/3gpp'];
const META_AUDIO = ['audio/aac', 'audio/mp4', 'audio/mpeg', 'audio/amr', 'audio/ogg'];
const EXT_MIME: Record<string, string> = {
  xml: 'text/xml', csv: 'text/csv', txt: 'text/plain', json: 'application/json', zip: 'application/zip',
  rar: 'application/vnd.rar', dxf: 'application/dxf', svg: 'image/svg+xml',
};

/** Decide cómo mandar un archivo: tipo de mensaje de Meta y mime con el que se sube (con alternativas si Meta lo rechaza). */
function planMetaMedia(filename: string, mimeType: string) {
  const mime = (mimeType || '').split(';')[0].trim().toLowerCase();
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : '';
  if (META_IMAGE.includes(mime)) return { kind: 'image' as const, mimes: [mime] };
  if (META_VIDEO.includes(mime)) return { kind: 'video' as const, mimes: [mime] };
  if (META_AUDIO.includes(mime)) return { kind: 'audio' as const, mimes: [mime] };
  const first = !mime || mime === 'application/octet-stream' ? (EXT_MIME[ext] || 'application/octet-stream') : mime;
  // Meta rechaza algunos mimes de documento (xml, dxf, zip…): se reintenta como texto plano y como binario genérico.
  const mimes = [...new Set([first, 'text/plain', 'application/octet-stream'])];
  return { kind: 'document' as const, mimes };
}

/** Sube un archivo cualquiera y lo manda por WhatsApp como foto, video, audio o documento. */
export async function sendMediaToMeta(to: string, buffer: Buffer, filename: string, mimeType: string, caption?: string) {
  const plan = planMetaMedia(filename, mimeType);
  let mediaId: string | null = null;
  let lastError: unknown;
  for (const mime of plan.mimes) {
    try {
      mediaId = await uploadMediaToMeta(buffer, filename, mime);
      break;
    } catch (e) {
      lastError = e;
    }
  }
  if (!mediaId) throw lastError instanceof Error ? lastError : new Error('Error subiendo el archivo a Meta');

  const payload =
    plan.kind === 'audio' ? { id: mediaId } // el audio no admite pie de foto
    : plan.kind === 'document' ? { id: mediaId, filename, ...(caption ? { caption } : {}) }
    : { id: mediaId, ...(caption ? { caption } : {}) };
  const sent = await sendMessageToMeta(to, { type: plan.kind, [plan.kind]: payload });
  if (!sent?.messages?.[0]?.id) throw new Error('WhatsApp no confirmó el envío');
  return { kind: plan.kind, messageId: sent.messages[0].id as string };
}

/**
 * Cotización fuera de la ventana de 24 h: plantilla aprobada WHATSAPP_QUOTE_TEMPLATE con el PDF como
 * encabezado (DOCUMENT) y dos variables en el cuerpo: {{1}} folio y {{2}} total.
 */
async function sendQuoteTemplateToMeta(to: string, buffer: Buffer, filename: string, folio: string, totalText: string) {
  const template = process.env.WHATSAPP_QUOTE_TEMPLATE;
  if (!template) throw new Error('No está configurada la plantilla de cotización (WHATSAPP_QUOTE_TEMPLATE).');
  const mediaId = await uploadMediaToMeta(buffer, filename, 'application/pdf');
  const sent = await sendMessageToMeta(to, {
    type: 'template',
    template: {
      name: template,
      language: { code: process.env.WHATSAPP_QUOTE_TEMPLATE_LANG || 'es_MX' },
      components: [
        { type: 'header', parameters: [{ type: 'document', document: { id: mediaId, filename } }] },
        { type: 'body', parameters: [{ type: 'text', text: folio }, { type: 'text', text: totalText }] },
      ],
    },
  });
  return (sent?.messages?.[0]?.id as string | undefined) ?? null;
}

export async function quoteTemplateConfigured() {
  return !!process.env.WHATSAPP_QUOTE_TEMPLATE;
}

/** Último mensaje del cliente y si sigue abierta la ventana de 24 h de WhatsApp. */
export async function getContactWindow(contactId: string) {
  const last = await prisma.whatsAppMessage.findFirst({
    where: { contactId, direction: 'INBOUND', type: { not: 'REACTION' } },
    orderBy: { timestamp: 'desc' },
    select: { timestamp: true },
  });
  const lastInboundAt = last?.timestamp ?? null;
  const open = !!lastInboundAt && Date.now() - lastInboundAt.getTime() < WINDOW_MS;
  return { lastInboundAt, open };
}

/**
 * ¿Este teléfono es de un administrador (ADMIN_ALERT_PHONE)? Se compara por los últimos 10 dígitos
 * porque Meta entrega los números de México como 521XXXXXXXXXX y la variable suele ir como 52XXXXXXXXXX.
 */
export function isAdminPhone(phone: string): boolean {
  const last10 = (p: string) => p.replace(/\D/g, '').slice(-10);
  const mine = last10(phone);
  if (mine.length < 10) return false;
  return (process.env.ADMIN_ALERT_PHONE || '').split(',').map(p => last10(p.trim())).some(p => p === mine);
}

/**
 * Último mensaje del cliente (INBOUND) por contacto, para saber si sigue abierta la ventana
 * de 24 h de WhatsApp. Las reacciones no cuentan como mensaje para Meta.
 */
export async function lastInboundByContact(): Promise<Map<string, Date>> {
  const rows = await prisma.whatsAppMessage.groupBy({
    by: ['contactId'],
    where: { direction: 'INBOUND', type: { not: 'REACTION' } },
    _max: { timestamp: true },
  });
  return new Map(rows.filter(r => r._max.timestamp).map(r => [r.contactId, r._max.timestamp as Date]));
}

/** Enlace que abre una cotización dentro del CRM. */
export function quoteLink(quoteId: string) {
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'https://app.laserinova.com').replace(/\/$/, '');
  return `${base}/dashboard/quotes/${quoteId}`;
}

/** Ruta relativa del chat (para push: abre en el mismo origen de la PWA instalada). */
function conversationPath(contactId: string) {
  return `/dashboard/chats?c=${contactId}`;
}

/** Enlace que abre la conversación dentro del CRM (la PWA instalada lo captura en Android). */
export function conversationLink(contactId: string) {
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'https://app.laserinova.com').replace(/\/$/, '');
  return `${base}/dashboard/chats?c=${contactId}`;
}

/** Resumen corto de la conversación para el aviso al administrador; si falla devuelve null. */
async function quickConversationSummary(contactId: string): Promise<string | null> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    const messages = await prisma.whatsAppMessage.findMany({
      where: { contactId, type: 'TEXT' },
      orderBy: { timestamp: 'desc' },
      take: 25,
    });
    const transcript = messages
      .reverse()
      .map(m => `${m.direction === 'INBOUND' ? 'Cliente' : 'Bot'}: ${m.content}`)
      .join('\n');
    if (!transcript.trim()) return null;

    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: 'gemini-3.5-flash' });
    const result = await model.generateContent(
      `Resume en máximo 4 líneas cortas, en español y sin Markdown, esta conversación de un cliente con el bot de Laser Inova (corte y grabado láser, impresión). Indica qué quiere el cliente y qué falta por resolver.\n\n${transcript}`
    );
    return result.response.text().trim();
  } catch (e) {
    console.warn('No se pudo generar el resumen para el aviso:', e);
    return null;
  }
}

/** Se da por cerrada la ventana un poco antes: un texto libre mandado al filo se puede perder. */
const ADMIN_WINDOW_MARGIN_MS = 10 * 60 * 1000;

/** ¿El administrador escribió al bot en las últimas 24 h? Si no se puede consultar, se asume que sí. */
async function isAdminWindowOpen(phone: string): Promise<boolean> {
  try {
    const last = await prisma.whatsAppMessage.findFirst({
      where: { direction: 'INBOUND', type: { not: 'REACTION' }, contact: { phone: { endsWith: phone.replace(/\D/g, '').slice(-10) } } },
      orderBy: { timestamp: 'desc' },
      select: { timestamp: true },
    });
    return windowState(last?.timestamp, Date.now() + ADMIN_WINDOW_MARGIN_MS).kind === 'open';
  } catch (e) {
    console.warn('No se pudo revisar la ventana de 24 h del administrador:', e);
    return true;
  }
}

/**
 * Avisa al administrador por push (PWA) y por WhatsApp (alertas de cotización y transferencias a humano).
 * Los números van en ADMIN_ALERT_PHONE separados por coma (ej. 52XXXXXXXXXX,52XXXXXXXXXX). Meta solo entrega texto libre si el administrador
 * escribió al número del bot en las últimas 24 h. Fuera de esa ventana puede aceptar el envío y descartarlo después, así que
 * no basta con esperar el error: se revisa la ventana antes y se usa la plantilla aprobada WHATSAPP_ADMIN_TEMPLATE
 * (una sola variable en el cuerpo, ej. "Aviso Laser Inova: {{1}}"). Si el primer formato se rechaza, se intenta el otro.
 */
export async function notifyAdmin(text: string, url?: string): Promise<{ phone: string; messageId: string }[]> {
  const sent: { phone: string; messageId: string }[] = [];
  const [title, ...rest] = text.split('\n').filter(Boolean);
  await sendPushToAdmins({ title: title.slice(0, 80), body: rest.join(' · ').slice(0, 180), url, tag: 'admin-alert' });

  const phones = (process.env.ADMIN_ALERT_PHONE || '').split(',').map(p => p.trim()).filter(Boolean);
  if (phones.length === 0) {
    console.warn("ADMIN_ALERT_PHONE no configurado: no se envió el aviso por WhatsApp al administrador.");
    return sent;
  }
  const template = process.env.WHATSAPP_ADMIN_TEMPLATE;
  const freeText = { type: 'text', text: { body: text } };
  const templated = template ? {
    type: 'template',
    template: {
      name: template,
      language: { code: process.env.WHATSAPP_ADMIN_TEMPLATE_LANG || 'es_MX' },
      components: [{ type: 'body', parameters: [{ type: 'text', text: toTemplateVariable(text) }] }],
    },
  } : null;

  await Promise.all(phones.map(async (adminPhone) => {
    const windowOpen = await isAdminWindowOpen(adminPhone);
    if (!windowOpen && !templated) console.warn('WHATSAPP_ADMIN_TEMPLATE no configurada: el aviso fuera de las 24 h puede no llegar.');
    const attempts = !templated ? [freeText] : windowOpen ? [freeText, templated] : [templated, freeText];
    for (const message of attempts) {
      try {
        const res = await sendMessageToMeta(adminPhone, message);
        const messageId = res?.messages?.[0]?.id;
        if (messageId) sent.push({ phone: adminPhone, messageId });
        return;
      } catch (e) {
        console.warn(`Aviso a administrador (${message.type}) falló:`, e);
      }
    }
  }));
  return sent;
}

export async function downloadAndCompressMedia(mediaId: string): Promise<string | null> {
  if (!WHATSAPP_TOKEN) return null;

  try {
    const { mkdir, writeFile } = await import('fs/promises');
    const { join } = await import('path');
    
    // 1. Obtener la URL del media
    const urlResponse = await fetch(`https://graph.facebook.com/v19.0/${mediaId}`, {
      headers: { 'Authorization': `Bearer ${WHATSAPP_TOKEN}` }
    });
    const urlData = await urlResponse.json();
    
    if (!urlData.url) {
      throw new Error(`No se pudo obtener la URL del media (Meta respondió ${urlResponse.status}): ${JSON.stringify(urlData.error || urlData)}`);
    }

    // 2. Descargar el archivo
    const mediaResponse = await fetch(urlData.url, {
      headers: { 'Authorization': `Bearer ${WHATSAPP_TOKEN}` }
    });
    
    if (!mediaResponse.ok) {
      throw new Error(`No se pudo descargar el media de Meta (HTTP ${mediaResponse.status})`);
    }

    const arrayBuffer = await mediaResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer as ArrayBuffer);

    let mimeType = urlData.mime_type;
    let folder = 'docs';
    let extension = 'bin';
    let finalBuffer: any = buffer;
    
    // 3. Categorizar y comprimir
    if (mimeType.startsWith('image/')) {
      folder = 'images';
      extension = 'webp';
      finalBuffer = await sharp(buffer)
        .webp({ quality: 80 })
        .resize({ width: 1200, withoutEnlargement: true })
        .toBuffer();
    } else if (mimeType.includes('audio/')) {
      folder = 'audio';
      extension = 'ogg'; // WhatsApp usa ogg
    } else if (mimeType.includes('video/')) {
      folder = 'video';
      extension = 'mp4';
    } else if (mimeType.includes('pdf')) {
      extension = 'pdf';
    }

    // 4. Guardar archivo en Vercel Blob
    const { put } = await import('@vercel/blob');
    const uniqueId = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const pathname = `uploads/whatsapp/${folder}/${uniqueId}.${extension}`;

    const blob = await put(pathname, finalBuffer, {
      access: 'public',
      contentType: mimeType || 'application/octet-stream',
    });

    // 5. Retornar el enlace público permanente
    return blob.url;

  } catch (error) {
    console.error('Error procesando media:', error);
    return null;
  }
}

export async function processIncomingMessage(entry: any) {
  const changes = entry.changes?.[0]?.value;
  if (!changes) return null;

  const metadata = changes.metadata;
  const messages = changes.messages;
  const contacts = changes.contacts;

  // Manejar estado de mensajes (leído, entregado)
  if (changes.statuses && changes.statuses.length > 0) {
    const statusObj = changes.statuses[0];
    await prisma.whatsAppMessage.updateMany({
      where: { messageId: statusObj.id },
      data: { status: statusObj.status.toUpperCase() }
    });
    if (statusObj.status === 'failed') await reportFailedQuoteDelivery(statusObj).catch(e => console.error('Aviso de cotización fallida:', e));
    return { type: 'status', data: statusObj };
  }

  if (!messages || messages.length === 0) return null;

  const msg = messages[0];
  const senderPhone = msg.from;
  const senderProfileName = contacts?.[0]?.profile?.name || "Desconocido";

  // Buscar o crear contacto
  let contact = await prisma.whatsAppContact.findUnique({
    where: { phone: senderPhone }
  });

  if (!contact) {
    contact = await prisma.whatsAppContact.create({
      data: {
        phone: senderPhone,
        name: senderProfileName,
        botMode: true,
      }
    });
  }

  // Los administradores hablan con el bot de gestión (whatsapp-admin.service), no con el bot de clientes.
  const isAdmin = isAdminPhone(senderPhone);
  if (isAdmin && contact.botMode) {
    contact = await prisma.whatsAppContact.update({ where: { id: contact.id }, data: { botMode: false } });
  }

  // Comprobar si el mensaje ya fue procesado
  const existingMsg = await prisma.whatsAppMessage.findUnique({
    where: { messageId: msg.id }
  });
  
  if (existingMsg) return null;

  let messageContent = '';
  let mediaUrl = null;
  let mimeType = null;
  let type = 'TEXT';
  let skipBot = false;

  if (msg.type === 'text') {
    messageContent = msg.text.body;

    // Si el cliente respondió citando un mensaje (reply de WhatsApp), Meta manda solo su id en context.id.
    // Buscamos ese mensaje para que el bot sepa a qué producto o mensaje se refiere.
    if (msg.context?.id) {
      const quoted = await prisma.whatsAppMessage.findUnique({
        where: { messageId: msg.context.id },
        select: { content: true },
      });
      if (quoted?.content) {
        const quotedText = quoted.content.replace(/\s*\n\s*/g, ' · ').slice(0, 200);
        messageContent = `↪️ En respuesta a «${quotedText}»\n${messageContent}`;
      }
    }
  } else if (msg.type === 'reaction') {
    // Como en WhatsApp: la reacción se pega al mensaje original (no es un mensaje nuevo ni se le responde).
    const targetId = msg.reaction?.message_id;
    const emoji: string | null = msg.reaction?.emoji || null; // vacío = el cliente quitó la reacción
    const target = targetId
      ? await prisma.whatsAppMessage.findUnique({ where: { messageId: targetId }, select: { id: true, content: true } })
      : null;
    if (!target) return null;

    await prisma.whatsAppMessage.update({ where: { id: target.id }, data: { reaction: emoji } });
    await notificationEmitter.emit('whatsapp_reaction', { id: target.id, contactId: contact.id, reaction: emoji });

    if (emoji && !isAdminPhone(senderPhone) && !contact.name?.includes('Simulador')) {
      const preview = target.content?.replace(/\s*\n\s*/g, ' ').slice(0, 80);
      await sendPushToAdmins({
        title: `${emoji} ${contact.name || `+${contact.phone}`}`,
        body: preview ? `Reaccionó a «${preview}»` : 'Reaccionó a un mensaje',
        url: conversationPath(contact.id),
        tag: `chat-${contact.id}`,
      });
    }
    return null;
  } else if (msg.type === 'sticker') {
    // El sticker llega como imagen webp: se guarda como imagen y no se le responde.
    skipBot = true;
    type = 'IMAGE';
    mediaUrl = await downloadAndCompressMedia(msg.sticker.id);
    mimeType = msg.sticker.mime_type || 'image/webp';
    messageContent = '🎭 Sticker';
  } else if (['image', 'document', 'audio', 'voice'].includes(msg.type)) {
    const mediaObj = msg[msg.type];
    type = msg.type.toUpperCase();
    if (type === 'VOICE') type = 'AUDIO'; // Normalizar
    
    mediaUrl = await downloadAndCompressMedia(mediaObj.id);
    mimeType = mediaObj.mime_type;
    
    if (msg.type === 'document') {
      messageContent = mediaObj.filename || 'Documento adjunto';
    } else if (mediaObj.caption) {
      // Texto que el cliente escribe junto a la foto: sin esto el bot no sabe qué pregunta.
      messageContent = mediaObj.caption;
    }
  }

  // Tipos que no manejamos (video, ubicación, contacto, botones...): se deja un texto descriptivo para que el bot no reciba un mensaje vacío.
  if (!messageContent && type === 'TEXT') {
    if (msg.type === 'video') messageContent = '[El cliente envió un video]';
    else if (msg.type === 'location') messageContent = `[El cliente compartió una ubicación${msg.location?.name ? `: ${msg.location.name}` : ''}]`;
    else if (msg.type === 'contacts') messageContent = '[El cliente compartió un contacto]';
    else if (msg.type === 'interactive') messageContent = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || '[El cliente respondió un botón]';
    else if (msg.type === 'button') messageContent = msg.button?.text || '[El cliente respondió un botón]';
    else messageContent = `[El cliente envió un mensaje de tipo "${msg.type}" que no se puede mostrar]`;
  }

  const savedMessage = await prisma.whatsAppMessage.create({
    data: {
      contactId: contact.id,
      messageId: msg.id,
      direction: 'INBOUND',
      type: type,
      content: messageContent,
      mediaUrl: mediaUrl,
      mimeType: mimeType,
      status: 'DELIVERED',
      timestamp: new Date(parseInt(msg.timestamp) * 1000)
    }
  });

  // Push a los admins: quién escribe y qué dice (el simulador y los propios admins no avisan).
  if (!isAdmin && !contact.archived && !contact.name?.includes('Simulador')) {
    const label = { IMAGE: skipBot ? '' : '📷 Foto', AUDIO: '🎤 Audio', DOCUMENT: '📄 Documento' }[type as string];
    const preview = messageContent.replace(/\s*\n\s*/g, ' ').slice(0, 160);
    const body = label ? (preview ? `${label}: ${preview}` : label) : preview || 'Nuevo mensaje';
    await sendPushToAdmins({
      title: `💬 ${contact.name || `+${contact.phone}`}`,
      body,
      url: conversationPath(contact.id),
      tag: `chat-${contact.id}`,
    });
  }

  // replyToId: mensaje que se citó (así el administrador contesta la duda de un cliente).
  return { type: 'message', message: savedMessage, contact, skipBot, isAdmin, replyToId: (msg.context?.id as string | undefined) || null };
}

// Mensajes del cliente que disparan al bot (los stickers se guardan como IMAGE pero no lo disparan).
const BOT_TRIGGER_TYPES = ['TEXT', 'IMAGE', 'AUDIO', 'DOCUMENT'];

async function latestBotTriggerMessage(contactId: string) {
  return prisma.whatsAppMessage.findFirst({
    where: {
      contactId,
      direction: 'INBOUND',
      type: { in: BOT_TRIGGER_TYPES },
      NOT: { content: '🎭 Sticker' },
    },
    orderBy: { timestamp: 'desc' },
    select: { id: true, timestamp: true },
  });
}

/**
 * Agrupa mensajes seguidos del cliente. En serverless no hay timers persistentes, así que:
 * cada llamada espera `debounceMs` y luego revisa en la BD si llegó un mensaje más nuevo
 * (entonces esa otra llamada se encarga). Si el mensaje ya quedó contestado lo decide
 * runAIAgentResponse con el candado tomado, que es cuando el historial ya no cambia.
 * Devuelve true si esta llamada debe seguir y responder.
 */
async function shouldRespondAfterDebounce(contactId: string, debounceMs: number): Promise<boolean> {
  const mine = await latestBotTriggerMessage(contactId);
  if (!mine) return true;

  await new Promise((resolve) => setTimeout(resolve, debounceMs));

  const latest = await latestBotTriggerMessage(contactId);
  return !latest || latest.id === mine.id; // llegó otro mensaje: responde la llamada de ese
}

// Candado por contacto: una sola respuesta del bot a la vez. Sin él, si el cliente escribe
// mientras el bot sigue armando la respuesta anterior, dos corridas se enciman (avisos
// duplicados al equipo, historial que termina en turno del bot y Gemini lo rechaza).
const BOT_LOCK_TTL_MS = 90 * 1000; // por si una corrida muere sin soltarlo
const BOT_LOCK_WAIT_MS = 45 * 1000;

async function tryAcquireBotLock(contactId: string): Promise<Date | null> {
  const lockedUntil = new Date(Date.now() + BOT_LOCK_TTL_MS);
  try {
    await prisma.whatsAppBotLock.create({ data: { contactId, lockedUntil } });
    return lockedUntil;
  } catch (e) {
    if ((e as { code?: string } | null)?.code !== 'P2002') throw e; // P2002 = ya hay candado para este contacto
  }
  // Candado vencido (la corrida anterior murió): se lo queda quien lo actualice primero.
  const taken = await prisma.whatsAppBotLock.updateMany({
    where: { contactId, lockedUntil: { lt: new Date() } },
    data: { lockedUntil },
  });
  return taken.count === 1 ? lockedUntil : null;
}

/**
 * Espera su turno para contestarle a este contacto. Devuelve la marca del candado (para soltarlo)
 * o null si no se pudo tomar: falta la tabla o se agotó la espera. En ese caso se contesta
 * de todos modos, porque es peor dejar al cliente sin respuesta que arriesgar un encimado.
 */
async function acquireBotLock(contactId: string): Promise<Date | null> {
  const deadline = Date.now() + BOT_LOCK_WAIT_MS;
  try {
    for (;;) {
      const lock = await tryAcquireBotLock(contactId);
      if (lock) return lock;
      if (Date.now() >= deadline) {
        console.warn(`[BOT] Candado ocupado más de ${BOT_LOCK_WAIT_MS / 1000}s para ${contactId}; se contesta sin candado.`);
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  } catch (e) {
    console.error('[BOT] No se pudo usar el candado (¿falta la tabla WhatsAppBotLock?); se contesta sin candado:', e);
    return null;
  }
}

async function releaseBotLock(contactId: string, lock: Date) {
  // Solo suelta el suyo: si venció y otra corrida lo tomó, lockedUntil ya es otro.
  await prisma.whatsAppBotLock
    .deleteMany({ where: { contactId, lockedUntil: lock } })
    .catch((e) => console.error('[BOT] No se pudo soltar el candado:', e));
}

// Notas INTERNAL que son instrucciones del sistema para el bot: van a Gemini como turno
// 'user'. El resto de notas internas y lo que ya se le mandó al cliente van como 'model'.
const SYSTEM_INSTRUCTION_PREFIX = '[INSTRUCCIÓN INTERNA DEL SISTEMA]';
const SYSTEM_NOTE_PREFIX = '[NOTA INTERNA DEL SISTEMA]';

/**
 * El bot guarda en aiTrace.upTo el último mensaje del cliente que alcanzó a leer. Si el cliente
 * escribió mientras el bot armaba esa respuesta, su mensaje queda ANTES de la respuesta al ordenar
 * por hora, aunque el bot nunca lo vio. Aquí se recoloca después de esa respuesta para que la
 * siguiente corrida lo conteste en vez de darlo por atendido.
 */
function moveUnseenClientMessagesAfterReply<T extends { id: string; direction: string; aiTrace: string | null }>(msgs: T[]): T[] {
  for (let r = msgs.length - 1; r >= 0; r--) {
    const reply = msgs[r];
    if (reply.direction !== 'OUTBOUND' || !reply.aiTrace) continue;

    let upTo: unknown;
    try { upTo = JSON.parse(reply.aiTrace).upTo; } catch { /* aiTrace viejo o ilegible */ }
    const seenIdx = typeof upTo === 'string' ? msgs.findIndex((m) => m.id === upTo) : -1;
    if (seenIdx < 0 || seenIdx > r) return msgs;

    const unseen = msgs.slice(seenIdx + 1, r).filter((m) => m.direction === 'INBOUND');
    if (unseen.length === 0) return msgs;
    const rest = msgs.filter((m) => !unseen.includes(m));
    const at = rest.indexOf(reply) + 1;
    return [...rest.slice(0, at), ...unseen, ...rest.slice(at)];
  }
  return msgs;
}

const BOT_FAILURE_MARKER = '⚠️ Falla del bot';
const BOT_FAILURE_ALERT_COOLDOWN_MS = 10 * 60 * 1000;

/**
 * El bot falló al contestar: avisa a los administradores (WhatsApp + push) y deja una nota
 * interna en el chat. NO escribe nada al cliente. Para no spamear mientras Gemini siga caído,
 * solo avisa una vez por contacto cada 10 minutos (la nota interna sirve de marca).
 */
/** Link de la tienda web que el bot le manda al cliente (configurable con STORE_URL). */
function getStoreUrl() {
  return (process.env.STORE_URL || 'https://www.laserinova.com/tienda').trim();
}

async function reportBotFailure(contact: { id: string; name: string | null; phone: string }, error: unknown) {
  try {
    if (contact.name?.includes('Simulador')) return;

    const recent = await prisma.whatsAppMessage.findFirst({
      where: {
        contactId: contact.id,
        direction: 'INTERNAL',
        content: { startsWith: BOT_FAILURE_MARKER },
        timestamp: { gt: new Date(Date.now() - BOT_FAILURE_ALERT_COOLDOWN_MS) },
      },
      select: { id: true },
    });
    if (recent) return;

    const detail = (error instanceof Error ? error.message : String(error)).replace(/\s+/g, ' ').slice(0, 200);
    await prisma.whatsAppMessage.create({
      data: {
        contactId: contact.id,
        messageId: `bot_failure_${Date.now()}`,
        direction: 'INTERNAL',
        type: 'TEXT',
        content: `${BOT_FAILURE_MARKER}: no pudo contestar este mensaje (${detail}). El cliente no recibió ningún aviso.`,
        status: 'SENT',
      },
    });

    await notifyAdmin(
      [
        `⚠️ El bot dejó de funcionar con ${contact.name || 'un cliente'}`,
        `Tel: +${contact.phone}`,
        `No pudo contestar su último mensaje y el cliente NO recibió ningún aviso. Contéstale tú desde el CRM.`,
        `Error: ${detail}`,
      ].join('\n'),
      '/dashboard/chats'
    );
  } catch (e) {
    console.error('No se pudo avisar de la falla del bot:', e);
  }
}

/**
 * Meta acepta el envío y minutos después avisa que falló (p. ej. 131047 por la ventana de 24 h).
 * Si lo que falló es el PDF de una cotización, se avisa a los administradores para que no quede
 * como "enviada" sin que nadie se entere.
 */
async function reportFailedQuoteDelivery(statusObj: any) {
  const msg = await prisma.whatsAppMessage.findUnique({
    where: { messageId: statusObj.id },
    include: { contact: true },
  });
  if (!msg || msg.direction !== 'OUTBOUND' || msg.type !== 'DOCUMENT' || !msg.content?.startsWith('Cotización ')) return;
  const folio = msg.content.slice('Cotización '.length).trim();
  const err = statusObj.errors?.[0];
  const reason = err?.code === 131047
    ? 'pasaron más de 24 h desde el último mensaje del cliente'
    : err?.title || err?.message || 'WhatsApp no dio el motivo';
  await notifyAdmin(
    `⚠️ WhatsApp NO entregó la cotización ${folio}\nCliente: ${msg.contact.name || `+${msg.contact.phone}`}\nMotivo: ${reason}${err?.code ? ` (${err.code})` : ''}`,
    `/dashboard/chats?c=${msg.contactId}`
  );
}

/**
 * Chat de WhatsApp de una cotización: el ligado a la cotización o al cliente. Si el cliente no tiene chat ligado
 * (p. ej. se registró desde la tienda web y después escribió por WA), lo busca por los últimos 10 dígitos de su
 * teléfono y lo liga para que no vuelva a fallar. Solo liga chats que no pertenecen a otro cliente.
 */
export async function findQuoteWhatsAppContact(quote: { contactId: string | null; clientId: string | null }) {
  const direct = await prisma.whatsAppContact.findFirst({
    where: quote.contactId ? { id: quote.contactId } : { clientId: quote.clientId },
  });
  if (direct || quote.contactId || !quote.clientId) return direct;
  const client = await prisma.client.findUnique({ where: { id: quote.clientId }, select: { phone: true } });
  const last10 = (client?.phone ?? '').replace(/\D/g, '').slice(-10);
  if (last10.length < 10) return null;
  const byPhone = await prisma.whatsAppContact.findFirst({ where: { phone: { endsWith: last10 }, clientId: null } });
  if (!byPhone) return null;
  return prisma.whatsAppContact.update({ where: { id: byPhone.id }, data: { clientId: quote.clientId } });
}

/**
 * Genera el PDF de una cotización, se lo manda al cliente por WhatsApp y lo guarda en el chat.
 * No revisa sesión: quien lo llame (acción del CRM o el flujo de autorización por WhatsApp)
 * es responsable de haber autorizado el envío. Lanza Error con un mensaje legible si falla.
 *
 * Dentro de la ventana de 24 h va como documento normal. Fuera de ella Meta acepta el envío pero lo
 * rechaza después (131047), así que se usa la plantilla WHATSAPP_QUOTE_TEMPLATE; sin plantilla se
 * corta aquí con un error claro en vez de fingir que salió.
 * Devuelve viaTemplate: cuando es true NO hay que disparar al bot (su texto libre también rebotaría).
 */
export async function sendQuotePdfToClient(quoteId: string) {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      client: true,
      concepts: { orderBy: { order: 'asc' }, include: { material: true, product: true } },
    },
  });

  if (!quote || (!quote.clientId && !quote.contactId)) {
    throw new Error("Cotización no encontrada o sin cliente asociado");
  }

  const contact = await findQuoteWhatsAppContact(quote);
  if (!contact) {
    throw new Error("El cliente no tiene un número de WhatsApp registrado en el sistema");
  }

  const isSimulator = !!contact.name?.includes('Simulador');
  const { open, lastInboundAt } = await getContactWindow(contact.id);
  const viaTemplate = !isSimulator && !open;
  if (viaTemplate && !(await quoteTemplateConfigured())) {
    const when = lastInboundAt
      ? `desde su último mensaje (${lastInboundAt.toLocaleString('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })})`
      : 'y el cliente nunca ha escrito a este número';
    throw new Error(`Pasaron más de 24 h ${when}: WhatsApp no entregaría el PDF. Configura la plantilla de cotización o espera a que el cliente escriba.`);
  }

  const totalText = `$${quote.total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;

  // Generar PDF y pasarlo a Base64 para Vercel
  const pdfBuffer = (await generateQuotePDF([quote])) as Buffer;
  const publicUrl = `data:application/pdf;base64,${pdfBuffer.toString('base64')}`;
  const filename = `Cotizacion_${quote.folio}_${Date.now()}.pdf`;

  // Mandar el PDF de verdad por WhatsApp (el simulador no sale a Meta)
  let metaMessageId = `local_pdf_${Date.now()}`;
  if (!isSimulator) {
    try {
      const sentId = viaTemplate
        ? await sendQuoteTemplateToMeta(contact.phone, pdfBuffer, filename, quote.folio, totalText)
        : await sendDocumentToMeta(contact.phone, pdfBuffer, filename, `Cotización ${quote.folio}`);
      if (sentId) metaMessageId = sentId;
    } catch (e: any) {
      console.error('Error enviando PDF de cotización por WhatsApp:', e);
      const msg = String(e?.message || '');
      const outside24h = /131047|re-engage|24 hours/i.test(msg);
      throw new Error(
        outside24h
          ? 'Han pasado más de 24 h desde el último mensaje del cliente: WhatsApp no deja enviar el PDF hasta que él escriba (o se use una plantilla).'
          : viaTemplate
            ? `WhatsApp rechazó la plantilla de cotización: ${msg}`
            : `WhatsApp rechazó el envío: ${msg}`
      );
    }
  }

  const docMsg = await prisma.whatsAppMessage.create({
    data: {
      contactId: contact.id,
      messageId: metaMessageId,
      direction: 'OUTBOUND',
      type: 'DOCUMENT',
      content: `Cotización ${quote.folio}`,
      mediaUrl: publicUrl,
      mimeType: 'application/pdf',
      status: 'SENT',
    },
  });
  await notificationEmitter.emit('whatsapp_message', { message: { ...docMsg, mediaUrl: 'FETCH_REQUIRED' }, contact });

  // Enviarla por WhatsApp la deja "Enviada", igual que por correo. Solo desde borrador/calculada:
  // si ya estaba aprobada o más adelante, reenviar el PDF no la regresa de estado.
  await prisma.quote.updateMany({
    where: { id: quoteId, status: { in: ['DRAFT', 'CALCULATED'] } },
    data: { status: 'SENT', sentDate: new Date() },
  });

  if (viaTemplate) {
    // La plantilla ya trae el aviso al cliente; el bot no puede escribirle hasta que conteste.
    await prisma.whatsAppMessage.create({
      data: {
        contactId: contact.id,
        messageId: `internal_note_${Date.now()}`,
        direction: 'INTERNAL',
        type: 'TEXT',
        content: `📝 La cotización ${quote.folio} (${totalText}) se envió con la plantilla de WhatsApp porque pasaron más de 24 h desde el último mensaje del cliente.`,
        status: 'DELIVERED',
      },
    });
    return { contact, folio: quote.folio, total: quote.total, viaTemplate };
  }

  // Instrucción INTERNAL para que la IA le avise al cliente que ya tiene su cotización
  await prisma.whatsAppMessage.create({
    data: {
      contactId: contact.id,
      messageId: `internal_instruction_${Date.now()}`,
      direction: 'INTERNAL',
      type: 'TEXT',
      content: `${SYSTEM_INSTRUCTION_PREFIX}: Acabo de enviarle al cliente la Cotización Aprobada ${quote.folio} en formato PDF. El total es de ${totalText}.
Por favor, escríbele un mensaje corto y amigable avisándole que ya tiene la cotización oficial arriba y que cualquier duda me la escriba por aquí. No le preguntes qué le parece.
REGLA CRÍTICA: Recuerda que tienes prohibido desglosar costos en materiales y horas. Solo menciona el precio final que acabo de darte.`,
      status: 'DELIVERED',
    },
  });

  return { contact, folio: quote.folio, total: quote.total, viaTemplate };
}

/**
 * Botón manual "Reintentar bot": vuelve a contestar el último mensaje del cliente cuando el bot
 * falló y se quedó sin responder. No hace nada si ya hay una respuesta (humana o del bot)
 * posterior al último mensaje del cliente.
 */
export async function retryBotReply(contactId: string): Promise<{ success: boolean; error?: string }> {
  const contact = await prisma.whatsAppContact.findUnique({ where: { id: contactId } });
  if (!contact) return { success: false, error: 'Contacto no encontrado.' };
  if (!contact.botMode) return { success: false, error: 'El bot está en modo humano. Actívalo primero.' };

  const latest = await latestBotTriggerMessage(contactId);
  if (!latest) return { success: false, error: 'No hay ningún mensaje del cliente que contestar.' };

  const answerFilter = { contactId, direction: 'OUTBOUND', timestamp: { gt: latest.timestamp } };
  if (await prisma.whatsAppMessage.findFirst({ where: answerFilter, select: { id: true } })) {
    return { success: false, error: 'El último mensaje del cliente ya tiene respuesta.' };
  }

  await executeAIAgentResponse(contactId).catch(console.error);

  // executeAIAgentResponse no lanza error si falla (avisa a los admins), así que se verifica el resultado.
  const replied = await prisma.whatsAppMessage.findFirst({ where: answerFilter, select: { id: true } });
  return replied ? { success: true } : { success: false, error: 'El bot volvió a fallar. Revisa el aviso en el chat o contesta tú.' };
}

export async function processAIAgentResponse(contactId: string, opts?: { debounceMs?: number }) {
  // Fetch contact to know if it's a simulator or real case
  const contact = await prisma.whatsAppContact.findUnique({
    where: { id: contactId }
  });

  if (!contact) return;

  // En Vercel (Serverless) un setTimeout compartido entre invocaciones no sirve (cada mensaje
  // puede caer en otra instancia). El agrupado se hace consultando la BD tras una pausa corta.
  if (opts?.debounceMs && opts.debounceMs > 0) {
    const go = await shouldRespondAfterDebounce(contactId, opts.debounceMs).catch(() => true);
    if (!go) return;
  }

  return await executeAIAgentResponse(contactId).catch(console.error);
}

async function executeAIAgentResponse(contactId: string) {
  const lock = await acquireBotLock(contactId);
  try {
    return await runAIAgentResponse(contactId);
  } finally {
    if (lock) await releaseBotLock(contactId, lock);
  }
}

async function runAIAgentResponse(contactId: string) {
  try {
    const contact = await prisma.whatsAppContact.findUnique({
      where: { id: contactId }
    });

    if (!contact || !contact.botMode) return; // Si el bot no está activo, ignorar.

    // Traemos los últimos 12 mensajes (descendente) y los invertimos para orden cronológico (ascendente)
    const recentMessagesDesc = await prisma.whatsAppMessage.findMany({
      where: { contactId },
      orderBy: { timestamp: 'desc' },
      take: 12
    });
    const recentMessages = moveUnseenClientMessagesAfterReply(recentMessagesDesc.reverse());
    // Se guarda en aiTrace.upTo de la respuesta (ver moveUnseenClientMessagesAfterReply).
    const lastSeenInboundId = recentMessages.slice().reverse().find(m => m.direction === 'INBOUND')?.id;

    // Construir el historial (Gemini exige que los roles 'user' y 'model' se alternen estrictamente)
    const contents: any[] = [];
    recentMessages.forEach(msg => {
      if (msg.direction === 'INTERNAL' && msg.content?.startsWith(BOT_FAILURE_MARKER)) return; // nota interna, no es parte de la charla
      const isSystemNote = msg.direction === 'INTERNAL'
        && [SYSTEM_INSTRUCTION_PREFIX, SYSTEM_NOTE_PREFIX].some(p => msg.content?.startsWith(p));
      const role = msg.direction === 'INBOUND' || isSystemNote ? 'user' : 'model';
      // Fotos/audios sin texto llegan con content vacío; Gemini rechaza partes de texto vacías.
      const text = msg.content || (msg.type === 'IMAGE' ? '[El cliente envió una imagen]' : msg.type === 'AUDIO' ? '[El cliente envió un audio]' : '');
      if (!text) return;
      if (contents.length > 0 && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts[0].text += `\n${text}`;
      } else {
        contents.push({ role, parts: [{ text }] });
      }
    });

    // Gemini rechaza un historial que termina en turno del bot ("Requests ending with a model
    // turn"). Si lo último ya es nuestro, no hay nada nuevo del cliente que contestar.
    if (contents.length === 0 || contents[contents.length - 1].role !== 'user') {
      console.warn(`[BOT] Sin mensaje pendiente del cliente para ${contactId}; no se contesta.`);
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("No hay GEMINI_API_KEY configurada.");
      await reportBotFailure(contact, new Error('GEMINI_API_KEY no configurada'));
      return;
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    // Definición de Herramientas (Function Calling)
    const notificar_solicitud_cotizacion: FunctionDeclaration = {
      name: 'notificar_solicitud_cotizacion',
      description: 'Envía los datos recolectados al administrador humano para que autorice y genere la cotización final. IMPORTANTE: NO puedes usar esta herramienta hasta tener los datos técnicos obligatorios: Material, Ancho, Alto y Cantidad. Si falta alguno, pregúntale al cliente antes de llamar a esta función. El nombre y el correo son opcionales: NUNCA dejes de llamarla por no tenerlos.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          project_name: { type: SchemaType.STRING, description: 'Nombre corto del proyecto (ej. "Termos Grabados", "Corte Acrílico")' },
          material: { type: SchemaType.STRING, description: 'Material solicitado por el cliente (Obligatorio)' },
          grosor: { type: SchemaType.STRING, description: 'Grosor del material si aplica (ej. 3mm)' },
          ancho_cm: { type: SchemaType.NUMBER, description: 'Medida del ANCHO en centímetros exactos (Obligatorio)' },
          alto_cm: { type: SchemaType.NUMBER, description: 'Medida del ALTO en centímetros exactos (Obligatorio)' },
          cantidad: { type: SchemaType.INTEGER, description: 'Cantidad de piezas solicitadas por el cliente (Obligatorio)' },
          diseno_incluido: { type: SchemaType.BOOLEAN, description: 'True si el cliente tiene diseño en vectores, False si no.' },
          nombre_cliente: { type: SchemaType.STRING, description: 'Nombre que el cliente te dijo (Opcional: déjalo vacío si no lo dio; el sistema usa su nombre de WhatsApp)' },
          correo_cliente: { type: SchemaType.STRING, description: 'Correo electrónico del cliente (Opcional, puede venir vacío)' },
          tipo_concepto: { type: SchemaType.STRING, description: 'Si el proyecto es un producto del catálogo (ej. Termos, libretas) manda "REVENTA". Si es material suelto manda "CORTE" o "GRABADO".' },
          descripcion_concepto: { type: SchemaType.STRING, description: 'Detalle que verá el cliente en su cotización, con lenguaje sofisticado y comercial: habla de "personalización" y "acabado", no de "grabado de logo" (ej. "Termo Space de acero inoxidable de 550 ml con personalización láser de su logotipo"). Incluye producto, material, medidas si los conoces y tipo de personalización.' },
        },
        required: ['project_name', 'material', 'ancho_cm', 'alto_cm', 'cantidad', 'tipo_concepto', 'descripcion_concepto'],
      }
    };

    const transferir_a_humano: FunctionDeclaration = {
      name: 'transferir_a_humano',
      description: 'Avisa al equipo humano para que contacte al cliente si se enoja, pide hablar con una persona, o hace preguntas técnicas muy complejas. El bot sigue activo en el chat y sigue contestando.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: { motivo: { type: SchemaType.STRING, description: 'Motivo de la transferencia' } },
        required: ['motivo'],
      }
    };

    const avisar_duda_al_equipo: FunctionDeclaration = {
      name: 'avisar_duda_al_equipo',
      description: 'Avisa al equipo humano de una duda del cliente que NO puedes responder con los datos del negocio, las reglas ni las herramientas (ej. un material raro, una pregunta técnica puntual, algo que no sabes). El bot sigue activo en el chat. Úsala SOLO en ese caso; no para cotizaciones ni cuando el cliente pide hablar con una persona (para eso está transferir_a_humano).',
      parameters: {
        type: SchemaType.OBJECT,
        properties: { duda: { type: SchemaType.STRING, description: 'La pregunta o duda del cliente, completa y con el contexto necesario para que el equipo pueda contestarla' } },
        required: ['duda'],
      }
    };

    const sugerir_cambio_cotizacion: FunctionDeclaration = {
      name: 'sugerir_cambio_cotizacion',
      description: 'Úsala cuando el cliente responda de forma CLARA y EXPLÍCITA a una cotización que ya le enviaron: ACEPTADA si dice que la acepta o que procedan ("sí, adelante", "va, la quiero", "hagámoslo"); RECHAZADA si dice claramente que no la quiere. Solo deja una sugerencia al equipo, que decide. NO la uses ante dudas, negociación, "déjame verlo", "te aviso", preguntas ni si no hay una cotización enviada.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          decision: { type: SchemaType.STRING, description: 'ACEPTADA o RECHAZADA' },
          motivo: { type: SchemaType.STRING, description: 'Lo que dijo el cliente, textual y breve, que justifica la sugerencia' },
        },
        required: ['decision', 'motivo'],
      }
    };

    const cambiar_cantidad_cotizacion: FunctionDeclaration = {
      name: 'cambiar_cantidad_cotizacion',
      description: 'Úsala cuando el cliente ya tiene una cotización hecha y pide CAMBIAR SOLO LA CANTIDAD de piezas (ej. "mejor 40 en vez de 20", "¿y si fueran 50?", "hazla de 30"). Recalcula el mismo trabajo con la cantidad nueva y la deja como otra opción de su cotización para que el equipo la autorice; la cotización anterior no se toca. NO la uses para cambiar material, medidas, diseño ni otro producto (eso va a avisar_duda_al_equipo), ni si todavía no hay cotización solicitada.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: { cantidad_nueva: { type: SchemaType.INTEGER, description: 'Cantidad total de piezas que pide el cliente' } },
        required: ['cantidad_nueva'],
      }
    };

    const buscar_productos_en_catalogo: FunctionDeclaration = {
      name: 'buscar_productos_en_catalogo',
      description: 'Busca productos reales en la base de datos (catálogo) para ofrecerle opciones al cliente. Úsalo cuando el cliente pregunte qué tipos de termos, tazas, libretas u otros artículos promocionales tienes.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: { 
          termino_busqueda: { type: SchemaType.STRING, description: 'Palabra o frase de búsqueda (ej. "termo", "taza azul", "cilindro acero")' },
          pagina: { type: SchemaType.INTEGER, description: 'Página de resultados (usa 1 la primera vez, y 2, 3... si el cliente pide ver "más opciones" o "otros modelos")' }
        },
        required: ['termino_busqueda'],
      }
    };

    const consultar_colores_producto: FunctionDeclaration = {
      name: 'consultar_colores_producto',
      description: 'Consulta los COLORES y la disponibilidad de un producto concreto del catálogo, y puede mandar la FOTO de un color específico. Úsala cuando el cliente pregunte de qué colores hay un modelo, si lo tienes en otro color, cuánto stock hay, o cuando pida VER un color en particular (ej. "enséñame el marmoleado"): en ese caso pasa también color_foto y la foto de ese color se le manda automáticamente por WhatsApp.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          producto: { type: SchemaType.STRING, description: 'Nombre del producto tal como lo mencionó el cliente o aparece en la foto citada (ej. "VASO ELMAS", "Termo Space")' },
          color_foto: { type: SchemaType.STRING, description: 'Opcional. Color del que el cliente quiere ver la foto (ej. "marmoleado", "rosa", "azul marino"). Si lo pasas, se envía la foto de ese color.' },
        },
        required: ['producto'],
      }
    };

    let clientContext = "";
    if (contact.clientId) {
      const recentQuotes = await prisma.quote.findMany({
        where: { clientId: contact.clientId },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: { folio: true, project: true, status: true, total: true, createdAt: true }
      });
      if (recentQuotes.length > 0) {
        clientContext = recentQuotes.map(q => 
          `- Folio: ${q.folio}, Proyecto: "${q.project}", Estado: ${q.status}, Total: $${q.total.toFixed(2)}, Fecha: ${q.createdAt.toLocaleDateString()}`
        ).join('\\n');
      }
    }

    const hasRequestedQuote = recentMessages.some(m => m.direction === 'INTERNAL' && m.content?.includes('Estimación del Chalán'));
    
    // RAG: Inyectar reglas de negocio relevantes al último mensaje
    const lastUserMessage = recentMessages.slice().reverse().find(m => m.direction === 'INBOUND')?.content || "";
    const rag = await getRelevantRules(lastUserMessage, genAI);
    const ragContext = rag.context;
    const toolsUsed: string[] = [];
    // Visible en los logs de Vercel (console.warn no se elimina en producción): sirve para saber si una conducta viene de Pinecone.
    console.warn(`[RAG] Mensaje: "${lastUserMessage.slice(0, 80)}" | Reglas inyectadas: ${ragContext?.trim() ? ragContext.slice(0, 600) : '(ninguna)'}`);

    const systemInstruction = getSecretarySystemPrompt(clientContext, ragContext, hasRequestedQuote);

    const model = genAI.getGenerativeModel({ 
      model: "gemini-3.5-flash",
      systemInstruction,
      tools: [{ functionDeclarations: [notificar_solicitud_cotizacion, transferir_a_humano, avisar_duda_al_equipo, sugerir_cambio_cotizacion, cambiar_cantidad_cotizacion, buscar_productos_en_catalogo, consultar_colores_producto] }]
    });



    // Soporte Multimodal: se adjuntan las fotos/audios que el cliente mandó y el bot aún no contesta.
    // Antes solo se miraba el ÚLTIMO mensaje: si el cliente mandaba la foto y luego texto ("dos placas,
    // quiero una réplica"), la foto no llegaba a Gemini y el bot solo veía "[El cliente envió una imagen]".
    let lastReplyIdx = -1;
    for (let i = recentMessages.length - 1; i >= 0; i--) {
      if (recentMessages[i].direction === 'OUTBOUND') { lastReplyIdx = i; break; }
    }
    const pendingMedia = recentMessages
      .slice(lastReplyIdx + 1)
      .filter((m) => m.direction === 'INBOUND' && m.mediaUrl && ['AUDIO', 'IMAGE'].includes(m.type) && m.content !== '🎭 Sticker')
      .slice(-3);

    const mediaParts: { inlineData: { data: string; mimeType: string } }[] = [];
    for (const media of pendingMedia) {
      try {
        let base64Data: string | null = null;
        let mimeType = media.mimeType || (media.type === 'AUDIO' ? 'audio/ogg' : 'image/jpeg');
        const url = media.mediaUrl as string;

        if (url.startsWith('data:')) {
          // Formato Base64: "data:audio/ogg;base64,XXXX..."
          const match = url.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            mimeType = match[1];
            base64Data = match[2];
          }
        } else if (url.startsWith('http')) {
          // Archivo en Vercel Blob: descargarlo para pasárselo a Gemini
          const mediaRes = await fetch(url);
          if (mediaRes.ok) {
            base64Data = Buffer.from(await mediaRes.arrayBuffer()).toString('base64');
          } else {
            console.error(`No se pudo descargar el media del bot (${mediaRes.status}): ${url}`);
          }
        } else {
          // Fallback: archivo en disco (legacy)
          const filePath = path.join(process.cwd(), 'public', url);
          if (fs.existsSync(filePath)) {
            base64Data = fs.readFileSync(filePath).toString('base64');
          }
        }

        if (base64Data) mediaParts.push({ inlineData: { data: base64Data, mimeType } });
      } catch (e) {
        console.error("Error adjuntando media a Gemini:", e);
      }
    }

    if (mediaParts.length > 0) {
      // Se adjuntan al último turno del cliente (los mensajes seguidos ya van juntos en un solo turno)
      for (let i = contents.length - 1; i >= 0; i--) {
        if (contents[i].role === 'user') {
          contents[i].parts.push(...mediaParts);
          break;
        }
      }
    }

    // Duda que el bot no sabe contestar: deja la nota en el chat y avisa al equipo.
    const escalateDoubt = async (duda: string) => {
      // Nota en el chat: el equipo ve qué quedó pendiente y el bot, al releer el historial,
      // sabe que esta duda ya la escaló y no vuelve a mandar el mismo aviso.
      try {
        const dudaNote = await prisma.whatsAppMessage.create({
          data: {
            contactId: contact.id,
            messageId: `duda_${Date.now()}`,
            direction: 'INTERNAL',
            type: 'TEXT',
            content: `${SYSTEM_NOTE_PREFIX}: Ya se avisó al equipo de esta duda del cliente: «${duda}». No vuelvas a avisar por la misma duda; si el cliente insiste y el equipo aún no contesta, dile que sigues esperando la confirmación.`,
            status: 'DELIVERED',
          },
        });
        await notificationEmitter.emit('whatsapp_message', { message: dudaNote, contact });
      } catch (e) {
        console.error('Error guardando la nota de duda avisada:', e);
      }

      if (!contact.name?.includes("Simulador")) {
        const summary = await quickConversationSummary(contact.id);
        const sent = await notifyAdmin(
          [
            `❓ ${contact.name || 'Un cliente'} tiene una duda que el bot no pudo resolver`,
            REPLY_HINT,
            `Tel: +${contact.phone}`,
            `Duda: ${duda}`,
            summary ? `\nResumen:\n${summary}` : '',
            `\nResponder en el chat: ${conversationLink(contact.id)}`,
          ].filter(Boolean).join('\n'),
          conversationPath(contact.id)
        ).catch((e) => { console.error('Error avisando duda al equipo:', e); return []; });
        await saveDoubtRefs(sent, { doubtId: `${contact.id.slice(0, 8)}-${Date.now()}`, clientContactId: contact.id, doubt: String(duda) });
      }
    };

    let responseText = "";

    try {
      // Fallos transitorios de Gemini (503/429/red): se reintenta antes de rendirse.
      let result: Awaited<ReturnType<typeof model.generateContent>> | undefined;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          result = await model.generateContent({ contents });
          break;
        } catch (e) {
          if (attempt === 3) throw e;
          console.warn(`Gemini falló (intento ${attempt}/3), reintentando:`, e);
          await new Promise((r) => setTimeout(r, 1500 * attempt));
        }
      }
      if (!result) throw new Error('Gemini no devolvió respuesta');

      // REGISTRAR TOKENS INMEDIATAMENTE ANTES DE QUE ALGO MÁS PUEDA FALLAR
      try {
        if (result.response.usageMetadata) {
          const inputTokens = result.response.usageMetadata.promptTokenCount || 0;
          const outputTokens = result.response.usageMetadata.candidatesTokenCount || 0;
          const estimatedCost = (inputTokens * 0.075 / 1000000) + (outputTokens * 0.30 / 1000000);
          await prisma.aiUsageLog.create({
            data: {
              agentName: "Secretary",
              contactId: contact.id,
              inputTokens,
              outputTokens,
              totalTokens: inputTokens + outputTokens,
              estimatedCost,
            }
          });
        }
      } catch (logError) {
        console.error("Fallo al guardar tokens de Secretary:", logError);
      }

      const call = result.response.functionCalls()?.[0];
      
      if (call) {
        toolsUsed.push(call.name);
        if (call.name === 'transferir_a_humano') {
          const args = call.args as any;
          // El bot NO se apaga: solo se avisa al equipo y el bot sigue contestando en el chat.
          // Si alguien del equipo escribe manualmente en el chat, ahí sí se pausa (sendManualMessageAction).

          // Un cliente molesto escribe varios mensajes seguidos: avisar una sola vez por hora (la nota interna
          // sirve de marca) para no llenar de alertas a los administradores ni repetir el mismo texto fijo.
          const TRANSFER_NOTE = `${SYSTEM_NOTE_PREFIX}: Ya se avisó al equipo que este cliente necesita atención humana`;
          const alreadyTransferred = !!(await prisma.whatsAppMessage.findFirst({
            where: {
              contactId: contact.id,
              direction: 'INTERNAL',
              content: { startsWith: TRANSFER_NOTE },
              timestamp: { gt: new Date(Date.now() - 60 * 60 * 1000) },
            },
            select: { id: true },
          }).catch(() => null));

          if (!alreadyTransferred) {
            try {
              const note = await prisma.whatsAppMessage.create({
                data: {
                  contactId: contact.id,
                  messageId: `transfer_${Date.now()}`,
                  direction: 'INTERNAL',
                  type: 'TEXT',
                  content: `${TRANSFER_NOTE} (motivo: ${String(args.motivo || '').slice(0, 200)}). No vuelvas a avisar; si el cliente insiste, dile con empatía que el equipo ya tiene su caso y le escribirá por este chat.`,
                  status: 'DELIVERED',
                },
              });
              await notificationEmitter.emit('whatsapp_message', { message: note, contact });
            } catch (e) {
              console.error('Error guardando la nota de transferencia a humano:', e);
            }

            if (!contact.name?.includes("Simulador")) {
              const summary = await quickConversationSummary(contact.id);
              const sent = await notifyAdmin(
                [
                  `🔔 ${contact.name || 'Un cliente'} necesita atención humana`,
                  REPLY_HINT,
                  `Tel: +${contact.phone}`,
                  `Motivo: ${args.motivo}`,
                  summary ? `\nResumen:\n${summary}` : '',
                  `\nAbrir chat: ${conversationLink(contact.id)}`,
                ].filter(Boolean).join('\n'),
                conversationPath(contact.id)
              );
              await saveDoubtRefs(sent, { doubtId: `${contact.id.slice(0, 8)}-${Date.now()}`, clientContactId: contact.id, doubt: String(args.motivo || '') });
            }

            // El motivo es interno (va solo en el aviso al administrador), no se le muestra al cliente.
            responseText = `Claro, ya avisé a uno de nuestros asesores para que te contacte. Mientras tanto, cualquier duda me la puedes escribir por aquí.`;
          } else {
            // Ya se avisó hace poco: no se avisa de nuevo y se contesta con el modelo para no repetir el texto fijo.
            responseText = 'Sigo al pendiente: el equipo ya tiene tu caso y te escribirá por este chat.';
            if (result.response.candidates && result.response.candidates[0].content) {
              contents.push(result.response.candidates[0].content);
              contents.push({
                role: 'user',
                parts: [{
                  functionResponse: {
                    name: 'transferir_a_humano',
                    response: {
                      ya_avisado: true,
                      instruccion: 'El equipo YA fue avisado hace poco y el caso sigue pendiente. Responde en una o dos frases, con empatía y sin repetir lo que ya dijiste. NO prometas tiempos, NO menciones reembolsos, devoluciones ni dinero, y NO nombres a ninguna persona. No menciones herramientas ni avisos.',
                    },
                  },
                }],
              });
              try {
                const followUp = await model.generateContent({ contents });
                responseText = followUp.response.text() || responseText;
              } catch (e) {
                console.error('Error redactando respuesta de transferencia repetida:', e);
              }
            }
          }
        } else if (call.name === 'buscar_productos_en_catalogo') {
          const args = call.args as any;
          const searchKeyword = args.termino_busqueda || "termo";
          const pagina = args.pagina || 1;
          const skip = Math.max(0, (pagina - 1) * 3);
          
          const searchTokens = searchKeyword.split(/\s+/).filter((t: string) => t.length > 1);
          const whereClause: any = { active: true };
          if (searchTokens.length > 0) {
            whereClause.AND = searchTokens.map((t: string) => ({
              name: { contains: t }
            }));
          }
          
          const foundProducts = await prisma.product.findMany({
            where: whereClause,
            take: 3,
            skip: skip,
            distinct: ['model'],
            select: { name: true, model: true, sku: true, unitPrice: true, unitCost: true, provider: true, color: true, image: true, images: true, material: true, measurements: true }
          });
          const pricingGlobals = await getProductPricingGlobals();
          const modelMaxCosts = await getModelMaxCostMap();

          // Ya no se mandan fotos una por una (4 mensajes seguidos): se le da el link de la tienda en un
          // solo mensaje. La foto de un color concreto sí sale, desde consultar_colores_producto.
          const storeUrl = getStoreUrl();

          // Agregar la llamada de función al historial
          if (result.response.candidates && result.response.candidates[0].content) {
            contents.push(result.response.candidates[0].content);
          }

          // Responder con los resultados a Gemini: nada se mandó todavía, el link va en SU respuesta
          contents.push({
            role: "user",
            parts: [{
              functionResponse: {
                name: "buscar_productos_en_catalogo",
                response: foundProducts.length > 0
                  ? {
                      productos: foundProducts.map(p => ({
                        nombre: p.name,
                        precio_desde_mxn: Number(resolveProductUnitPrice(p, 1, pricingGlobals, modelMaxCosts[modelCostKey(p)]).unitPrice.toFixed(2)),
                        ...productSpecs(p),
                      })),
                      link_tienda: storeUrl,
                      instruccion: `NO se mandó ninguna foto. Responde con UN SOLO mensaje corto: dile que ahí puede ver todos los productos, fotos y colores en ${storeUrl} y pregúntale cuál le interesa. Menciona uno o dos productos, sin listar todo, y de cada uno di nombre, precio, material y medidas tal como vienen aquí; si alguno viene vacío (null), omítelo y no lo inventes.`,
                    }
                  : { mensaje: `No se encontraron productos con ese término. Dale el link de la tienda ${storeUrl} para que explore, o pregúntale qué otro producto tiene en mente.` },
              }
            }]
          });

          // Segunda llamada a Gemini para que elabore la respuesta natural
          try {
            const followUpResult = await model.generateContent({ contents });
            const funcs = followUpResult.response.functionCalls();
            if (funcs && funcs.length > 0) {
              responseText = `Aquí puedes ver todos nuestros productos con fotos, colores y precios: ${storeUrl} ¿Cuál te interesa?`;
            } else {
              responseText = followUpResult.response.text();
            }
          } catch(e) {
            responseText = `Aquí puedes ver todos nuestros productos con fotos, colores y precios: ${storeUrl} ¿Cuál te interesa?`;
          }

        } else if (call.name === 'consultar_colores_producto') {
          const args = call.args as any;
          const tokens = String(args.producto || '').split(/\s+/).filter((t: string) => t.length > 1);

          const variants = tokens.length > 0
            ? await prisma.product.findMany({
                where: { active: true, AND: tokens.map((t: string) => ({ name: { contains: t } })) },
                take: 40,
                select: { name: true, color: true, stockQuantity: true, unitPrice: true, unitCost: true, model: true, provider: true, image: true, material: true, measurements: true },
              })
            : [];
          const pricingGlobals = await getProductPricingGlobals();
          const modelMaxCosts = await getModelMaxCostMap();

          // Foto del color pedido (misma regla que la ficha del producto en el CRM: Doble Vela tiene una foto por color).
          let fotoColorEnviada: string | null = null;
          const normalize = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, '');
          const stripCode = (t: string) => t.replace(/^\d+\s*-\s*/, '');
          if (args.color_foto && variants.length > 0) {
            const wanted = normalize(stripCode(String(args.color_foto)));
            const match = variants.find(v => v.color && normalize(stripCode(v.color)).includes(wanted));
            if (match) {
              const colorLabel = stripCode(match.color!);
              const photoUrl = match.provider === 'Doble Vela' && match.model
                ? `https://doblevela.com/images/large/${match.model}_${normalize(colorLabel)}_lrg.jpg`
                : match.image;
              if (photoUrl) {
                const baseName = match.name.replace(new RegExp(match.color!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim();
                const caption = [
                  `🔥 ${baseName || match.name} · ${colorLabel}`,
                  ...productSpecsLines(match),
                  `💰 Precio: $${resolveProductUnitPrice(match, 1, pricingGlobals, modelMaxCosts[modelCostKey(match)]).unitPrice.toFixed(2)} MXN`,
                ].join('\n');
                let photoMessageId = `bot_img_${Date.now()}_${Math.random().toString(36).substring(7)}`;
                try {
                  if (!contact.name?.includes("Simulador")) {
                    const imgRes = await sendMessageToMeta(contact.phone, { type: 'image', image: { link: photoUrl, caption } });
                    if (imgRes?.messages?.[0]?.id) photoMessageId = imgRes.messages[0].id;
                  }
                  const sentPhoto = await prisma.whatsAppMessage.create({
                    data: { contactId: contact.id, messageId: photoMessageId, direction: 'OUTBOUND', type: 'IMAGE', mediaUrl: photoUrl, content: caption, status: 'DELIVERED' },
                  });
                  await notificationEmitter.emit('whatsapp_message', { message: sentPhoto, contact });
                  fotoColorEnviada = colorLabel;
                } catch (e) {
                  console.error('No se pudo enviar la foto del color:', e);
                }
              }
            }
          }

          // Un renglón por color, con stock sumado por si hay varias claves del mismo color.
          const byColor = new Map<string, { color: string; stock: number; precio: number }>();
          for (const v of variants) {
            const color = (v.color || 'Sin color especificado').trim();
            const cur = byColor.get(color.toLowerCase());
            if (cur) cur.stock += v.stockQuantity;
            else byColor.set(color.toLowerCase(), { color, stock: v.stockQuantity, precio: resolveProductUnitPrice(v, 1, pricingGlobals, modelMaxCosts[modelCostKey(v)]).unitPrice });
          }

          if (result.response.candidates && result.response.candidates[0].content) {
            contents.push(result.response.candidates[0].content);
          }
          contents.push({
            role: 'user',
            parts: [{
              functionResponse: {
                name: 'consultar_colores_producto',
                response: variants.length > 0
                  ? {
                      producto_consultado: args.producto,
                      // La búsqueda puede traer varios modelos: material y medidas van por modelo.
                      fichas: Array.from(new Map(variants.map(v => [v.model || v.name, { nombre: v.name, ...productSpecs(v) }])).values()).slice(0, 5),
                      colores: Array.from(byColor.values()).map(c => ({
                        color: c.color,
                        disponible: c.stock > 0 ? `Sí (${c.stock} pzas en stock)` : 'Sin stock por ahora, se puede consultar con proveedor',
                        precio_unitario_mxn: c.precio,
                      })),
                      foto_enviada: fotoColorEnviada ? `Sí, ya se le mandó por WhatsApp la foto del color ${fotoColorEnviada}.` : 'No se mandó foto.',
                      instruccion: fotoColorEnviada
                        ? 'Dile en una frase corta que ahí va la foto de ese color y pregúntale cuántas piezas necesita. No listes todos los colores.'
                        : 'Dile al cliente el material y las medidas del producto (de "fichas"; omite lo que venga null) y los colores disponibles de forma breve, y pregúntale cuál prefiere. Si pidió ver un color y no se mandó foto, dile que se la compartes en un momento.',
                    }
                  : { mensaje: 'No encontré ese producto en el catálogo. Pídele al cliente que lo describa de otra forma.' },
              },
            }],
          });

          try {
            const followUp = await model.generateContent({ contents });
            responseText = followUp.response.text();
          } catch (e) {
            console.error('Error redactando respuesta de colores:', e);
            responseText = variants.length > 0
              ? `De ese modelo tenemos: ${Array.from(byColor.values()).map(c => c.color).join(', ')}. ¿Cuál te gusta más?`
              : 'No encontré ese producto en el catálogo, ¿me lo describes de otra forma?';
          }
        } else if (call.name === 'avisar_duda_al_equipo') {
          const args = call.args as any;

          await escalateDoubt(args.duda);

          if (result.response.candidates && result.response.candidates[0].content) {
            contents.push(result.response.candidates[0].content);
          }
          contents.push({
            role: 'user',
            parts: [{
              functionResponse: {
                name: 'avisar_duda_al_equipo',
                response: {
                  aviso_enviado: true,
                  instruccion: 'Dile al cliente en una frase corta que lo confirmas con el equipo y le avisas por este mismo chat. No menciones herramientas ni notificaciones.',
                },
              },
            }],
          });

          try {
            const followUp = await model.generateContent({ contents });
            responseText = followUp.response.text();
          } catch (e) {
            console.error('Error redactando respuesta de duda al equipo:', e);
            responseText = 'Déjame confirmarlo con el equipo y te aviso por aquí.';
          }
        } else if (call.name === 'sugerir_cambio_cotizacion') {
          const args = call.args as any;
          const decision: SuggestionDecision = String(args.decision).toUpperCase().startsWith('RECHAZ') ? 'REJECT' : 'ACCEPT';

          // Solo aplica a una cotización ya enviada de este cliente que siga esperando respuesta.
          const pendingQuote = await prisma.quote.findFirst({
            where: { active: true, status: 'SENT', OR: [{ contactId: contact.id }, ...(contact.clientId ? [{ clientId: contact.clientId }] : [])] },
            orderBy: { createdAt: 'desc' },
            select: { id: true, folio: true, total: true },
          });

          let feedback: Record<string, unknown>;
          if (!pendingQuote) {
            feedback = { registrado: false, instruccion: 'No hay ninguna cotización enviada esperando su respuesta; no se registró nada. Contesta con normalidad lo que el cliente dijo.' };
          } else {
            const tag = suggestionTag(decision, pendingQuote.id);
            const repeated = await prisma.whatsAppMessage.findFirst({ where: { contactId: contact.id, direction: 'INTERNAL', content: { contains: tag } }, select: { id: true } });
            if (!repeated) {
              const label = decision === 'ACCEPT' ? 'ACEPTÓ' : 'RECHAZÓ';
              const money = `$${pendingQuote.total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
              const note = await prisma.whatsAppMessage.create({
                data: {
                  contactId: contact.id,
                  messageId: `suggest_${Date.now()}`,
                  direction: 'INTERNAL',
                  type: 'TEXT',
                  content: `💡 Sugerencia del bot: el cliente parece haber ${label} la cotización ${pendingQuote.folio} (${money} con IVA). Dijo: «${String(args.motivo || '').slice(0, 300)}». Confírmalo para cambiarle el estado.${tag}`,
                  status: 'DELIVERED',
                },
              });
              await notificationEmitter.emit('whatsapp_message', { message: note, contact });
              if (!contact.name?.includes('Simulador')) {
                await notifyAdmin(
                  [`💡 ${contact.name || 'Un cliente'} parece haber ${label} la cotización ${pendingQuote.folio}`, `Dijo: «${String(args.motivo || '').slice(0, 200)}»`, `Confírmalo en el chat: ${conversationLink(contact.id)}`].join('\n'),
                  conversationPath(contact.id)
                ).catch((e) => console.error('Error avisando sugerencia de cotización:', e));
              }
            }
            feedback = {
              registrado: true,
              instruccion: decision === 'ACCEPT'
                ? 'Dile en una o dos frases cortas que qué gusto, que lo confirmas con el equipo y que ellos le avisan los siguientes pasos por este chat. NO prometas fechas, anticipos, cuentas ni inicio de producción.'
                : 'Agradécele en una frase corta y dile que si más adelante lo necesita, aquí estamos. No insistas ni ofrezcas descuentos.',
            };
          }

          if (result.response.candidates && result.response.candidates[0].content) {
            contents.push(result.response.candidates[0].content);
          }
          contents.push({ role: 'user', parts: [{ functionResponse: { name: 'sugerir_cambio_cotizacion', response: feedback } }] });
          try {
            const followUp = await model.generateContent({ contents });
            responseText = followUp.response.text();
          } catch (e) {
            console.error('Error redactando respuesta de sugerencia de cotización:', e);
            responseText = decision === 'ACCEPT' ? 'Perfecto, lo confirmo con el equipo y te avisamos los siguientes pasos por aquí.' : 'Gracias por avisarnos. Si más adelante lo necesitas, aquí estamos.';
          }
        } else if (call.name === 'cambiar_cantidad_cotizacion') {
          const args = call.args as any;
          const newQty = Math.round(Number(args.cantidad_nueva));
          let feedback: Record<string, unknown>;
          try {
            // El simulador no crea borradores reales ni avisa a los administradores.
            const isSimulator = !!contact.name?.includes('Simulador');
            if (isSimulator) console.log(`[SIMULADOR] Cambio de cantidad a ${newQty} piezas simulado: no se crea borrador.`);
            const change = isSimulator
              ? { ok: true as const, folio: 'SIMULADO', quantity: newQty }
              : await proposeQuantityChange({
                  contact,
                  newQuantity: newQty,
                  chatLink: conversationLink(contact.id),
                  chatPath: conversationPath(contact.id),
                });
            if (change.ok) {
              feedback = {
                registrado: true,
                instruccion: `Dile en una o dos frases cortas que ya pasaste al equipo el cambio a ${change.quantity} piezas para que revisen esa opción, que la cotización anterior sigue igual, y que en cuanto esté lista se la compartes por este chat. El único plazo que puedes mencionar es que normalmente tardan de 1 a 2 días hábiles; NUNCA digas "pronto", "en un momento" ni una hora. NO des precios ni cifras.`,
              };
            } else {
              await escalateDoubt(`El cliente pide cambiar su cotización a ${newQty} piezas (${change.detail}). Hay que revisarla a mano.`);
              feedback = {
                registrado: false,
                instruccion: 'Dile en una frase corta que ya avisaste al equipo del cambio de cantidad para que lo revisen. NO prometas que alguien le escribirá ni en cuánto tiempo, NO des precios ni cifras.',
              };
            }
          } catch (e) {
            console.error('Error armando el cambio de cantidad de la cotización:', e);
            await escalateDoubt(`El cliente pide cambiar su cotización a ${newQty} piezas y el sistema no pudo recalcularla. Hay que revisarla a mano.`);
            feedback = { registrado: false, instruccion: 'Dile en una frase corta que ya avisaste al equipo del cambio de cantidad para que lo revisen. NO prometas que alguien le escribirá ni en cuánto tiempo, NO des precios ni cifras.' };
          }

          if (result.response.candidates && result.response.candidates[0].content) {
            contents.push(result.response.candidates[0].content);
          }
          contents.push({ role: 'user', parts: [{ functionResponse: { name: 'cambiar_cantidad_cotizacion', response: feedback } }] });
          try {
            const followUp = await model.generateContent({ contents });
            responseText = followUp.response.text();
          } catch (e) {
            console.error('Error redactando respuesta del cambio de cantidad:', e);
            responseText = 'Ya avisé al equipo del cambio de cantidad para que lo revisen.';
          }
        } else if (call.name === 'notificar_solicitud_cotizacion') {
          const args = call.args as any;

          // ¿El cliente ya mandó su archivo (documento) en el chat? Sin archivo solo se cotiza el material.
          // Se mira el chat real y no lo que dijo el modelo ("ahorita te lo mando" no cuenta). Una foto tampoco
          // cuenta: puede ser del producto, y el error cae del lado seguro (borrador parcial que el admin completa).
          const archivoRecibido = (await prisma.whatsAppMessage.count({
            where: { contactId: contact.id, direction: 'INBOUND', type: 'DOCUMENT' },
          })) > 0;

          // 1. Invocar a El Chalán de forma modular (con catálogos y Pinecone)
          const chalanResult = await executeChalanEstimate(
            {
              project_name: args.project_name,
              material: args.material,
              grosor: args.grosor,
              ancho_cm: args.ancho_cm,
              alto_cm: args.alto_cm,
              cantidad: args.cantidad,
              diseno_incluido: args.diseno_incluido,
              archivo_recibido: archivoRecibido,
              // La cotización no espera al nombre: si el cliente no lo dio, va el de su perfil de WhatsApp.
              nombre_cliente: args.nombre_cliente || contact.name || '',
              correo_cliente: args.correo_cliente,
              tipo_concepto: args.tipo_concepto,
              descripcion_concepto: args.descripcion_concepto,
            },
            contact,
            genAI
          );

          // 2. Guardar el mensaje interno del Chalán en la BD para que se vea en el UI del chat
          try {
            const internalMessage = await prisma.whatsAppMessage.create({
              data: {
                contactId: contact.id,
                messageId: `chalan_${Date.now()}`,
                direction: 'INTERNAL',
                type: 'TEXT',
                content: `Estimación del Chalán:\n${chalanResult.cleanEstimate}\n${chalanResult.quotePayload}`,
                status: 'DELIVERED',
              },
            });
            // Emitir evento para el UI
            await notificationEmitter.emit('whatsapp_message', { message: internalMessage, contact });
          } catch (e) {
            console.error("Error guardando mensaje interno de El Chalán:", e);
          }

          // 3. Avisar a los administradores (si falla, no rompas el flujo de la IA).
          // Con precio confiable se les manda el borrador ya armado para que solo autoricen;
          // si no hay precio (o el borrador falla) va el aviso de solicitud para cotizar a mano.
          if (!contact.name?.includes("Simulador")) {
            let draftSent = false;
            if (chalanResult.pricing) {
              try {
                const { proposeAutoDraft } = await import('./whatsapp-admin.service');
                await proposeAutoDraft({
                  contact,
                  project: args.project_name || 'Cotización',
                  description: args.descripcion_concepto,
                  designIncluded: !!args.diseno_incluido,
                  pricing: chalanResult.pricing,
                  chatLink: conversationLink(contact.id),
                  chatPath: conversationPath(contact.id),
                });
                draftSent = true;
              } catch (e) {
                console.error('No se pudo crear el borrador automático de cotización:', e);
              }
            }
            if (!draftSent) {
              await notifyAdmin(`${chalanResult.adminAlertMsg}\n\nAbrir chat: ${conversationLink(contact.id)}`, conversationPath(contact.id));
            }
          } else {
            console.log("[SIMULADOR] Alerta de cotización al admin simulada:", chalanResult.adminAlertMsg);
          }
          
          // 4. Respuesta al cliente. Se redacta con Gemini para que, si en el mismo mensaje venía
          // una duda, también la conteste (antes se perdía tras el texto fijo).
          const quoteRequestedText = `¡Excelente! Ya capturé todos los detalles y se los pasé al taller. En esta temporada las cotizaciones normalmente tardan de 1 a 2 días hábiles; en cuanto esté lista te la comparto por este medio.`;
          responseText = quoteRequestedText;
          if (result.response.candidates && result.response.candidates[0].content) {
            contents.push(result.response.candidates[0].content);
            contents.push({
              role: 'user',
              parts: [{
                functionResponse: {
                  name: 'notificar_solicitud_cotizacion',
                  response: {
                    solicitud_enviada: true,
                    instruccion: 'Dile al cliente, en una o dos frases, que ya pasaste los detalles al taller y que, en cuanto esté lista, se la compartes por este medio. El ÚNICO plazo que puedes dar es que normalmente las cotizaciones tardan de 1 a 2 días hábiles; NUNCA digas "pronto", "en un momento", "en breve" ni una hora o día exacto. NO des precios. Si en su último mensaje además hizo una pregunta, contéstala brevemente con las reglas de negocio; si no sabes la respuesta, invoca avisar_duda_al_equipo. No menciones herramientas ni notificaciones.',
                  },
                },
              }],
            });
            try {
              const followUp = await model.generateContent({ contents });
              const followCall = followUp.response.functionCalls()?.[0];
              if (followCall?.name === 'avisar_duda_al_equipo') {
                toolsUsed.push(followCall.name);
                await escalateDoubt(String((followCall.args as { duda?: string })?.duda || ''));
                responseText = `${quoteRequestedText} Sobre tu duda, la confirmo con el equipo y te aviso por aquí.`;
              } else if (!followCall) {
                responseText = followUp.response.text() || quoteRequestedText;
              }
            } catch (e) {
              console.error('Error redactando respuesta de solicitud de cotización:', e);
            }
          }
        }
      } else {
        responseText = result.response.text();
      }

      if (!responseText) {
        // Silencio intencional (regla "Cierres de conversación"): si el cliente solo cerró con un
        // "gracias"/"ok"/emoji y el modelo terminó normal sin texto ni herramientas, no se manda nada.
        // Cualquier otro texto vacío (bloqueo, corte por tokens, pregunta real) sigue con el mensaje de respaldo.
        const finish = result.response.candidates?.[0]?.finishReason;
        const lastClientText = recentMessages.slice().reverse().find((m) => m.direction === 'INBOUND')?.content?.trim() || '';
        const isClosing = /^(ok(ey|i)?|vale|va|listo|perfecto|excelente|gracias|muchas gracias|de nada|igualmente|saludos|👍|🙏|😊|❤️)([\s,.!¡]+(ok(ey|i)?|vale|listo|perfecto|gracias|muchas gracias|🙏|👍|😊))*[\s.!¡]*$/i.test(lastClientText);
        if (toolsUsed.length === 0 && String(finish) === 'STOP' && isClosing) {
          console.log(`[BOT] Cierre del cliente sin respuesta para ${contactId}: no se manda mensaje.`);
          return;
        }
        responseText = "Entendido. ¿Tienes alguna otra duda o te puedo ayudar con algo más?";
      }
    } catch (error: any) {
      console.error("Error crítico en Gemini (main):", error);
      // Nunca se le manda un mensaje de error al cliente: se avisa al equipo y el bot
      // retoma solo con el siguiente mensaje del cliente (botMode se queda activo).
      await reportBotFailure(contact, error);
      return;
    }

    // Respuesta vieja: si mientras Gemini armaba esto llegó otro mensaje del cliente que no estaba en el
    // historial que leímos, esta respuesta ya no lo toma en cuenta. Se descarta y contesta la corrida de
    // ese mensaje (espera el candado y lee todo junto), en vez de mandar dos respuestas seguidas.
    // Solo si no se usó ninguna herramienta: con herramientas ya hubo efectos (avisos, fotos) y la
    // respuesta sale igual.
    if (toolsUsed.length === 0) {
      const newest = await latestBotTriggerMessage(contactId).catch(() => null);
      if (newest && !recentMessages.some((m) => m.id === newest.id)) {
        console.warn(`[BOT] Respuesta descartada para ${contactId}: llegó un mensaje nuevo del cliente mientras se generaba.`);
        return;
      }
    }

    // Enviar el mensaje físico por WhatsApp
    let metaMessageId = `ai_sim_${Date.now()}`;
    try {
      if (!contact.name?.includes("Simulador")) {
        const metaRes = await sendMessageToMeta(contact.phone, {
          type: 'text',
          text: { body: responseText }
        });
        if (metaRes?.messages?.[0]?.id) {
          metaMessageId = metaRes.messages[0].id;
        }
      }
    } catch (e) {
      console.error("Error enviando WhatsApp al cliente:", e);
    }

    // Guardar respuesta en la BD como salida (OUTBOUND)
    const savedMessage = await prisma.whatsAppMessage.create({
      data: {
        contactId: contact.id,
        messageId: metaMessageId,
        direction: 'OUTBOUND',
        type: 'TEXT',
        content: responseText,
        status: 'SENT',
        // Qué influyó en esta respuesta (se muestra en el chat del CRM para depurar al bot)
        aiTrace: JSON.stringify({ rules: rag.sources, tools: toolsUsed, upTo: lastSeenInboundId }),
      }
    });

    const pusherMessage = { ...savedMessage };
    if (pusherMessage.mediaUrl && pusherMessage.mediaUrl.length > 5000) {
      pusherMessage.mediaUrl = 'FETCH_REQUIRED';
    }
    await notificationEmitter.emit('whatsapp_message', { message: pusherMessage, contact });
    
  } catch (error) {
    console.error("Error en processAIAgentResponse:", error);
    const failed = await prisma.whatsAppContact.findUnique({ where: { id: contactId } }).catch(() => null);
    if (failed) await reportBotFailure(failed, error);
  }
}

export async function deleteConversationService(contactId: string) {
  return await prisma.$transaction(async (tx) => {
    // 1. Desvincular cotizaciones para que no se pierdan ni fallen por FK
    await tx.quote.updateMany({
      where: { contactId },
      data: { contactId: null },
    });

    // 2. Eliminar logs de IA si existen
    await tx.aiUsageLog.deleteMany({
      where: { contactId },
    });

    // 3. Eliminar todos los mensajes asociados
    await tx.whatsAppMessage.deleteMany({
      where: { contactId },
    });

    // 4. Eliminar el contacto de WhatsApp
    await tx.whatsAppContact.delete({
      where: { id: contactId },
    });

    return true;
  });
}

export async function clearConversationMessagesService(contactId: string) {
  return await prisma.$transaction(async (tx) => {
    await tx.whatsAppMessage.deleteMany({
      where: { contactId },
    });
    return true;
  });
}

