import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { HistoryEntry } from '../types'
import { formatScore } from '../lib/format'

interface Props {
  entries: HistoryEntry[]
  onClear?: () => void
}

export function HistoryPanel({ entries, onClear }: Props) {
  const [open, setOpen] = useState(false)
  if (entries.length === 0) return null

  return (
    <div className="fixed bottom-6 right-6 z-40">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="surface-elevated mb-3 flex w-[300px] flex-col gap-2 p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
                historial · {entries.length}
              </div>
              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="text-mono text-[0.6rem] uppercase tracking-[0.14em] text-[var(--color-text-muted)] underline underline-offset-4 hover:text-[var(--color-danger)]"
                >
                  limpiar
                </button>
              )}
            </div>
            <div className="flex max-h-[380px] flex-col gap-1.5 overflow-y-auto">
              {entries.map((e) => (
                <HistoryRow key={e.search_id} entry={e} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-[var(--color-bg)]/95 px-4 py-2.5 text-mono text-xs uppercase tracking-[0.14em] text-[var(--color-text-muted)] shadow-lg backdrop-blur transition-colors hover:border-[var(--color-accent-dim)] hover:text-[var(--color-accent)]"
      >
        <span className="dot-live" />
        historial · {entries.length}
      </button>
    </div>
  )
}

function HistoryRow({ entry }: { entry: HistoryEntry }) {
  return (
    <div className="flex items-center gap-3 rounded border border-[var(--color-line-soft)] bg-[var(--color-bg-deep)] p-2 transition-colors hover:border-[var(--color-accent-dim)]">
      <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-[var(--color-surface)]">
        {entry.thumbnail_data_url ? (
          <img src={entry.thumbnail_data_url} alt="" className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs text-[var(--color-text)]">{entry.query}</div>
        <div className="text-mono text-[0.6rem] uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
          {entry.total} · top {formatScore(entry.top_score)} · {timeAgo(entry.ts)}
        </div>
      </div>
    </div>
  )
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'recien'
  if (min < 60) return `${min}min`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h`
  const d = Math.floor(h / 24)
  return `${d}d`
}
