import type { FilterState, PriceTier, SearchResult } from '../types'
import { tierColor, tierLabel } from '../lib/format'

interface Props {
  filters: FilterState
  onChange: (next: FilterState) => void
  results: SearchResult[]
}

const TIERS: PriceTier[] = ['deal', 'normal', 'premium', 'outlier']

export function ResultsFilters({ filters, onChange, results }: Props) {
  const locations = uniqueLocations(results)
  const priceBounds = priceRange(results)

  const update = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChange({ ...filters, [key]: value })
  }

  const toggleTier = (tier: PriceTier) => {
    onChange({
      ...filters,
      tiersEnabled: { ...filters.tiersEnabled, [tier]: !filters.tiersEnabled[tier] },
    })
  }

  return (
    <div className="surface flex flex-col gap-5 p-5">
      <div className="flex items-center justify-between">
        <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
          [04] Filtros
        </div>
        <button
          type="button"
          onClick={() =>
            onChange({
              minScore: 0,
              priceMin: null,
              priceMax: null,
              location: null,
              tiersEnabled: { deal: true, normal: true, premium: true, outlier: true },
              sortKey: filters.sortKey,
            })
          }
          className="text-mono text-[0.65rem] uppercase tracking-[0.14em] text-[var(--color-text-muted)] underline underline-offset-4 transition-colors hover:text-[var(--color-accent)]"
        >
          reset
        </button>
      </div>

      {/* Score min */}
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
          <span>score min</span>
          <span className="text-base text-[var(--color-accent)]">
            {Math.round(filters.minScore * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={filters.minScore}
          onChange={(e) => update('minScore', Number(e.target.value))}
          className="w-full accent-[var(--color-accent)]"
        />
      </div>

      {/* Price range */}
      {priceBounds && (
        <div className="flex flex-col gap-2">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
            precio (ARS)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              placeholder={`min ${formatThousands(priceBounds.min)}`}
              value={filters.priceMin}
              onChange={(v) => update('priceMin', v)}
            />
            <NumberInput
              placeholder={`max ${formatThousands(priceBounds.max)}`}
              value={filters.priceMax}
              onChange={(v) => update('priceMax', v)}
            />
          </div>
        </div>
      )}

      {/* Tier toggles */}
      <div className="flex flex-col gap-2">
        <div className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
          tier de precio
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TIERS.map((t) => {
            const active = filters.tiersEnabled[t]
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleTier(t)}
                className="rounded-full border px-3 py-1 text-mono text-[0.6rem] uppercase tracking-[0.14em] transition-colors"
                style={{
                  borderColor: active ? tierColor(t) : 'var(--color-line)',
                  color: active ? tierColor(t) : 'var(--color-text-dim)',
                  background: active ? 'transparent' : 'var(--color-bg-deep)',
                }}
              >
                {tierLabel(t)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Location */}
      {locations.length > 1 && (
        <div className="flex flex-col gap-2">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
            ubicacion
          </div>
          <select
            value={filters.location ?? ''}
            onChange={(e) => update('location', e.target.value || null)}
            className="w-full rounded border border-[var(--color-line)] bg-[var(--color-bg-deep)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
          >
            <option value="">todas</option>
            {locations.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

function NumberInput({
  value,
  onChange,
  placeholder,
}: {
  value: number | null
  onChange: (v: number | null) => void
  placeholder: string
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => {
        const raw = e.target.value
        if (raw === '') {
          onChange(null)
        } else {
          const num = Number(raw)
          onChange(Number.isFinite(num) ? num : null)
        }
      }}
      className="w-full rounded border border-[var(--color-line)] bg-[var(--color-bg-deep)] px-2.5 py-2 text-mono text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-dim)] focus:border-[var(--color-accent)]"
    />
  )
}

function uniqueLocations(results: SearchResult[]): string[] {
  const set = new Set<string>()
  for (const r of results) {
    if (r.location) set.add(r.location.trim())
  }
  return Array.from(set).sort()
}

function priceRange(results: SearchResult[]): { min: number; max: number } | null {
  const prices = results.map((r) => r.price_numeric).filter((p): p is number => p !== null && p > 0)
  if (!prices.length) return null
  return { min: Math.min(...prices), max: Math.max(...prices) }
}

function formatThousands(n: number): string {
  return new Intl.NumberFormat('es-AR').format(Math.round(n))
}

export function applyFilters(results: SearchResult[], filters: FilterState): SearchResult[] {
  let arr = results.filter((r) => {
    if (r.score < filters.minScore) return false
    if (!filters.tiersEnabled[r.price_tier]) return false
    if (filters.location && r.location !== filters.location) return false
    if (filters.priceMin !== null && (r.price_numeric === null || r.price_numeric < filters.priceMin)) return false
    if (filters.priceMax !== null && (r.price_numeric === null || r.price_numeric > filters.priceMax)) return false
    return true
  })

  switch (filters.sortKey) {
    case 'price-asc':
      arr = [...arr].sort(
        (a, b) => (a.price_numeric ?? Number.POSITIVE_INFINITY) - (b.price_numeric ?? Number.POSITIVE_INFINITY),
      )
      break
    case 'price-desc':
      arr = [...arr].sort(
        (a, b) => (b.price_numeric ?? Number.NEGATIVE_INFINITY) - (a.price_numeric ?? Number.NEGATIVE_INFINITY),
      )
      break
    case 'recent':
      arr = [...arr].sort((a, b) => {
        const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0
        const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0
        return tb - ta
      })
      break
    default:
      arr = [...arr].sort((a, b) => b.score - a.score)
  }
  return arr
}
