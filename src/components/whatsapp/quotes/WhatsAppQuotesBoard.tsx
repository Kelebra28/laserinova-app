'use client';

import { useState } from 'react';
import type { QuoteStage, StageFilter } from '@/constants/whatsapp-quotes.constants';
import { groupByMonthAndWeek, matchesFilter, matchesSearch, type WhatsAppQuoteRow } from '@/lib/whatsapp-quotes';
import BoardToolbar from './BoardToolbar';
import QuoteRequestRow from './QuoteRequestRow';
import SummaryCards from './SummaryCards';

export default function WhatsAppQuotesBoard({ rows, now }: { rows: WhatsAppQuoteRow[]; now: Date }) {
  const [filter, setFilter] = useState<StageFilter>('pending');
  const [query, setQuery] = useState('');
  const [oldestFirst, setOldestFirst] = useState(false);

  const counts: Record<QuoteStage, number> = { todo: 0, to_send: 0, sent: 0, won: 0, lost: 0 };
  for (const row of rows) counts[row.stage]++;
  const months = groupByMonthAndWeek(rows.filter((r) => matchesFilter(r.stage, filter) && matchesSearch(r, query)), oldestFirst);

  return (
    <>
      <SummaryCards counts={counts} selected={filter} onSelect={setFilter} />
      <BoardToolbar filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} oldestFirst={oldestFirst} onToggleOrder={() => setOldestFirst((v) => !v)} />

      {months.length === 0 && <p className="rounded-2xl border border-gray-200 bg-white px-4 py-10 text-center text-sm text-gray-500">{query ? 'Nada coincide con tu búsqueda.' : 'No hay cotizaciones aquí.'}</p>}

      {months.map((month, i) => (
        <details key={`${filter}-${oldestFirst}-${month.key}`} open={i === 0 || query !== ''} className="mb-4">
          <summary className="cursor-pointer py-1 text-base font-semibold text-gray-900">
            {month.label.charAt(0).toUpperCase() + month.label.slice(1)} <span className="text-sm font-normal text-gray-500">· {month.total}</span>
          </summary>
          {month.weeks.map((week) => (
            <section key={week.key} className="mt-3">
              <h3 className="mb-1.5 text-xs font-semibold text-gray-500">{week.label} · {week.rows.length}</h3>
              <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {week.rows.map((row) => <QuoteRequestRow key={row.id} row={row} now={now} />)}
              </ul>
            </section>
          ))}
        </details>
      ))}
    </>
  );
}
