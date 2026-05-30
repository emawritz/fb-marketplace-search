import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { SearchResult } from '../types'
import { formatScore, scoreTier, tierColor, tierLabel, timeAgo, truncate } from '../lib/format'

interface Props {
  result: SearchResult | null
  referenceImage: string | null
  onClose: () => void
}

export function ListingModal({ result, referenceImage, onClose }: Props) {
  const [photoIndex, setPhotoIndex] = useState(0)

  useEffect(() => {
    setPhotoIndex(0)
  }, [result])

  useEffect(() => {
    if (!result) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setPhotoIndex((i) => Math.min(i + 1, (result.all_image_urls?.length ?? 1) - 1))
      if (e.key === 'ArrowLeft') setPhotoIndex((i) => Math.max(i - 1, 0))
    }
    document.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handler)
      document.body.style.overflow = ''
    }
  }, [result, onClose])

  return (
    <AnimatePresence>
      {result && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-bg-deep)]/85 p-4 backdrop-blur-md sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
        >
          <motion.div
            className="surface-elevated relative grid w-full max-w-[1200px] grid-cols-1 overflow-hidden lg:grid-cols-[1.4fr_1fr] lg:max-h-[88vh]"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              type="button"
              aria-label="Cerrar"
              onClick={onClose}
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-line)] bg-[var(--color-bg-deep)]/80 text-mono text-sm text-[var(--color-text-muted)] backdrop-blur transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
            >
              ✕
            </button>

            {/* Galería */}
            <GallerySection
              images={result.all_image_urls || []}
              index={photoIndex}
              onIndexChange={setPhotoIndex}
              fallbackThumb={result.thumbnail}
              referenceImage={referenceImage}
            />

            {/* Detalle */}
            <DetailSection result={result} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function GallerySection({
  images,
  index,
  onIndexChange,
  fallbackThumb,
  referenceImage,
}: {
  images: string[]
  index: number
  onIndexChange: (i: number) => void
  fallbackThumb: string | null
  referenceImage: string | null
}) {
  const safeImages = images.length > 0 ? images : fallbackThumb ? [`/thumbnails/${fallbackThumb}`] : []
  const current = safeImages[index] || null
  const total = safeImages.length

  return (
    <div className="relative flex flex-col bg-[var(--color-bg-deep)]">
      {/* Main image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden lg:aspect-auto lg:h-[78vh]">
        {current ? (
          <img
            key={current}
            src={current}
            alt={`Foto ${index + 1} de ${total}`}
            className="h-full w-full object-contain"
            onError={(e) => {
              ;(e.target as HTMLImageElement).style.opacity = '0.3'
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-mono text-xs text-[var(--color-text-dim)]">
            sin imagen
          </div>
        )}

        {total > 1 && (
          <>
            <button
              type="button"
              aria-label="Anterior"
              onClick={() => onIndexChange(Math.max(0, index - 1))}
              disabled={index === 0}
              className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--color-line)] bg-[var(--color-bg)]/80 text-mono text-base text-[var(--color-text)] backdrop-blur transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:opacity-30"
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Siguiente"
              onClick={() => onIndexChange(Math.min(total - 1, index + 1))}
              disabled={index === total - 1}
              className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--color-line)] bg-[var(--color-bg)]/80 text-mono text-base text-[var(--color-text)] backdrop-blur transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:opacity-30"
            >
              →
            </button>
          </>
        )}

        {/* Reference image overlay (comparison) */}
        {referenceImage && (
          <div className="absolute bottom-3 left-3 hidden flex-col gap-1 sm:flex">
            <div className="text-mono text-[0.6rem] uppercase tracking-[0.18em] text-[var(--color-accent)]">
              tu imagen
            </div>
            <div className="h-20 w-20 overflow-hidden rounded-md border border-[var(--color-accent)] bg-[var(--color-bg-deep)]">
              <img src={referenceImage} alt="referencia" className="h-full w-full object-cover" />
            </div>
          </div>
        )}

        {/* Counter */}
        {total > 1 && (
          <div className="absolute bottom-3 right-3 rounded-full bg-[var(--color-bg-deep)]/80 px-3 py-1 text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-muted)] backdrop-blur">
            {index + 1} / {total}
          </div>
        )}
      </div>

      {/* Thumbnail strip */}
      {total > 1 && (
        <div className="hidden gap-1.5 overflow-x-auto border-t border-[var(--color-line-soft)] p-3 lg:flex">
          {safeImages.map((src, i) => (
            <button
              type="button"
              key={`${src}-${i}`}
              onClick={() => onIndexChange(i)}
              className={`relative h-14 w-14 flex-shrink-0 overflow-hidden rounded border transition-all ${
                i === index
                  ? 'border-[var(--color-accent)] opacity-100'
                  : 'border-[var(--color-line-soft)] opacity-60 hover:opacity-100'
              }`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function DetailSection({ result }: { result: SearchResult }) {
  const tier = scoreTier(result.score)
  const tierC = tier === 'high' ? 'var(--color-accent)' : tier === 'mid' ? 'var(--color-warn)' : 'var(--color-text-dim)'

  return (
    <div className="flex flex-col overflow-y-auto p-6 lg:p-8">
      {/* Rank + Score */}
      <div className="flex items-center justify-between gap-3 text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
        <span>match #{String(result.rank).padStart(2, '0')}</span>
        <span style={{ color: tierC }}>
          {formatScore(result.score)} · {tierLabel(result.price_tier)}
        </span>
      </div>

      {/* Title */}
      <h2 className="mt-3 text-display text-3xl leading-tight text-[var(--color-text)] sm:text-4xl">
        {result.title || 'Sin titulo'}
      </h2>

      {/* Price line */}
      <div className="mt-4 flex flex-wrap items-baseline gap-3 border-b border-[var(--color-line-soft)] pb-4">
        {result.price && (
          <span className="text-mono text-2xl" style={{ color: tierColor(result.price_tier) }}>
            {result.price}
          </span>
        )}
        {result.location && (
          <span className="text-sm text-[var(--color-text-muted)]">· {result.location}</span>
        )}
        {result.timestamp && (
          <span className="text-mono text-xs text-[var(--color-text-dim)]">· {timeAgo(result.timestamp)}</span>
        )}
      </div>

      {/* Description */}
      {result.description && (
        <div className="mt-5">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            descripcion
          </div>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text)]">
            {truncate(result.description, 1200)}
          </p>
        </div>
      )}

      {/* Attributes */}
      <div className="mt-6 grid grid-cols-2 gap-3 text-mono text-[0.65rem] uppercase tracking-[0.14em]">
        <Attr label="Condicion" value={result.condition} />
        <Attr label="Entrega" value={result.delivery_types?.join(', ')} />
        <Attr label="Match via" value={result.matched_via_query} />
        <Attr label="ID" value={result.listing_id ? `…${result.listing_id.slice(-8)}` : null} />
      </div>

      {/* Per-image score breakdown */}
      {result.per_image_scores && result.per_image_scores.length > 1 && (
        <div className="mt-6">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            scores por foto
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {result.per_image_scores.map((s, i) => (
              <span
                key={i}
                className="rounded border border-[var(--color-line-soft)] px-2 py-0.5 text-mono text-xs"
                style={{ color: tierColor(s >= 0.7 ? 'deal' : s >= 0.5 ? 'normal' : 'normal') }}
              >
                #{i + 1}: {formatScore(s)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* CTAs */}
      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        {result.url && (
          <a
            href={result.url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex flex-1 items-center justify-between gap-3 rounded-lg bg-[var(--color-accent)] px-5 py-3 text-mono text-sm uppercase tracking-[0.14em] text-[var(--color-bg-deep)] transition-opacity hover:opacity-90"
          >
            <span>abrir en marketplace</span>
            <span aria-hidden>↗</span>
          </a>
        )}
        {result.matched_image_url && (
          <a
            href={result.matched_image_url}
            target="_blank"
            rel="noreferrer noopener"
            className="rounded-lg border border-[var(--color-line)] px-4 py-3 text-mono text-xs uppercase tracking-[0.14em] text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-accent-dim)] hover:text-[var(--color-accent)]"
            title="Imagen original del match"
          >
            img match
          </a>
        )}
      </div>
    </div>
  )
}

function Attr({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="border-l border-[var(--color-line-soft)] pl-3">
      <div className="text-[var(--color-text-dim)]">{label}</div>
      <div className="mt-0.5 text-[var(--color-text)] normal-case">{value}</div>
    </div>
  )
}
