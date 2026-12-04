import { NextResponse } from "next/server";
import { cacheHeaders, guardPublicApi } from "@/lib/public-api";
import { getPublishedPosts } from "@/lib/blog-public";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const denied = guardPublicApi(request);
  if (denied) return denied;
  const { slug } = await ctx.params;
  try {
    const post = (await getPublishedPosts()).find((p) => p.slug === slug);
    if (!post) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    return NextResponse.json({ post }, { headers: cacheHeaders });
  } catch (e) {
    console.error("[posts] no se pudo leer el artículo", e);
    return NextResponse.json({ error: "No disponible" }, { status: 503 });
  }
}
