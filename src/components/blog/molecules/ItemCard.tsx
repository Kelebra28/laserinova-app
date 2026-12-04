import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import ActionButton from "@/components/ui/atoms/ActionButton";

type Props = { title: string; onRemove: () => void; children: ReactNode };

/** Un elemento de una lista editable: encabezado numerado, botón de quitar y sus campos. */
export default function ItemCard({ title, onRemove, children }: Props) {
  return (
    <li className="rounded-xl border border-gray-200 bg-gray-50/70 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-black uppercase tracking-wide text-gray-500">{title}</span>
        <ActionButton tone="danger" aria-label={`Quitar ${title}`} onClick={onRemove}><Trash2 className="h-4 w-4" /></ActionButton>
      </div>
      <div className="space-y-2">{children}</div>
    </li>
  );
}
