import { prisma } from "@/lib/prisma";
import { BLOG_CACHE_TTL_MS, BLOG_STATUS, BLOG_TIME_ZONE } from "@/constants/blog.constants";
import { markdownToSections } from "@/lib/blog-blocks";
import type { BlogFaq, BlogLink } from "@/types/blog";

/** AAAA-MM-DD en hora de México. */
const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: BLOG_TIME_ZONE });

async function loadPosts() {
  const rows = await prisma.blogPost.findMany({
    where: { active: true, status: { in: [BLOG_STATUS.PUBLISHED, BLOG_STATUS.SCHEDULED] } },
    orderBy: { publishedAt: "desc" },
  });
  return rows.flatMap((p) => {
    if (!p.publishedAt) return [];
    return [{
      visibleAt: p.publishedAt.getTime(),
      post: {
        slug: p.slug,
        title: p.title,
        dek: p.dek ?? "",
        excerpt: p.excerpt,
        badge: p.badge ?? "",
        author: "Laser Inova",
        publishedAt: day(p.publishedAt),
        updatedAt: day(p.updatedAt > p.publishedAt ? p.updatedAt : p.publishedAt),
        image: p.coverImage ? { src: p.coverImage, alt: p.coverAlt ?? p.title } : null,
        seo: { title: p.seoTitle ?? p.title, description: p.seoDescription ?? p.excerpt },
        sections: markdownToSections(p.content),
        faqs: (p.faqs ?? []) as BlogFaq[],
        related: (p.related ?? []) as BlogLink[],
        cta: p.ctaTitle ? { title: p.ctaTitle, text: p.ctaText ?? "", whatsappMessage: p.ctaWhatsapp ?? "" } : null,
      },
    }];
  });
}

let cache: { at: number; ready: ReturnType<typeof loadPosts> } | null = null;

/** Publicados a esta hora. La lectura a la base se guarda unos minutos; los programados se filtran en cada petición. */
export async function getPublishedPosts() {
  if (!cache || Date.now() - cache.at > BLOG_CACHE_TTL_MS) {
    const entry = { at: Date.now(), ready: loadPosts() };
    cache = entry;
    entry.ready.catch(() => { if (cache === entry) cache = null; });
  }
  const now = Date.now();
  return (await cache.ready).filter((r) => r.visibleAt <= now).map((r) => r.post);
}

export const clearPublishedPostsCache = () => { cache = null; };
