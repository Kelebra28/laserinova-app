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
  "space-y-3 text-sm leading-relaxed text-gray-800 [&_a]:underline [&_h2]:pt-3 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-gray-900 [&_h3]:font-bold [&_h3]:text-gray-900 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs [&_th]:border [&_th]:border-gray-200 [&_th]:bg-gray-50 [&_th]:p-2 [&_th]:text-left [&_th]:align-top [&_td]:border [&_td]:border-gray-200 [&_td]:p-2 [&_td]:align-top [&_.selectedCell]:bg-gray-100";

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
  { filter: "DRAFT", label: "Borradores", hint: "Falta publicarlos", accent: "text-amber-600" },
  { filter: "SCHEDULED", label: "Programados", hint: "Salen en su fecha", accent: "text-gray-500" },
  { filter: "PUBLISHED", label: "Publicados", hint: "Se ven en la tienda", accent: "text-emerald-600" },
  { filter: "ALL", label: "Artículos", hint: "Todo lo escrito", accent: "text-gray-900" },
] as const;
