import { ArrowLeft } from "lucide-react";
import ActionButton from "@/components/ui/atoms/ActionButton";
import SegmentedControl from "@/components/ui/atoms/SegmentedControl";
import StatusBadge from "../atoms/StatusBadge";
import { BLOG_COPY, BLOG_VIEWS, type BlogStatus, type BlogView } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";

type Props = { status: BlogStatus; dirty: boolean; view: BlogView; onView: (v: BlogView) => void; onBack: () => void };

export default function EditorHeader({ status, dirty, view, onView, onBack }: Props) {
  return (
    <header className="flex flex-wrap items-center gap-3">
      <ActionButton tone="ghost" onClick={onBack}><ArrowLeft className="h-4 w-4" />{BLOG_COPY.back}</ActionButton>
      <StatusBadge status={status} />
      <span className={dirty ? "text-[11px] font-bold text-amber-600" : UI.hint}>{dirty ? BLOG_COPY.unsaved : BLOG_COPY.saved}</span>
      <div className="ml-auto"><SegmentedControl value={view} onChange={onView} options={BLOG_VIEWS} label="Vista" /></div>
    </header>
  );
}
