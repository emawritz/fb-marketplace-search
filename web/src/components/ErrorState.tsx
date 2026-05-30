import { motion } from 'framer-motion'

interface Props {
  message: string
}

export function ErrorState({ message }: Props) {
  const isTokenError = message.toLowerCase().includes('apify_token')

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="surface-elevated relative overflow-hidden"
      style={{ borderColor: 'oklch(35% 0.15 25)' }}
    >
      <div className="p-10 lg:p-14">
        <div className="text-mono text-[0.7rem] uppercase tracking-[0.2em] text-[var(--color-danger)]">
          [ERR] Falla en la pipeline
        </div>
        <h2 className="mt-3 text-display text-4xl leading-tight text-[var(--color-text)] sm:text-5xl">
          algo se rompió
        </h2>
        <p className="mt-5 max-w-[60ch] font-mono text-sm leading-relaxed text-[var(--color-text-muted)]">
          {message}
        </p>

        {isTokenError && (
          <div className="surface mt-6 max-w-[60ch] p-4 text-sm">
            <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-accent)]">
              cómo arreglarlo
            </div>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[var(--color-text-muted)]">
              <li>Obtener token en <span className="text-mono">console.apify.com/account/integrations</span></li>
              <li>Editar <span className="text-mono text-[var(--color-accent)]">.env</span> y poner <span className="text-mono">APIFY_TOKEN=apify_api_…</span></li>
              <li>Reiniciar <span className="text-mono">uvicorn api.server:app</span></li>
            </ol>
          </div>
        )}
      </div>
    </motion.div>
  )
}
