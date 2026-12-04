import { ArrowLeft } from "lucide-react";
import ActionButton from "@/components/ui/atoms/ActionButton";
import SegmentedControl from "@/components/ui/atoms/SegmentedControl";
import StatusBadge from "../atoms/StatusBadge";
import { BLOG_STATUS, BLOG_VIEWS, type BlogStatus, type BlogView } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";

type Props = {
  status: BlogStatus;
  dirty: boolean;
  saving: boolean;
  missing: string[];
  view: BlogView;
  onView: (v: BlogView) => void;
  onBack: () => void;
  onSave: (status: BlogStatus) => void;
  scheduledAt: string;
  onSchedule: (value: string) => void;
};

export default function EditorToolbar({ status, dirty, saving, missing, view, onView, onBack, onSave, scheduledAt, onSchedule }: Props) {
  const published = status === BLOG_STATUS.PUBLISHED;
  return (
    <div className={`${UI.card} sticky top-2 z-10 space-y-2 p-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton tone="ghost" onClick={onBack} disabled={saving}><ArrowLeft className="h-4 w-4" />Artículos</ActionButton>
        <StatusBadge status={status} />
        {dirty && <span className="text-[11px] font-bold text-amber-600">Sin guardar</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="lg:hidden"><SegmentedControl value={view} onChange={onView} options={BLOG_VIEWS} label="Vista" /></div>
          <ActionButton tone="secondary" onClick={() => onSave(BLOG_STATUS.DRAFT)} loading={saving}>{published ? "Pasar a borrador" : "Guardar borrador"}</ActionButton>
          {!published && (
            <>
              <input type="datetime-local" aria-label="Fecha para programar" value={scheduledAt} onChange={(e) => onSchedule(e.target.value)} className="rounded-xl border border-gray-200 px-2 py-1.5 text-xs" />
              <ActionButton tone="secondary" onClick={() => onSave(BLOG_STATUS.SCHEDULED)} disabled={!scheduledAt || missing.length > 0}>Programar</ActionButton>
            </>
          )}
          <ActionButton onClick={() => onSave(BLOG_STATUS.PUBLISHED)} loading={saving} disabled={missing.length > 0}>{published ? "Guardar cambios" : "Publicar"}</ActionButton>
        </div>
      </div>
      {missing.length > 0 && <p className={`${UI.hint} text-right`}>Para publicar falta: {missing.join(", ")}.</p>}
    </div>
  );
}
