import { BLOG_WORDS_PER_MINUTE, type BlogFormat } from "@/constants/blog.constants";
import type { BlogPostInput } from "@/types/blog";

export const formatBlogDate = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

export function readingMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return words ? Math.max(1, Math.round(words / BLOG_WORDS_PER_MINUTE)) : 0;
}

/** Lo que impide publicar (misma regla que valida el servidor). */
export function missingToPublish(post: BlogPostInput): string[] {
  return [!post.title.trim() && "título", !post.excerpt.trim() && "resumen", !post.content.trim() && "contenido"].filter((x): x is string => !!x);
}

/** Aplica un formato sobre la selección y devuelve el texto nuevo y qué dejar seleccionado. */
export function applyFormat(text: string, start: number, end: number, { before, after, sample }: BlogFormat) {
  const selected = text.slice(start, end) || sample;
  return {
    value: text.slice(0, start) + before + selected + after + text.slice(end),
    start: start + before.length,
    end: start + before.length + selected.length,
  };
}
