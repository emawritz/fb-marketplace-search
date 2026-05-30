import { motion } from 'framer-motion'
import type { PlagiarismResponse, PlagiarismMatch } from '../types'

interface Props {
  data: PlagiarismResponse
}

export function PlagiarismResults({ data }: Props) {
  const count = data.matches.length

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            [03] Reporte de plagio
          </div>
          <div className="mt-1 text-display text-3xl text-[var(--color-text)] sm:text-4xl">
            {count === 0 ? (
              <span className="text-[var(--color-accent)]">Sin plagios detectados</span>
            ) : (
              <>
                <span className="text-[var(--color-danger)]">{count}</span>{' '}
                <span className="italic text-[var(--color-text-muted)]">
                  {count === 1 ? 'publicación usa tus fotos' : 'publicaciones usan tus fotos'}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
          {data.originals_count} fotos tuyas · {data.listings_scanned} publicaciones escaneadas
        </div>
      </div>

      <div className="divider mt-6" />

      {count === 0 ? (
        <div className="surface mt-8 flex flex-col items-center gap-3 px-6 py-16 text-center">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-accent)]">
            ✓ limpio
          </div>
          <p className="max-w-[44ch] text-sm text-[var(--color-text-muted)]">
            Ninguna de las {data.listings_scanned} publicaciones escaneadas usa tus
            fotos. Volvé a correr el escaneo periódicamente para vigilar.
          </p>
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-4">
          {data.matches.map((m) => (
            <MatchRow key={m.listing_id || m.rank} match={m} />
          ))}
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
        <span>scan_id · {data.search_id.slice(0, 8)}</span>
        <span>query · "{data.query}"</span>
      </div>
    </motion.div>
  )
}

function MatchRow({ match }: { match: PlagiarismMatch }) {
  const pct = Math.round(match.confidence * 100)
  const sevColor =
    match.confidence >= 0.9
      ? 'var(--color-danger)'
      : match.confidence >= 0.75
        ? 'var(--color-warn)'
        : 'var(--color-text-muted)'

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="surface-elevated overflow-hidden"
    >
      <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-[auto_1fr] lg:gap-6">
        {/* Evidencia lado a lado */}
        <div className="flex gap-2">
          <figure className="flex flex-col gap-1">
            <div className="h-32 w-32 overflow-hidden rounded border border-[var(--color-accent-dim)] bg-[var(--color-bg-deep)]">
              {match.original_image ? (
                <img
                  src={match.original_image}
                  alt="tu original"
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>
            <figcaption className="text-center text-mono text-[0.6rem] uppercase tracking-[0.16em] text-[var(--color-accent)]">
              tu foto
            </figcaption>
          </figure>

          <div className="flex items-center text-mono text-xs text-[var(--color-text-dim)]">
            vs
          </div>

          <figure className="flex flex-col gap-1">
            <div
              className="h-32 w-32 overflow-hidden rounded border bg-[var(--color-bg-deep)]"
              style={{ borderColor: sevColor }}
            >
              {match.suspect_thumbnail || match.suspect_image_url ? (
                <img
                  src={match.suspect_thumbnail || match.suspect_image_url || ''}
                  alt="copia detectada"
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>
            <figcaption
              className="text-center text-mono text-[0.6rem] uppercase tracking-[0.16em]"
              style={{ color: sevColor }}
            >
              la copia
            </figcaption>
          </figure>
        </div>

        {/* Detalle */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span
              className="text-mono text-2xl"
              style={{ color: sevColor }}
            >
              {pct}% coincidencia
            </span>
            {match.mirrored && (
              <span className="tag tag-accent">⇄ espejada</span>
            )}
          </div>

          <div className="text-sm text-[var(--color-text)]">{match.reason}</div>

          <h3 className="text-display text-xl leading-tight text-[var(--color-text)]">
            {match.title || 'Sin título'}
          </h3>

          <div className="flex flex-wrap items-baseline gap-3 text-sm text-[var(--color-text-muted)]">
            {match.price && <span className="text-mono">{match.price}</span>}
            {match.location && <span>· {match.location}</span>}
          </div>

          <div className="mt-1 flex flex-wrap gap-3 text-mono text-[0.6rem] uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
            <span>pHash dist: {match.phash_distance}</span>
            <span>CLIP: {Math.round(match.clip_similarity * 100)}%</span>
          </div>

          {match.url && (
            <a
              href={match.url}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-2 inline-flex w-fit items-center gap-2 rounded-lg border px-4 py-2 text-mono text-[0.7rem] uppercase tracking-[0.14em] transition-colors"
              style={{ borderColor: sevColor, color: sevColor }}
            >
              ver la publicación que te copió ↗
            </a>
          )}
        </div>
      </div>
    </motion.article>
  )
}
