import type { LucideIcon } from "lucide-react";

export type EditorTool = { label: string; icon: LucideIcon; active?: boolean; disabled?: boolean; onClick: () => void };
export type EditorAction = { label: string; onClick: () => void };
