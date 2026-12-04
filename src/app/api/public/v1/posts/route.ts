import { NextResponse } from "next/server";
import { cacheHeaders, guardPublicApi } from "@/lib/public-api";
import { getPublishedPosts } from "@/lib/blog-public";
import { BLOG_API_PAGE } from "@/constants/blog.constants";

const positive = (v: string | null, fallback: number) => {
  const n = Math.floor(Number(v));
  return n >= 1 ? n : fallback;
};

export async function GET(request: Request) {
  const denied = guardPublicApi(request);
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const page = positive(params.get("page"), 1);
  const limit = Math.min(positive(params.get("limit"), BLOG_API_PAGE.default), BLOG_API_PAGE.max);
  try {
    const all = await getPublishedPosts();
    const posts = all.slice((page - 1) * limit, page * limit).map(({ slug, title, excerpt, badge, publishedAt, updatedAt, image }) => ({ slug, title, excerpt, badge, publishedAt, updatedAt, image }));
    return NextResponse.json({ posts, total: all.length }, { headers: cacheHeaders });
  } catch (e) {
    // Nunca una lista vacía con 200: la tienda debe saber que falló.
    console.error("[posts] no se pudo leer el blog", e);
    return NextResponse.json({ error: "No disponible" }, { status: 503 });
  }
}
