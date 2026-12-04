import type { RefObject } from "react";
import ActionButton from "@/components/ui/atoms/ActionButton";
import FormField from "@/components/ui/molecules/FormField";
import { BLOG_FORMATS, BLOG_LIMITS, type BlogFormat } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";

type Props = { value: string; minutes: number; inputRef: RefObject<HTMLTextAreaElement | null>; onChange: (v: string) => void; onFormat: (f: BlogFormat) => void };

export default function ContentEditor({ value, minutes, inputRef, onChange, onFormat }: Props) {
  return (
    <FormField label="Contenido" htmlFor="blog-content" hint={`Deja una línea en blanco entre párrafos.${minutes ? ` Lectura: ${minutes} min.` : ""}`}>
      <div className="flex flex-wrap gap-1">
        {BLOG_FORMATS.map((f) => (
          <ActionButton key={f.label} tone="secondary" onClick={() => onFormat(f)}>{f.label}</ActionButton>
        ))}
      </div>
      <textarea id="blog-content" ref={inputRef} rows={18} maxLength={BLOG_LIMITS.content} value={value} onChange={(e) => onChange(e.target.value)} className={`${UI.control} leading-relaxed`} />
    </FormField>
  );
}
