export const BLOG_STATUS = { DRAFT: "DRAFT", SCHEDULED: "SCHEDULED", PUBLISHED: "PUBLISHED" } as const;
export type BlogStatus = (typeof BLOG_STATUS)[keyof typeof BLOG_STATUS];

export const BLOG_LIMITS = { title: 150, slug: 120, excerpt: 300, content: 60_000, seoTitle: 70, seoDescription: 160, coverAlt: 150, dek: 300, badge: 40, faqs: 12, related: 8, faqQuestion: 200, faqAnswer: 1000, linkLabel: 100, href: 300, ctaTitle: 120, ctaText: 200, ctaWhatsapp: 300 } as const;

/** Cuánto guarda la API pública los artículos en memoria (evita leer la base en cada visita). */
export const BLOG_CACHE_TTL_MS = 2 * 60_000;


export const BLOG_FILTERS = [
  { id: "ALL", label: "Todos" },
  { id: "PUBLISHED", label: "Publicados" },
  { id: "SCHEDULED", label: "Programados" },
  { id: "DRAFT", label: "Borradores" },
] as const;
export type BlogFilter = (typeof BLOG_FILTERS)[number]["id"];

export const BLOG_VIEWS = [
  { id: "write", label: "Escribir" },
  { id: "preview", label: "Vista previa" },
] as const;
export type BlogView = (typeof BLOG_VIEWS)[number]["id"];

/** Estilos del texto del artículo dentro del editor. */
export const BLOG_PROSE =
  "space-y-3 text-sm leading-relaxed text-gray-800 [&_a]:font-medium [&_a]:text-violet-700 [&_a]:underline [&_li]:marker:text-red-500 [&_h2]:border-l-4 [&_h2]:border-red-500 [&_h2]:pl-3 [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-gray-900 [&_h3]:font-bold [&_h3]:text-gray-900 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs [&_th]:border [&_th]:border-gray-200 [&_th]:bg-gray-900 [&_th]:text-white [&_th]:p-2 [&_th]:text-left [&_th]:align-top [&_td]:border [&_td]:border-gray-200 [&_td]:p-2 [&_td]:align-top [&_.selectedCell]:bg-gray-100";

export const BLOG_WORDS_PER_MINUTE = 200;
export const BLOG_STORE_PATH = "laserinova.com › blog";
export const BLOG_DISCARD_MESSAGE = "Hay cambios sin guardar. ¿Salir y perderlos?";
export const BLOG_SAVED_MESSAGE = {
  DRAFT: "Borrador guardado",
  SCHEDULED: "Programado",
  PUBLISHED: "Publicado. La tienda puede tardar unos minutos.",
} as const;
export const BLOG_API_PAGE = { default: 60, max: 100 } as const;
export const BLOG_TIME_ZONE = "America/Mexico_City";
export const BLOG_EMPTY_POST = { title: "", slug: "", excerpt: "", dek: "", badge: "", faqs: [], related: [], ctaTitle: "", ctaText: "", ctaWhatsapp: "", scheduledAt: "", content: "", coverImage: "", coverAlt: "", seoTitle: "", seoDescription: "", status: "DRAFT" } as const;

export const BLOG_SUMMARY_CARDS = [
  { filter: "DRAFT", label: "Borradores", hint: "Falta publicarlos" },
  { filter: "SCHEDULED", label: "Programados", hint: "Salen en su fecha" },
  { filter: "PUBLISHED", label: "Publicados", hint: "Se ven en la tienda" },
  { filter: "ALL", label: "Artículos", hint: "Todo lo escrito" },
] as const;

export const BLOG_CHECKLIST = ["título", "resumen", "contenido"] as const;
export const BLOG_COPY = {
  back: "Artículos",
  unsaved: "Sin guardar",
  saved: "Sin cambios",
  titlePlaceholder: "Título del artículo",
  dekPlaceholder: "Entradilla: una o dos líneas que inviten a leer",
  publishPanel: "Publicación",
  detailsPanel: "Tarjeta del blog",
  schedule: "Programar para otra fecha",
  linkPlaceholder: "/pagina o https://…",
  linkError: "El enlace debe empezar con / o https://",
  discardTitle: "Cambios sin guardar",
} as const;

/** Un color por estado, igual en tarjetas, etiquetas y lista. */
export const BLOG_TONES = {
  DRAFT: { solid: "bg-gradient-to-br from-amber-400 to-orange-500 text-white", text: "text-amber-600", soft: "bg-amber-50 text-amber-700", dot: "bg-amber-500", card: "border-amber-200 bg-amber-50/60", ring: "border-amber-500 ring-1 ring-amber-500" },
  SCHEDULED: { solid: "bg-gradient-to-br from-sky-400 to-blue-600 text-white", text: "text-sky-600", soft: "bg-sky-50 text-sky-700", dot: "bg-sky-500", card: "border-sky-200 bg-sky-50/60", ring: "border-sky-500 ring-1 ring-sky-500" },
  PUBLISHED: { solid: "bg-gradient-to-br from-emerald-400 to-teal-600 text-white", text: "text-emerald-600", soft: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500", card: "border-emerald-200 bg-emerald-50/60", ring: "border-emerald-500 ring-1 ring-emerald-500" },
  ALL: { solid: "bg-gradient-to-br from-gray-700 to-gray-950 text-white", text: "text-gray-900", soft: "bg-gray-100 text-gray-700", dot: "bg-gray-900", card: "border-gray-200 bg-white", ring: "border-gray-900 ring-1 ring-gray-900" },
} as const;
export const BLOG_STATUS_LABEL = { DRAFT: "Borrador", SCHEDULED: "Programado", PUBLISHED: "Publicado" } as const;

/** Color fijo por categoría (se elige por el nombre), para distinguirlas de un vistazo. */
export const BLOG_BADGE_COLORS = [
  "bg-violet-100 text-violet-800",
  "bg-fuchsia-100 text-fuchsia-800",
  "bg-cyan-100 text-cyan-800",
  "bg-orange-100 text-orange-800",
  "bg-lime-100 text-lime-800",
  "bg-indigo-100 text-indigo-800",
] as const;
