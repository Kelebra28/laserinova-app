import { ArrowDownUp, Search } from 'lucide-react';
import { VIEW_TABS, type StageFilter } from '@/constants/whatsapp-quotes.constants';

type Props = {
  filter: StageFilter;
  onFilter: (filter: StageFilter) => void;
  query: string;
  onQuery: (query: string) => void;
  oldestFirst: boolean;
  onToggleOrder: () => void;
};

export default function BoardToolbar({ filter, onFilter, query, onQuery, oldestFirst, onToggleOrder }: Props) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="flex rounded-xl bg-gray-200/70 p-1">
        {VIEW_TABS.map((tab) => (
          <button key={tab.key} type="button" onClick={() => onFilter(tab.key)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filter === tab.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'}`}>
            {tab.label}
          </button>
        ))}
      </div>
      <label className="relative min-w-[12rem] flex-1">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Buscar nombre, teléfono o folio" aria-label="Buscar cotización" className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 outline-none focus:border-gray-900" />
      </label>
      <button type="button" onClick={onToggleOrder} className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50">
        <ArrowDownUp size={14} />{oldestFirst ? 'Más antiguas primero' : 'Más nuevas primero'}
      </button>
    </div>
  );
}
