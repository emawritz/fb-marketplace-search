import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import type { FilterState, SearchResponse, SearchResult } from '../types'
import { ResultCard } from './ResultCard'
import { ResultsFilters, applyFilters } from './ResultsFilters'
import { StatsPanel } from './StatsPanel'
import { ListingModal } from './ListingModal'

interface Props {
  data: SearchResponse
  previewUrl?: string | null
}

const INITIAL_FILTERS: FilterState = {
  minScore: 0,
  priceMin: null,
  priceMax: null,
  location: null,
  tiersEnabled: { deal: true, normal: true, premium: true, outlier: true },
  sortKey: 'score',
}

export function ResultsGrid({ data, previewUrl }: Props) {
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS)
  const [selected, setSelected] = useState<SearchResult | null>(null)

  const filtered = useMemo(() => applyFilters(data.results, filters), [data.results, filters])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          {previewUrl && (
            <div className="hidden h-14 w-14 overflow-hidden rounded-md border border-[var(--color-accent-dim)] sm:block">
              <img src={previewUrl} alt="ref" className="h-full w-full object-cover" />
            </div>
          )}
          <div>
            <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
              [03] Resultados ranqueados
            </div>
            <div className="mt-1 text-display text-3xl text-[var(--color-text)] sm:text-4xl">
              <span className="text-[var(--color-accent)]">{filtered.length}</span>{' '}
              <span className="italic text-[var(--color-text-muted)]">
                de {data.results.length}
              </span>{' '}
              <span className="text-mono text-base text-[var(--color-text-muted)]">
                · {data.total_listings} scrapeados
              </span>
            </div>
          </div>
        </div>

        <SortPills value={filters.sortKey} onChange={(s) => setFilters((f) => ({ ...f, sortKey: s }))} />
      </div>

      <div className="divider mt-6" />

      {/* Layout: filtros + stats a la izq, grid a la der */}
      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[280px_1fr]">
        <aside className="flex flex-col gap-4 xl:sticky xl:top-6 xl:self-start">
          <ResultsFilters filters={filters} onChange={setFilters} results={data.results} />
          <StatsPanel stats={data.stats} queriesUsed={data.queries_used} />
        </aside>

        <div>
          {filtered.length === 0 ? (
            <EmptyFiltered onReset={() => setFilters(INITIAL_FILTERS)} />
          ) : (
            <div className="grid-fluid">
              {filtered.map((r, i) => (
                <ResultCard
                  key={r.listing_id || `${r.rank}-${i}`}
                  result={r}
                  index={i}
                  onSelect={setSelected}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
        <span>search_id · {data.search_id.slice(0, 8)}</span>
        <span>query · "{data.query}"</span>
      </div>

      <ListingModal result={selected} referenceImage={previewUrl ?? null} onClose={() => setSelected(null)} />
    </motion.div>
  )
}

function SortPills({
  value,
  onChange,
}: {
  value: FilterState['sortKey']
  onChange: (v: FilterState['sortKey']) => void
}) {
  const options: { key: FilterState['sortKey']; label: string }[] = [
    { key: 'score', label: 'Similitud' },
    { key: 'price-asc', label: 'Precio ↑' },
    { key: 'price-desc', label: 'Precio ↓' },
    { key: 'recent', label: 'Reciente' },
  ]

  return (
    <div className="flex items-center gap-1 rounded-full border border-[var(--color-line)] bg-[var(--color-bg-deep)] p-1">
      {options.map((o) => {
        const active = o.key === value
        return (
          <button
            key={o.key}
            onClick={() => onChange(o.key)}
            className={`rounded-full px-3 py-1.5 text-mono text-[0.65rem] uppercase tracking-[0.14em] transition-colors ${
              active
                ? 'bg-[var(--color-accent)] text-[var(--color-bg-deep)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function EmptyFiltered({ onReset }: { onReset: () => void }) {
  return (
    <div className="surface flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
        sin matches con esos filtros
      </div>
      <p className="max-w-[40ch] text-sm text-[var(--color-text-muted)]">
        Probá bajando el score mínimo o ampliar el rango de precio.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="mt-2 rounded-full border border-[var(--color-line)] px-4 py-1.5 text-mono text-xs uppercase tracking-[0.14em] text-[var(--color-text)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
      >
        reset filtros
      </button>
    </div>
  )
}
