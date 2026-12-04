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

/** Botones de formato: lo que insertan antes y después del texto seleccionado. */
export const BLOG_FORMATS = [
  { label: "Subtítulo", before: "\n## ", after: "", sample: "Subtítulo" },
  { label: "Negrita", before: "**", after: "**", sample: "texto" },
  { label: "Cursiva", before: "*", after: "*", sample: "texto" },
  { label: "Subtítulo menor", before: "\n### ", after: "", sample: "Subtítulo" },
  { label: "Lista", before: "\n- ", after: "", sample: "elemento" },
  { label: "Numerada", before: "\n1. ", after: "", sample: "paso" },
  { label: "Tabla", before: "\n\n| ", after: " | Columna |\n| --- | --- |\n| Dato | Dato |\n", sample: "Columna" },
  { label: "Enlace", before: "[", after: "](https://)", sample: "texto" },
] as const;
export type BlogFormat = (typeof BLOG_FORMATS)[number];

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
