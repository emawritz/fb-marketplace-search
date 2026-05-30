import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Hero } from './components/Hero'
import { SearchForm } from './components/SearchForm'
import { ResultsGrid } from './components/ResultsGrid'
import { LoadingState } from './components/LoadingState'
import { EmptyState } from './components/EmptyState'
import { ErrorState } from './components/ErrorState'
import { Footer } from './components/Footer'
import { HistoryPanel } from './components/HistoryPanel'
import { ProtectForm } from './components/ProtectForm'
import { PlagiarismResults } from './components/PlagiarismResults'
import { useSearch } from './hooks/useSearch'
import { useHistory } from './hooks/useHistory'
import { usePlagiarism } from './hooks/usePlagiarism'
import type { AppMode } from './types'

export default function App() {
  const [mode, setMode] = useState<AppMode>('search')

  const search = useSearch()
  const plagiarism = usePlagiarism()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null)
  const [activeQuery, setActiveQuery] = useState<string>('')
  const history = useHistory()

  useEffect(() => {
    if (search.status === 'success' && search.data) {
      const topScore = search.data.results[0]?.score ?? 0
      history.add({
        search_id: search.data.search_id,
        query: search.data.query,
        thumbnail_data_url: previewDataUrl,
        total: search.data.total_listings,
        top_score: topScore,
        ts: Date.now(),
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.status, search.data])

  const busy = search.status === 'loading' || plagiarism.status === 'loading'

  return (
    <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[1400px] flex-col px-6 py-10 lg:px-10">
      <Hero />

      <ModeToggle mode={mode} onChange={setMode} disabled={busy} />

      {mode === 'search' ? (
        <>
          <SearchForm
            onSubmit={(params, preview) => {
              setPreviewUrl(preview)
              setActiveQuery(params.query)
              fileToDataUrl(params.image).then(setPreviewDataUrl)
              search.run(params)
            }}
            disabled={search.status === 'loading'}
            onReset={() => {
              search.reset()
              setPreviewUrl(null)
              setPreviewDataUrl(null)
            }}
            hasResults={search.status === 'success'}
          />

          <section className="mt-14">
            <AnimatePresence mode="wait">
              {search.status === 'idle' && <EmptyState key="empty" />}
              {search.status === 'loading' && (
                <LoadingState key="loading" query={activeQuery} previewUrl={previewUrl} />
              )}
              {search.status === 'error' && (
                <ErrorState key="error" message={search.error ?? 'Error desconocido'} />
              )}
              {search.status === 'success' && search.data && (
                <ResultsGrid key="results" data={search.data} previewUrl={previewUrl} />
              )}
            </AnimatePresence>
          </section>
        </>
      ) : (
        <>
          <ProtectForm
            onSubmit={(params) => {
              setActiveQuery(params.query)
              plagiarism.run(params)
            }}
            disabled={plagiarism.status === 'loading'}
          />

          <section className="mt-14">
            <AnimatePresence mode="wait">
              {plagiarism.status === 'idle' && <ProtectEmpty key="pempty" />}
              {plagiarism.status === 'loading' && (
                <LoadingState key="ploading" query={activeQuery} previewUrl={null} />
              )}
              {plagiarism.status === 'error' && (
                <ErrorState key="perror" message={plagiarism.error ?? 'Error desconocido'} />
              )}
              {plagiarism.status === 'success' && plagiarism.data && (
                <PlagiarismResults key="presults" data={plagiarism.data} />
              )}
            </AnimatePresence>
          </section>
        </>
      )}

      <Footer />
      <HistoryPanel entries={history.entries} onClear={history.clear} />
    </div>
  )
}

function ModeToggle({
  mode,
  onChange,
  disabled,
}: {
  mode: AppMode
  onChange: (m: AppMode) => void
  disabled?: boolean
}) {
  const options: { key: AppMode; label: string; desc: string }[] = [
    { key: 'search', label: 'Búsqueda visual', desc: 'Buscar productos parecidos' },
    { key: 'protect', label: 'Protección de fotos', desc: 'Detectar quién te copia' },
  ]
  return (
    <div className="mt-10 flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.key === mode
        return (
          <button
            key={o.key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(o.key)}
            className="group relative flex flex-col gap-0.5 rounded-lg border px-5 py-3 text-left transition-all disabled:opacity-50"
            style={{
              borderColor: active ? 'var(--color-accent)' : 'var(--color-line)',
              background: active ? 'var(--color-accent-glow)' : 'transparent',
            }}
          >
            <span
              className="text-mono text-sm uppercase tracking-[0.14em]"
              style={{ color: active ? 'var(--color-accent)' : 'var(--color-text)' }}
            >
              {o.label}
            </span>
            <span className="text-xs text-[var(--color-text-muted)]">{o.desc}</span>
            {active && (
              <motion.div
                layoutId="mode-underline"
                className="absolute -bottom-px left-4 right-4 h-px bg-[var(--color-accent)]"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

function ProtectEmpty() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      className="surface relative overflow-hidden"
    >
      <div className="crosshair-bg pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative grid grid-cols-1 gap-10 p-10 lg:grid-cols-3 lg:gap-16 lg:p-16">
        <div className="lg:col-span-2">
          <div className="text-mono text-[0.7rem] uppercase tracking-[0.2em] text-[var(--color-text-dim)]">
            [00] Protección de contenido
          </div>
          <h2 className="mt-3 text-display text-4xl leading-[1.05] text-[var(--color-text)] sm:text-5xl">
            ¿alguien está usando <span className="italic text-[var(--color-text-muted)]">tus fotos</span> para vender?
          </h2>
          <p className="mt-5 max-w-[58ch] text-[var(--color-text-muted)]">
            Dale la URL de tu perfil de Marketplace o subí tus fotos originales. El
            sistema escanea las publicaciones del producto que indiques y detecta
            quién copió tus imágenes — aunque las hayan recortado, recomprimido o espejado.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <Tip num="01" text="Detecta foto idéntica, recomprimida o redimensionada" />
          <Tip num="02" text="Detecta foto espejada (el truco más común)" />
          <Tip num="03" text="Evidencia lado a lado: tu foto vs la copia" />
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

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
