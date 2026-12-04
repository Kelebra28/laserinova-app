import { BLOG_SUMMARY_CARDS, type BlogFilter } from "@/constants/blog.constants";

type Props = { counts: Record<BlogFilter, number>; selected: BlogFilter; onSelect: (f: BlogFilter) => void };

export default function SummaryCards({ counts, selected, onSelect }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {BLOG_SUMMARY_CARDS.map((card) => (
        <button
          key={card.filter}
          type="button"
          aria-pressed={selected === card.filter}
          onClick={() => onSelect(card.filter)}
          className={`rounded-2xl border bg-white p-4 text-left transition-shadow hover:shadow-md ${selected === card.filter ? "border-gray-900 ring-1 ring-gray-900" : "border-gray-200"}`}
        >
          <span className={`block text-3xl font-bold tabular-nums ${card.accent}`}>{counts[card.filter]}</span>
          <span className="block text-sm font-semibold text-gray-900">{card.label}</span>
          <span className="block text-xs text-gray-500">{card.hint}</span>
        </button>
      ))}
    </div>
  );
}
