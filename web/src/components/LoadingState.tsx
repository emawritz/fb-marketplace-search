import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const STAGES = [
  'Conectando con Apify',
  'Scrapeando Marketplace en Buenos Aires',
  'Descargando imagenes de listings',
  'Cargando modelo CLIP (ViT-B-32)',
  'Calculando embeddings visuales',
  'Comparando similitud coseno',
  'Ranqueando matches',
]

interface Props {
  query: string
  previewUrl?: string | null
}

export function LoadingState({ query, previewUrl }: Props) {
  const [stage, setStage] = useState(0)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const stageTimer = setInterval(() => {
      setStage((s) => (s + 1) % STAGES.length)
    }, 4500)
    const elapsedTimer = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => {
      clearInterval(stageTimer)
      clearInterval(elapsedTimer)
    }
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="surface-elevated relative overflow-hidden"
    >
      <div className="crosshair-bg pointer-events-none absolute inset-0 opacity-30" />

      <div className="relative grid grid-cols-1 gap-8 p-8 lg:grid-cols-[200px_1fr] lg:gap-12 lg:p-12">
        {previewUrl && (
          <div className="relative aspect-square w-48 overflow-hidden rounded-lg border border-[var(--color-line)]">
            <img src={previewUrl} alt="ref" className="h-full w-full object-cover" />
            <div className="absolute inset-0 animate-pulse bg-[var(--color-accent)] mix-blend-overlay opacity-20" />
            <span className="absolute left-2 top-2 text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-accent)]">
              ANALIZANDO
            </span>
          </div>
        )}

        <div className="flex flex-col justify-center gap-4">
          <div className="flex items-center gap-3 text-mono text-[0.7rem] uppercase tracking-[0.2em] text-[var(--color-text-dim)]">
            <span className="dot-live" />
            EN PROCESO · query "{query}"
          </div>

          <motion.div
            key={stage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="text-display text-3xl text-[var(--color-text)] sm:text-4xl"
          >
            {STAGES[stage]}
            <span className="text-[var(--color-accent)]">…</span>
          </motion.div>

          <div className="mt-2 grid grid-cols-3 gap-3 text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
            <Stat label="Elapsed" value={`${elapsed}s`} />
            <Stat label="Stage" value={`${stage + 1}/${STAGES.length}`} />
            <Stat label="Engine" value="CLIP" />
          </div>

          {/* Indeterminate progress bar */}
          <div className="relative mt-4 h-[2px] w-full overflow-hidden rounded-full bg-[var(--color-line-soft)]">
            <motion.div
              className="absolute inset-y-0 w-1/3 bg-[var(--color-accent)]"
              animate={{ x: ['-100%', '400%'] }}
              transition={{ duration: 2.4, ease: 'easeInOut', repeat: Infinity }}
            />
          </div>
        </div>
      </div>

      {/* Skeleton grid */}
      <div className="grid-fluid border-t border-[var(--color-line-soft)] p-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} delay={i * 0.1} />
        ))}
      </div>
    </motion.div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-l border-[var(--color-line-soft)] pl-2">
      <span>{label}</span>
      <span className="text-[var(--color-text)]">{value}</span>
    </div>
  )
}

function SkeletonCard({ delay = 0 }: { delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay, duration: 0.4 }}
      className="overflow-hidden rounded-lg border border-[var(--color-line-soft)] bg-[var(--color-surface)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--color-bg-deep)]">
        <motion.div
          animate={{ x: ['-100%', '200%'] }}
          transition={{ duration: 1.8, ease: 'easeInOut', repeat: Infinity, delay }}
          className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-[var(--color-line)] to-transparent"
        />
      </div>
      <div className="space-y-2 p-4">
        <div className="h-3 w-2/3 rounded bg-[var(--color-line-soft)]" />
        <div className="h-2 w-1/2 rounded bg-[var(--color-line-soft)]" />
        <div className="h-2 w-3/4 rounded bg-[var(--color-line-soft)]" />
      </div>
    </motion.div>
  )
}
