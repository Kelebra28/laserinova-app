import { Search } from "lucide-react";
import CollapsibleCard from "../molecules/CollapsibleCard";
import FormField from "@/components/ui/molecules/FormField";
import { BLOG_LIMITS as L, BLOG_STORE_PATH } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogPostInput } from "@/types/blog";

type Props = { post: BlogPostInput; onChange: (key: "seoTitle" | "seoDescription" | "slug", value: string) => void };

export default function SeoSection({ post, onChange }: Props) {
  return (
    <CollapsibleCard title="Cómo se ve en Google" hint="Opcional: si lo dejas vacío usa el título y el resumen." icon={Search} iconClass="bg-emerald-100 text-emerald-700">
      <div className="space-y-4">
        <div className="rounded-xl bg-gray-50 p-3">
          <p className={UI.hint}>{BLOG_STORE_PATH} › {post.slug || "…"}</p>
          <p className="truncate text-sm font-bold text-blue-800">{post.seoTitle || post.title || "Título del artículo"}</p>
          <p className="line-clamp-2 text-xs text-gray-600">{post.seoDescription || post.excerpt || "Resumen del artículo"}</p>
        </div>
        <FormField label="Título para Google" htmlFor="blog-seo-title" count={post.seoTitle.length} max={L.seoTitle}>
          <input id="blog-seo-title" className={UI.control} maxLength={L.seoTitle} value={post.seoTitle} onChange={(e) => onChange("seoTitle", e.target.value)} />
        </FormField>
        <FormField label="Descripción para Google" htmlFor="blog-seo-description" count={post.seoDescription.length} max={L.seoDescription}>
          <textarea id="blog-seo-description" rows={2} className={UI.control} maxLength={L.seoDescription} value={post.seoDescription} onChange={(e) => onChange("seoDescription", e.target.value)} />
        </FormField>
        <FormField label="Dirección" htmlFor="blog-slug" hint="Vacía sale del título. Cambiarla después de publicar rompe los enlaces anteriores.">
          <input id="blog-slug" className={UI.control} maxLength={L.slug} value={post.slug} onChange={(e) => onChange("slug", e.target.value)} />
        </FormField>
      </div>
    </CollapsibleCard>
  );
}
