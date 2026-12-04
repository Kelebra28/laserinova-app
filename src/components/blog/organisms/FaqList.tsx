import { Plus } from "lucide-react";
import ItemCard from "../molecules/ItemCard";
import ActionButton from "@/components/ui/atoms/ActionButton";
import FormField from "@/components/ui/molecules/FormField";
import { BLOG_LIMITS as L } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogFaq } from "@/types/blog";

type Props = { faqs: BlogFaq[]; onChange: (faqs: BlogFaq[]) => void };

export default function FaqList({ faqs, onChange }: Props) {
  const update = (index: number, patch: Partial<BlogFaq>) => onChange(faqs.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {faqs.map((faq, i) => (
          <ItemCard key={i} title={`Pregunta ${i + 1}`} onRemove={() => onChange(faqs.filter((_, j) => j !== i))}>
            <FormField label="Pregunta" htmlFor={`faq-q-${i}`}>
              <input id={`faq-q-${i}`} className={`${UI.control} !font-bold`} placeholder="¿Qué suele preguntar el cliente?" maxLength={L.faqQuestion} value={faq.q} onChange={(e) => update(i, { q: e.target.value })} />
            </FormField>
            <FormField label="Respuesta" htmlFor={`faq-a-${i}`}>
              <textarea id={`faq-a-${i}`} rows={2} className={`${UI.control} resize-none leading-relaxed [field-sizing:content]`} placeholder="Respuesta corta y directa" maxLength={L.faqAnswer} value={faq.a} onChange={(e) => update(i, { a: e.target.value })} />
            </FormField>
          </ItemCard>
        ))}
      </ul>
      {faqs.length < L.faqs && (
        <ActionButton tone="secondary" onClick={() => onChange([...faqs, { q: "", a: "" }])}><Plus className="h-3.5 w-3.5" />Agregar pregunta</ActionButton>
      )}
    </div>
  );
}
