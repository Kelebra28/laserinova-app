import type { BlogPost } from "@prisma/client";
import { BLOG_STATUS, type BlogStatus } from "@/constants/blog.constants";
import type { BlogFaq, BlogLink, BlogPostItem } from "@/types/blog";

/** Fila de la base → lo que usa la pantalla. Un programado cuya fecha ya pasó se muestra como publicado. */
export function toBlogPostItem(p: BlogPost, now = Date.now()): BlogPostItem {
  const waiting = p.status === BLOG_STATUS.SCHEDULED && !!p.publishedAt && p.publishedAt.getTime() > now;
  const status = p.status === BLOG_STATUS.SCHEDULED && !waiting ? BLOG_STATUS.PUBLISHED : (p.status as BlogStatus);
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    dek: p.dek ?? "",
    excerpt: p.excerpt,
    badge: p.badge ?? "",
    content: p.content,
    coverImage: p.coverImage ?? "",
    coverAlt: p.coverAlt ?? "",
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    faqs: (p.faqs ?? []) as BlogFaq[],
    related: (p.related ?? []) as BlogLink[],
    ctaTitle: p.ctaTitle ?? "",
    ctaText: p.ctaText ?? "",
    ctaWhatsapp: p.ctaWhatsapp ?? "",
    status,
    scheduledAt: waiting ? localInput(p.publishedAt!) : "",
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** Valor para <input type="datetime-local"> en hora de México (sin horario de verano). */
const localInput = (d: Date) => new Date(d.getTime() - 6 * 3_600_000).toISOString().slice(0, 16);
