import type { ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import CountBadge from "@/components/ui/atoms/CountBadge";
import { UI } from "@/constants/ui.constants";

type Props = { title: string; hint: string; icon: LucideIcon; iconClass: string; count?: number; children: ReactNode };

/** Sección plegable con ícono, explicación y cuántos elementos tiene. */
export default function CollapsibleCard({ title, hint, icon: Icon, iconClass, count, children }: Props) {
  return (
    <details className={`${UI.card} group`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className={`rounded-xl p-2 ${iconClass}`}><Icon className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-gray-900">{title}</span>
          <span className="block text-xs text-gray-500">{hint}</span>
        </span>
        {count !== undefined && <CountBadge>{count}</CountBadge>}
        <ChevronDown className="h-4 w-4 text-gray-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-gray-100 p-4">{children}</div>
    </details>
  );
}
