import { Check, Circle } from "lucide-react";

export default function Checklist({ items }: { items: { label: string; done: boolean }[] }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.label} className={`flex items-center gap-2 text-xs capitalize ${item.done ? "text-gray-900" : "text-gray-400"}`}>
          {item.done ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Circle className="h-3.5 w-3.5" />}
          {item.label}
        </li>
      ))}
    </ul>
  );
}
