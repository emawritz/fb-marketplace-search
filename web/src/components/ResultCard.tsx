import { motion } from 'framer-motion'
import type { SearchResult } from '../types'
import { ScoreBar } from './ScoreBar'
import { thumbnailUrl } from '../lib/api'
import { tierColor, tierLabel, truncate } from '../lib/format'

interface Props {
  result: SearchResult
  index: number
  onSelect?: (r: SearchResult) => void
}

export function ResultCard({ result, index, onSelect }: Props) {
  const thumb = thumbnailUrl(result.thumbnail)
  const tier = result.price_tier
  const showTierBadge = tier !== 'normal'

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: Math.min(index * 0.035, 0.4), ease: [0.16, 1, 0.3, 1] }}
      className="card-glow surface-elevated group flex cursor-pointer flex-col overflow-hidden"
      onClick={() => onSelect?.(result)}
    >
      {/* Image */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--color-bg-deep)]">
        {thumb ? (
          <img
            src={thumb}
            alt={result.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-mono text-xs uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            sin imagen
          </div>
        )}

        {/* Rank */}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[var(--color-bg-deep)]/85 px-2.5 py-1 text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-accent)] backdrop-blur">
          #{String(result.rank).padStart(2, '0')}
        </span>

        {/* Tier badge */}
        {showTierBadge && (
          <span
            className="absolute right-3 top-3 inline-flex items-center rounded-full px-2.5 py-1 text-mono text-[0.6rem] uppercase tracking-[0.16em] backdrop-blur"
            style={{
              background: `${tierColor(tier)}26`,
              color: tierColor(tier),
              border: `1px solid ${tierColor(tier)}`,
            }}
          >
            {tierLabel(tier)}
          </span>
        )}

        {/* Hover overlay */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[var(--color-bg-deep)] via-[var(--color-bg-deep)]/40 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <span className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-accent)]">
            ver detalle →
          </span>
          {result.all_image_urls?.length > 1 && (
            <span className="text-mono text-[0.6rem] uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
              {result.all_image_urls.length} fotos
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <ScoreBar score={result.score} />

        <h3 className="text-display text-xl leading-tight text-[var(--color-text)]">
          {truncate(result.title || 'Sin titulo', 78)}
        </h3>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          {result.price && (
            <span
              className="text-mono text-base"
              style={{ color: tier === 'deal' ? 'var(--color-accent)' : 'var(--color-text)' }}
            >
              {result.price}
            </span>
          )}
          {result.location && (
            <span className="text-[var(--color-text-muted)]">· {truncate(result.location, 32)}</span>
          )}
        </div>

        {result.description && (
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
            {truncate(result.description, 140)}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--color-line-soft)] pt-3 text-mono text-[0.65rem] uppercase tracking-[0.14em]">
          <span className="text-[var(--color-text-dim)]">
            {result.matched_via_query ? `via ${truncate(result.matched_via_query, 18)}` : ''}
          </span>
          {result.url && (
            <a
              href={result.url}
              target="_blank"
              rel="noreferrer noopener"
              onClick={(e) => e.stopPropagation()}
              className="text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-accent)]"
            >
              FB ↗
            </a>
          )}
        </div>
      </div>
    </motion.article>
  )
}
