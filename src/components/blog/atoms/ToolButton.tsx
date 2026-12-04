import type { LucideIcon } from "lucide-react";
import { UI } from "@/constants/ui.constants";
import { cn } from "@/lib/cn";

type Props = { label: string; icon: LucideIcon; active?: boolean; disabled?: boolean; onClick: () => void };

export default function ToolButton({ label, icon: Icon, active, disabled, onClick }: Props) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Evita que el editor pierda la selección al hacer clic.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(UI.button, "px-2", active ? UI.buttonTone.primary : "text-violet-700 hover:bg-violet-50")}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
