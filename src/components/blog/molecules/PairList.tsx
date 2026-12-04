import { Plus, Trash2 } from "lucide-react";
import ActionButton from "@/components/ui/atoms/ActionButton";
import { UI } from "@/constants/ui.constants";

type Props = {
  title: string;
  addLabel: string;
  placeholders: readonly [string, string];
  rows: [string, string][];
  max: number;
  onChange: (rows: [string, string][]) => void;
};

/** Lista de pares editables (pregunta/respuesta, nombre/enlace). */
export default function PairList({ title, addLabel, placeholders, rows, max, onChange }: Props) {
  const update = (index: number, side: 0 | 1, value: string) =>
    onChange(rows.map((row, i) => (i === index ? (side === 0 ? [value, row[1]] : [row[0], value]) : row)));

  return (
    <div className="space-y-2">
      <p className={UI.label}>{title}</p>
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="flex-1 space-y-1">
            {([0, 1] as const).map((side) => (
              <input key={side} aria-label={`${placeholders[side]} ${i + 1}`} placeholder={placeholders[side]} className={UI.control} value={row[side]} onChange={(e) => update(i, side, e.target.value)} />
            ))}
          </div>
          <ActionButton tone="danger" aria-label="Quitar" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
            <Trash2 className="h-4 w-4" />
          </ActionButton>
        </div>
      ))}
      {rows.length < max && (
        <ActionButton tone="secondary" onClick={() => onChange([...rows, ["", ""]])}><Plus className="h-3.5 w-3.5" />{addLabel}</ActionButton>
      )}
    </div>
  );
}
