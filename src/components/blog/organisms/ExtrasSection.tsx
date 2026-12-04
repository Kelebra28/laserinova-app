import { HelpCircle, Link2, MessageCircle } from "lucide-react";
import CollapsibleCard from "../molecules/CollapsibleCard";
import FaqList from "./FaqList";
import RelatedList from "./RelatedList";
import FormField from "@/components/ui/molecules/FormField";
import { BLOG_LIMITS as L } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogPostInput } from "@/types/blog";

type Props = { post: BlogPostInput; onChange: <K extends keyof BlogPostInput>(key: K, value: BlogPostInput[K]) => void };

export default function ExtrasSection({ post, onChange }: Props) {
  return (
    <>
      <CollapsibleCard title="Preguntas frecuentes" hint="Aparecen al final del artículo." icon={HelpCircle} iconClass="bg-amber-100 text-amber-700" count={post.faqs.length}>
        <FaqList faqs={post.faqs} onChange={(v) => onChange("faqs", v)} />
      </CollapsibleCard>
      <CollapsibleCard title="Enlaces relacionados" hint="Otras páginas de la tienda que le sirven al lector." icon={Link2} iconClass="bg-sky-100 text-sky-700" count={post.related.length}>
        <RelatedList links={post.related} onChange={(v) => onChange("related", v)} />
      </CollapsibleCard>
      <CollapsibleCard title="Llamada a WhatsApp" hint="El recuadro final que invita a escribirte." icon={MessageCircle} iconClass="bg-violet-100 text-violet-700">
        <div className="space-y-3">
          <FormField label="Título del recuadro" htmlFor="blog-cta-title">
            <input id="blog-cta-title" className={UI.control} placeholder="¿Tienes fecha de evento?" maxLength={L.ctaTitle} value={post.ctaTitle} onChange={(e) => onChange("ctaTitle", e.target.value)} />
          </FormField>
          <FormField label="Texto del recuadro" htmlFor="blog-cta-text">
            <textarea id="blog-cta-text" rows={2} className={`${UI.control} resize-none [field-sizing:content]`} maxLength={L.ctaText} value={post.ctaText} onChange={(e) => onChange("ctaText", e.target.value)} />
          </FormField>
          <FormField label="Mensaje que el cliente tendrá escrito" htmlFor="blog-cta-whatsapp" hint="La tienda pone tu número.">
            <textarea id="blog-cta-whatsapp" rows={2} className={`${UI.control} resize-none [field-sizing:content]`} maxLength={L.ctaWhatsapp} value={post.ctaWhatsapp} onChange={(e) => onChange("ctaWhatsapp", e.target.value)} />
          </FormField>
        </div>
      </CollapsibleCard>
    </>
  );
}
