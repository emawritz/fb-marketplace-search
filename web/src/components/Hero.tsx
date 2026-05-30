import { motion } from 'framer-motion'
import { formatNow } from '../lib/format'

export function Hero() {
  const date = formatNow()

  return (
    <header className="relative pt-6">
      {/* Top meta line */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-center justify-between text-mono text-[0.7rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]"
      >
        <span className="flex items-center gap-2">
          <span className="dot-live" />
          Index Visual / Marketplace AR
        </span>
        <span className="hidden md:inline">
          v0.1 — CLIP × Apify · BA + 100km · {date}
        </span>
        <span className="md:hidden">{date}</span>
      </motion.div>

      <div className="divider my-6" />

      {/* Title */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.05 }}
          className="text-display text-[clamp(2.8rem,1rem+6vw,6.4rem)] leading-[0.95] tracking-tight"
        >
          publicaciones
          <br />
          <span className="italic text-[var(--color-text-muted)]">similares</span>
          <br />
          <span className="underline-accent">encontradas</span>
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
          className="flex flex-col justify-end gap-5 text-sm leading-relaxed text-[var(--color-text-muted)]"
        >
          <p className="max-w-[42ch]">
            Subí una imagen de cualquier producto y este servicio scrapea Facebook
            Marketplace, compara visualmente con{' '}
            <span className="text-[var(--color-accent)]">CLIP</span> y rankea los listings
            más parecidos.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2 text-mono text-[0.7rem] uppercase tracking-[0.14em]">
            <Meta label="Modelo" value="ViT-B-32" />
            <Meta label="Scraper" value="Apify" />
            <Meta label="Zona" value="CABA +100km" />
          </div>
        </motion.div>
      </div>

      <div className="divider mt-10" />
    </header>
  )
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-l border-[var(--color-line-soft)] pl-3">
      <span className="text-[var(--color-text-dim)]">{label}</span>
      <span className="text-[var(--color-text)]">{value}</span>
    </div>
  )
}
