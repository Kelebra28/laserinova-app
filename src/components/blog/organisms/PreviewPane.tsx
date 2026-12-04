import CategoryBadge from "../atoms/CategoryBadge";
import BlockView from "../molecules/BlockView";
import { markdownToSections } from "@/lib/blog-blocks";
import { UI } from "@/constants/ui.constants";
import type { BlogPostInput } from "@/types/blog";

export default function PreviewPane({ post }: { post: BlogPostInput }) {
  return (
    <article className={`${UI.card} overflow-hidden`}>
      {post.coverImage && <img src={post.coverImage} alt={post.coverAlt || post.title} className="max-h-72 w-full object-cover" />}
      <div className="space-y-3 p-6 text-sm leading-relaxed text-gray-700">
        {post.badge && <CategoryBadge name={post.badge} />}
        <h1 className={UI.title}>{post.title || "Sin título"}</h1>
        {post.dek && <p className="text-base text-gray-500">{post.dek}</p>}
        {markdownToSections(post.content).map((s) => (
          <section key={s.id} className="space-y-3">
            {s.heading && <h2 className="pt-2 text-lg font-bold text-gray-900">{s.heading}</h2>}
            {s.body.map((b, i) => <BlockView key={i} block={b} />)}
          </section>
        ))}
        {post.faqs.filter((f) => f.q).map((f, i) => (
          <div key={i}><p className="font-bold text-gray-900">{f.q}</p><p>{f.a}</p></div>
        ))}
        {post.ctaTitle && (
          <div className="rounded-xl bg-violet-700 p-4 text-white"><p className="font-bold">{post.ctaTitle}</p><p className="text-violet-100">{post.ctaText}</p></div>
        )}
        <p className={UI.hint}>La tienda usa sus propios estilos.</p>
      </div>
    </article>
  );
}
