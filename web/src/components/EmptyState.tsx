import { motion } from 'framer-motion'

export function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="surface relative overflow-hidden"
    >
      <div className="crosshair-bg pointer-events-none absolute inset-0 opacity-40" />

      <div className="relative grid grid-cols-1 gap-10 p-10 lg:grid-cols-3 lg:gap-16 lg:p-16">
        <div className="lg:col-span-2">
          <div className="text-mono text-[0.7rem] uppercase tracking-[0.2em] text-[var(--color-text-dim)]">
            [00] Sin resultados todavia
          </div>
          <h2 className="mt-3 text-display text-4xl leading-[1.05] text-[var(--color-text)] sm:text-5xl">
            cargá una imagen <span className="italic text-[var(--color-text-muted)]">de referencia</span>
            <br />
            y disparalo desde el panel.
          </h2>
          <p className="mt-5 max-w-[58ch] text-[var(--color-text-muted)]">
            El sistema lanza un actor de Apify contra Marketplace, descarga las imagenes
            de los listings y las pasa por CLIP para rankearlas contra tu imagen.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <Tip num="01" text="Imagen nítida del producto sobre fondo simple" />
          <Tip num="02" text="Keyword del producto: 'taladro', 'heladera', 'membrana'…" />
          <Tip num="03" text="Score &gt; 70% = match visual fuerte" />
        </div>
      </div>
    </motion.div>
  )
}

function Tip({ num, text }: { num: string; text: string }) {
  return (
    <div className="border-l border-[var(--color-line)] pl-4">
      <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-accent)]">
        {num}
      </div>
      <div className="mt-1 text-sm text-[var(--color-text)]">{text}</div>
    </div>
  )
}
