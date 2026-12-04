import { Plus } from "lucide-react";
import ItemCard from "../molecules/ItemCard";
import ActionButton from "@/components/ui/atoms/ActionButton";
import FormField from "@/components/ui/molecules/FormField";
import { BLOG_LIMITS as L } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogLink } from "@/types/blog";

type Props = { links: BlogLink[]; onChange: (links: BlogLink[]) => void };

export default function RelatedList({ links, onChange }: Props) {
  const update = (index: number, patch: Partial<BlogLink>) => onChange(links.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {links.map((link, i) => (
          <ItemCard key={i} title={`Enlace ${i + 1}`} onRemove={() => onChange(links.filter((_, j) => j !== i))}>
            <div className="grid gap-2 sm:grid-cols-2">
              <FormField label="Texto que se ve" htmlFor={`link-label-${i}`}>
                <input id={`link-label-${i}`} className={UI.control} placeholder="Promocionales premium" maxLength={L.linkLabel} value={link.label} onChange={(e) => update(i, { label: e.target.value })} />
              </FormField>
              <FormField label="A dónde lleva" htmlFor={`link-href-${i}`}>
                <input id={`link-href-${i}`} className={UI.control} placeholder="/subpages/…" maxLength={L.href} value={link.href} onChange={(e) => update(i, { href: e.target.value })} />
              </FormField>
            </div>
          </ItemCard>
        ))}
      </ul>
      {links.length < L.related && (
        <ActionButton tone="secondary" onClick={() => onChange([...links, { label: "", href: "" }])}><Plus className="h-3.5 w-3.5" />Agregar enlace</ActionButton>
      )}
    </div>
  );
}
