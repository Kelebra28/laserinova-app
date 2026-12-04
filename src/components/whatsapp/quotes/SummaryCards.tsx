import { SUMMARY_CARDS, type QuoteStage, type StageFilter } from '@/constants/whatsapp-quotes.constants';

type Props = { counts: Record<QuoteStage, number>; selected: StageFilter; onSelect: (stage: QuoteStage) => void };

export default function SummaryCards({ counts, selected, onSelect }: Props) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {SUMMARY_CARDS.map((card) => (
        <button
          key={card.stage}
          type="button"
          aria-pressed={selected === card.stage}
          onClick={() => onSelect(card.stage)}
          className={`rounded-2xl border bg-white p-4 text-left transition-shadow hover:shadow-md ${selected === card.stage ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-200'}`}
        >
          <span className={`block text-3xl font-bold tabular-nums ${card.accent}`}>{counts[card.stage]}</span>
          <span className="block text-sm font-semibold text-gray-900">{card.label}</span>
          <span className="block text-xs text-gray-500">{card.hint}</span>
        </button>
      ))}
    </div>
  );
}
