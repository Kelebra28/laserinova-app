import ActionButton from "@/components/ui/atoms/ActionButton";
import { BLOG_COPY } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";

type Props = { value: string; onChange: (v: string) => void; onApply: () => void; onRemove: () => void; onCancel: () => void };

export default function LinkBar({ value, onChange, onApply, onRemove, onCancel }: Props) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      <input
        autoFocus
        aria-label="Dirección del enlace"
        placeholder={BLOG_COPY.linkPlaceholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); onApply(); }
          if (e.key === "Escape") onCancel();
        }}
        className={`${UI.control} min-w-48 flex-1 py-1.5`}
      />
      <ActionButton onClick={onApply}>Aplicar</ActionButton>
      <ActionButton tone="secondary" onClick={onRemove}>Quitar</ActionButton>
      <ActionButton tone="ghost" onClick={onCancel}>Cancelar</ActionButton>
    </div>
  );
}
