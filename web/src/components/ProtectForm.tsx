import { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion } from 'framer-motion'
import { CitiesPicker } from './CitiesPicker'
import type { PlagiarismParams } from '../types'

interface Props {
  onSubmit: (params: PlagiarismParams) => void
  disabled?: boolean
}

export function ProtectForm({ onSubmit, disabled }: Props) {
  const [profileUrl, setProfileUrl] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [extraQueriesText, setExtraQueriesText] = useState('')
  const [maxItems, setMaxItems] = useState(60)
  const [cities, setCities] = useState<string[]>(['buenosaires'])

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setPreviews(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [files])

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => [...prev, ...accepted].slice(0, 12))
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    multiple: true,
    disabled,
  })

  const hasSource = profileUrl.trim().length > 0 || files.length > 0
  const canSubmit = hasSource && query.trim().length > 0 && cities.length > 0 && !disabled

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    const extraQueries = extraQueriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    onSubmit({
      profileUrl: profileUrl.trim(),
      images: files,
      query: query.trim(),
      extraQueries,
      maxItems,
      cities,
    })
  }

  return (
    <motion.form
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      onSubmit={handleSubmit}
      className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-10"
    >
      {/* Fuente de fotos originales */}
      <div className="flex flex-col gap-4">
        {/* URL perfil */}
        <label className="surface block px-5 py-4 transition-colors focus-within:border-[var(--color-accent)]">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            [01a] URL de tu perfil Marketplace (opcional)
          </div>
          <input
            type="url"
            value={profileUrl}
            onChange={(e) => setProfileUrl(e.target.value)}
            disabled={disabled}
            placeholder="https://www.facebook.com/marketplace/profile/100..."
            className="mt-2 w-full bg-transparent text-mono text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-dim)]"
          />
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            El sistema scrapea tus listings y extrae tus fotos automáticamente.
          </p>
        </label>

        <div className="flex items-center gap-3 text-mono text-[0.6rem] uppercase tracking-[0.2em] text-[var(--color-text-dim)]">
          <div className="h-px flex-1 bg-[var(--color-line-soft)]" />
          o subí tus fotos
          <div className="h-px flex-1 bg-[var(--color-line-soft)]" />
        </div>

        {/* Upload fotos */}
        <div
          {...getRootProps()}
          className={`relative overflow-hidden rounded-xl border border-dashed p-5 transition-colors ${
            isDragActive
              ? 'border-[var(--color-accent)] bg-[var(--color-accent-glow)]'
              : 'border-[var(--color-line)] bg-[var(--color-surface)] hover:border-[var(--color-accent-dim)]'
          } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
        >
          <input {...getInputProps()} />
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            [01b] Tus fotos originales (las que publicás)
          </div>
          {previews.length === 0 ? (
            <div className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 text-center">
              <div className="text-display text-2xl text-[var(--color-text)]">
                arrastrá <span className="italic text-[var(--color-text-muted)]">tus fotos</span>
              </div>
              <p className="text-xs text-[var(--color-text-muted)]">
                Las que usás en tus publicaciones. Hasta 12.
              </p>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {previews.map((src, i) => (
                <div
                  key={i}
                  className="relative h-16 w-16 overflow-hidden rounded border border-[var(--color-line)]"
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setFiles((prev) => prev.filter((_, idx) => idx !== i))
                    }}
                    className="absolute right-0 top-0 flex h-4 w-4 items-center justify-center bg-[var(--color-bg-deep)]/80 text-[0.6rem] text-[var(--color-danger)]"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <div className="flex h-16 w-16 cursor-pointer items-center justify-center rounded border border-dashed border-[var(--color-line)] text-lg text-[var(--color-text-dim)]">
                +
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Config */}
      <div className="flex flex-col gap-4">
        <label className="surface block px-5 py-4">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            [02] Qué producto buscar (dónde puede estar el plagio)
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={disabled}
            placeholder="ej: taladro, heladera, membrana…"
            className="mt-2 w-full bg-transparent text-display text-2xl text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-dim)]"
          />
        </label>

        <label className="surface block px-5 py-4">
          <div className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
            [02b] Términos adicionales (opcional, coma)
          </div>
          <input
            type="text"
            value={extraQueriesText}
            onChange={(e) => setExtraQueriesText(e.target.value)}
            disabled={disabled}
            placeholder="ej: taladro percutor, taladro bosch"
            className="mt-2 w-full bg-transparent text-mono text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-dim)]"
          />
        </label>

        <div className="surface px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
              Publicaciones a escanear
            </span>
            <span className="text-mono text-lg text-[var(--color-accent)]">{maxItems}</span>
          </div>
          <input
            type="range"
            min={20}
            max={150}
            step={10}
            value={maxItems}
            disabled={disabled}
            onChange={(e) => setMaxItems(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--color-accent)]"
          />
        </div>

        <CitiesPicker selected={cities} onChange={setCities} disabled={disabled} />

        <button
          type="submit"
          disabled={!canSubmit}
          className="mt-auto inline-flex items-center justify-between gap-3 rounded-lg bg-[var(--color-accent)] px-6 py-3.5 text-mono text-sm uppercase tracking-[0.14em] text-[var(--color-bg-deep)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>{disabled ? 'escaneando…' : 'detectar plagios'}</span>
          <span aria-hidden>→</span>
        </button>
        <p className="text-mono text-[0.6rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
          Compara tus fotos contra cada publicación usando perceptual hash + IA
        </p>
      </div>
    </motion.form>
  )
}
