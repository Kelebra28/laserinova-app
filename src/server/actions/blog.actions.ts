"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth-guards";
import { clearPublishedPostsCache } from "@/lib/blog-public";
import { slugify } from "@/lib/public-api";
import { BLOG_LIMITS as L, BLOG_STATUS } from "@/constants/blog.constants";
import type { BlogPostInput } from "@/types/blog";

const schema = z.object({
  title: z.string().trim().min(1, "Falta el título").max(L.title),
  slug: z.string().trim().max(L.slug),
  excerpt: z.string().trim().max(L.excerpt),
  content: z.string().trim().max(L.content, "El artículo es demasiado largo"),
  coverImage: z.union([z.literal(""), z.url({ protocol: /^https$/ })]),
  coverAlt: z.string().trim().max(L.coverAlt),
  seoTitle: z.string().trim().max(L.seoTitle),
  seoDescription: z.string().trim().max(L.seoDescription),
  status: z.enum([BLOG_STATUS.DRAFT, BLOG_STATUS.SCHEDULED, BLOG_STATUS.PUBLISHED]),
  scheduledAt: z.union([z.literal(""), z.iso.datetime()]),
  dek: z.string().trim().max(L.dek),
  badge: z.string().trim().max(L.badge),
  faqs: z.array(z.object({ q: z.string().trim().min(1, "Hay una pregunta vacía").max(L.faqQuestion), a: z.string().trim().min(1, "Hay una pregunta sin respuesta").max(L.faqAnswer) })).max(L.faqs),
  related: z.array(z.object({
    label: z.string().trim().min(1, "Hay un enlace sin nombre").max(L.linkLabel),
    href: z.string().trim().max(L.href).regex(/^(https:\/\/|\/(?!\/))\S*$/, "Los enlaces deben empezar con / o https://"),
  })).max(L.related),
  ctaTitle: z.string().trim().max(L.ctaTitle),
  ctaText: z.string().trim().max(L.ctaText),
  ctaWhatsapp: z.string().trim().max(L.ctaWhatsapp),
});

type Result = { success: true; id: string; slug: string } | { success: false; error: string };

function refresh() {
  clearPublishedPostsCache();
  revalidatePath("/dashboard/blog");
}

export async function saveBlogPostAction(id: string | null, input: BlogPostInput): Promise<Result> {
  const user = await requireAdminUser();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { scheduledAt, ...data } = parsed.data;
  const live = data.status !== BLOG_STATUS.DRAFT;
  if (live && (!data.excerpt || !data.content)) return { success: false, error: "Para publicar faltan el resumen o el contenido" };
  if (live && data.coverImage && !data.coverAlt) return { success: false, error: "La portada necesita descripción" };
  if (data.status === BLOG_STATUS.SCHEDULED && !(Date.parse(scheduledAt) > Date.now())) {
    return { success: false, error: "Elige una fecha futura para programar" };
  }

  const current = id ? await prisma.blogPost.findUnique({ where: { id }, select: { slug: true, status: true, publishedAt: true } }) : null;
  // Ya salió al público: la dirección y la fecha quedan fijas, aunque regrese a borrador.
  const released = current?.publishedAt && current.publishedAt.getTime() <= Date.now() ? current : null;

  const slug = released ? released.slug : slugify(data.slug || data.title).slice(0, L.slug);
  if (!slug) return { success: false, error: "La dirección del artículo no es válida" };
  const taken = await prisma.blogPost.findUnique({ where: { slug }, select: { id: true } });
  if (taken && taken.id !== id) return { success: false, error: `Ya hay un artículo con la dirección "${slug}"` };

  const publishedAt =
    released?.publishedAt ??
    (data.status === BLOG_STATUS.PUBLISHED ? new Date() : data.status === BLOG_STATUS.SCHEDULED ? new Date(scheduledAt) : null);

  const values = {
    ...data,
    slug,
    publishedAt,
    coverImage: data.coverImage || null,
    coverAlt: data.coverAlt || null,
    seoTitle: data.seoTitle || null,
    seoDescription: data.seoDescription || null,
    dek: data.dek || null,
    badge: data.badge || null,
    ctaTitle: data.ctaTitle || null,
    ctaText: data.ctaText || null,
    ctaWhatsapp: data.ctaWhatsapp || null,
  };

  const post = id
    ? await prisma.blogPost.update({ where: { id }, data: values })
    : await prisma.blogPost.create({ data: { ...values, authorName: user.name ?? null } });
  refresh();
  return { success: true, id: post.id, slug: post.slug };
}

/** Quita el artículo del CRM y de la tienda sin borrarlo de la base. Libera su dirección. */
export async function deleteBlogPostAction(id: string) {
  await requireAdminUser();
  const post = await prisma.blogPost.findUniqueOrThrow({ where: { id }, select: { slug: true } });
  await prisma.blogPost.update({ where: { id }, data: { active: false, slug: `${post.slug.slice(0, L.slug)}--${id}` } });
  refresh();
}
