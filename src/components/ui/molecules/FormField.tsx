import type { ReactNode } from "react";
import { UI } from "@/constants/ui.constants";

type Props = { label: string; htmlFor: string; hint?: string; count?: number; max?: number; children: ReactNode };

/** Etiqueta + control + ayuda, con contador de caracteres opcional. */
export default function FormField({ label, htmlFor, hint, count, max, children }: Props) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className={UI.label}>{label}</label>
        {max !== undefined && <span className={`${UI.hint} tabular-nums`}>{count ?? 0}/{max}</span>}
      </div>
      {children}
      {hint && <p className={UI.hint}>{hint}</p>}
    </div>
  );
}
