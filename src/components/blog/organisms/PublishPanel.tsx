import ActionButton from "@/components/ui/atoms/ActionButton";
import Checklist from "../molecules/Checklist";
import { BLOG_CHECKLIST, BLOG_COPY, BLOG_STATUS, type BlogStatus } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";

type Props = {
  status: BlogStatus;
  saving: boolean;
  missing: string[];
  scheduledAt: string;
  minutes: number;
  onSchedule: (value: string) => void;
  onSave: (status: BlogStatus) => void;
};

export default function PublishPanel({ status, saving, missing, scheduledAt, minutes, onSchedule, onSave }: Props) {
  const published = status === BLOG_STATUS.PUBLISHED;
  const blocked = missing.length > 0;
  return (
    <section className={`${UI.card} space-y-3 overflow-hidden p-4`}>
      <div className="-mx-4 -mt-4 flex items-baseline justify-between bg-emerald-100 px-4 py-3">
        <h2 className="text-sm font-bold text-emerald-800">{BLOG_COPY.publishPanel}</h2>
        {minutes > 0 && <span className={UI.hint}>Lectura: {minutes} min</span>}
      </div>
      <Checklist items={BLOG_CHECKLIST.map((label) => ({ label, done: !missing.includes(label) }))} />
      <ActionButton className="w-full" tone="success" onClick={() => onSave(BLOG_STATUS.PUBLISHED)} loading={saving} disabled={blocked}>
        {published ? "Guardar cambios" : "Publicar ahora"}
      </ActionButton>
      <ActionButton className="w-full" tone="secondary" onClick={() => onSave(BLOG_STATUS.DRAFT)} disabled={saving}>
        {published ? "Pasar a borrador" : "Guardar borrador"}
      </ActionButton>
      {!published && (
        <details open={status === BLOG_STATUS.SCHEDULED}>
          <summary className="cursor-pointer text-xs font-bold text-gray-600">{BLOG_COPY.schedule}</summary>
          <div className="mt-2 space-y-2">
            <input type="datetime-local" aria-label={BLOG_COPY.schedule} value={scheduledAt} onChange={(e) => onSchedule(e.target.value)} className={UI.control} />
            <ActionButton className="w-full" tone="secondary" onClick={() => onSave(BLOG_STATUS.SCHEDULED)} disabled={!scheduledAt || blocked || saving}>Programar</ActionButton>
          </div>
        </details>
      )}
    </section>
  );
}
