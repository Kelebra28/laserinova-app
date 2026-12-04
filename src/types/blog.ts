import type { BlogStatus } from "@/constants/blog.constants";

export type BlogFaq = { q: string; a: string };
export type BlogLink = { label: string; href: string };

export type BlogPostInput = {
  title: string;
  slug: string;
  dek: string;
  excerpt: string;
  badge: string;
  content: string;
  coverImage: string;
  coverAlt: string;
  seoTitle: string;
  seoDescription: string;
  faqs: BlogFaq[];
  related: BlogLink[];
  ctaTitle: string;
  ctaText: string;
  ctaWhatsapp: string;
  status: BlogStatus;
  /** Fecha y hora local del navegador (datetime-local) cuando está programado; ISO al guardar. */
  scheduledAt: string;
};

export type BlogPostItem = BlogPostInput & { id: string; publishedAt: string | null; updatedAt: string };

/** Formato de contenido que lee la tienda. */
export type Inline = string | { strong: string } | { em: string } | { link: string; href: string };
export type RichText = string | Inline[];
export type Block =
  | { type: "p"; text: RichText }
  | { type: "h3"; text: string }
  | { type: "ul" | "ol"; items: RichText[] }
  | { type: "table"; head: RichText[]; rows: RichText[][] };
export type Section = { id: string; heading: string; body: Block[] };
