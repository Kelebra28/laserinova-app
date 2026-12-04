import { BLOG_WORDS_PER_MINUTE } from "@/constants/blog.constants";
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
