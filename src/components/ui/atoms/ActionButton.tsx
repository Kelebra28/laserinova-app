import type { ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { UI } from "@/constants/ui.constants";
import { cn } from "@/lib/cn";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof UI.buttonTone; loading?: boolean };

export default function ActionButton({ tone = "primary", loading, disabled, className, children, ...props }: Props) {
  return (
    <button type="button" disabled={disabled || loading} className={cn(UI.button, UI.buttonTone[tone], className)} {...props}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}
