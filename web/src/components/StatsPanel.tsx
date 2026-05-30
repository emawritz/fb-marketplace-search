import type { SearchStats } from '../types'
import { formatMoney } from '../lib/format'

interface Props {
  stats: SearchStats
  queriesUsed: string[]
}

export function StatsPanel({ stats, queriesUsed }: Props) {
  if (stats.total === 0) return null
  const price = stats.price

  return (
    <div className="surface flex flex-col gap-5 p-5">
      <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
        [05] Stats del mercado
      </div>

      {price && (
        <div className="grid grid-cols-2 gap-3">
          <PriceTile label="Mediano" value={formatMoney(price.median)} accent />
          <PriceTile label="Promedio" value={formatMoney(price.mean)} />
          <PriceTile label="Min" value={formatMoney(price.min)} />
          <PriceTile label="Max" value={formatMoney(price.max)} />
        </div>
      )}

      {/* Locations */}
      {stats.top_locations.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
            top ubicaciones
          </div>
          <div className="flex flex-col gap-1.5">
            {stats.top_locations.slice(0, 6).map((loc) => {
              const max = stats.top_locations[0].count
              const pct = (loc.count / max) * 100
              return (
                <div key={loc.name} className="flex items-center gap-3 text-xs">
                  <span className="flex-1 truncate text-[var(--color-text)]">{loc.name}</span>
                  <div className="relative h-[3px] w-20 overflow-hidden rounded-full bg-[var(--color-line-soft)]">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-[var(--color-accent)] transition-[width] duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-mono text-[var(--color-text-muted)]">{loc.count}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Queries usadas */}
      {queriesUsed.length > 1 && (
        <div className="flex flex-col gap-2">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
            queries paralelas
          </div>
          <div className="flex flex-wrap gap-1.5">
            {queriesUsed.map((q) => (
              <span
                key={q}
                className="rounded-full border border-[var(--color-line)] bg-[var(--color-bg-deep)] px-2 py-0.5 text-mono text-[0.6rem] uppercase tracking-[0.14em] text-[var(--color-text-muted)]"
              >
                {q}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-[var(--color-line-soft)] pt-3 text-mono text-[0.6rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
        {stats.total} listings analizados · {stats.with_price} con precio
      </div>
    </div>
  )
}

function PriceTile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div
      className="flex flex-col gap-1 rounded border px-3 py-2.5"
      style={{
        borderColor: accent ? 'var(--color-accent-dim)' : 'var(--color-line)',
        background: accent ? 'var(--color-accent-glow)' : 'var(--color-bg-deep)',
      }}
    >
      <span className="text-mono text-[0.6rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
        {label}
      </span>
      <span
        className="text-mono text-base"
        style={{ color: accent ? 'var(--color-accent)' : 'var(--color-text)' }}
      >
        {value}
      </span>
    </div>
  )
}
