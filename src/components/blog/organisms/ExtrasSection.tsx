import PairList from "../molecules/PairList";
import FormField from "@/components/ui/molecules/FormField";
import { BLOG_LIMITS as L } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogPostInput } from "@/types/blog";

type Props = { post: BlogPostInput; onChange: <K extends keyof BlogPostInput>(key: K, value: BlogPostInput[K]) => void };

export default function ExtrasSection({ post, onChange }: Props) {
  return (
    <details className={`${UI.card} p-5`}>
      <summary className="cursor-pointer text-sm font-bold text-gray-900">Preguntas, relacionados y llamada final (opcional)</summary>
      <div className="mt-4 space-y-5">
        <PairList title="Preguntas frecuentes" addLabel="Agregar pregunta" placeholders={["Pregunta", "Respuesta"]} max={L.faqs}
          rows={post.faqs.map((f) => [f.q, f.a])} onChange={(rows) => onChange("faqs", rows.map(([q, a]) => ({ q, a })))} />
        <PairList title="Enlaces relacionados" addLabel="Agregar enlace" placeholders={["Nombre", "Enlace (/subpages/…)"]} max={L.related}
          rows={post.related.map((r) => [r.label, r.href])} onChange={(rows) => onChange("related", rows.map(([label, href]) => ({ label, href })))} />
        <FormField label="Título de la llamada final" htmlFor="blog-cta-title">
          <input id="blog-cta-title" className={UI.control} maxLength={L.ctaTitle} value={post.ctaTitle} onChange={(e) => onChange("ctaTitle", e.target.value)} />
        </FormField>
        <FormField label="Texto de la llamada" htmlFor="blog-cta-text">
          <input id="blog-cta-text" className={UI.control} maxLength={L.ctaText} value={post.ctaText} onChange={(e) => onChange("ctaText", e.target.value)} />
        </FormField>
        <FormField label="Mensaje de WhatsApp" htmlFor="blog-cta-whatsapp" hint="Lo que el cliente tendrá escrito al abrir el chat. La tienda pone tu número.">
          <input id="blog-cta-whatsapp" className={UI.control} maxLength={L.ctaWhatsapp} value={post.ctaWhatsapp} onChange={(e) => onChange("ctaWhatsapp", e.target.value)} />
        </FormField>
      </div>
    </details>
  );
}
