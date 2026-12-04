import { BLOG_SUMMARY_CARDS, BLOG_TONES, type BlogFilter } from "@/constants/blog.constants";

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
          className={`rounded-2xl p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${BLOG_TONES[card.filter].solid} ${selected === card.filter ? "ring-2 ring-gray-900 ring-offset-2" : ""}`}
        >
          <span className={`block text-3xl font-bold tabular-nums`}>{counts[card.filter]}</span>
          <span className="block text-sm font-semibold">{card.label}</span>
          <span className="block text-xs text-white/80">{card.hint}</span>
        </button>
      ))}
    </div>
  );
}
