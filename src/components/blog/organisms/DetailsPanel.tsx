import CoverDropzone from "../molecules/CoverDropzone";
import FormField from "@/components/ui/molecules/FormField";
import { BLOG_COPY, BLOG_LIMITS as L } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogPostInput } from "@/types/blog";

type Props = {
  post: BlogPostInput;
  uploading: boolean;
  onFile: (file: File) => void;
  onChange: (key: "coverImage" | "coverAlt" | "badge" | "excerpt", value: string) => void;
};

export default function DetailsPanel({ post, uploading, onFile, onChange }: Props) {
  return (
    <section className={`${UI.card} space-y-3 overflow-hidden p-4`}>
      <h2 className="-mx-4 -mt-4 bg-sky-100 px-4 py-3 text-sm font-bold text-sky-800">{BLOG_COPY.detailsPanel}</h2>
      <CoverDropzone value={post.coverImage} uploading={uploading} onFile={onFile} onRemove={() => onChange("coverImage", "")} />
      {post.coverImage && (
        <FormField label="Descripción de la portada" htmlFor="blog-cover-alt">
          <input id="blog-cover-alt" className={UI.control} maxLength={L.coverAlt} value={post.coverAlt} onChange={(e) => onChange("coverAlt", e.target.value)} />
        </FormField>
      )}
      <FormField label="Categoría" htmlFor="blog-badge">
        <input id="blog-badge" className={UI.control} placeholder="Promocionales" maxLength={L.badge} value={post.badge} onChange={(e) => onChange("badge", e.target.value)} />
      </FormField>
      <FormField label="Resumen" htmlFor="blog-excerpt" count={post.excerpt.length} max={L.excerpt}>
        <textarea id="blog-excerpt" rows={4} className={UI.control} maxLength={L.excerpt} value={post.excerpt} onChange={(e) => onChange("excerpt", e.target.value)} />
      </FormField>
    </section>
  );
}
