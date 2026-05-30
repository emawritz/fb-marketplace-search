import { useState } from 'react'
import { motion } from 'framer-motion'
import { Dropzone } from './Dropzone'
import { CitiesPicker } from './CitiesPicker'
import type { SearchParams } from '../types'

interface Props {
  onSubmit: (params: SearchParams, previewUrl: string | null) => void
  onReset?: () => void
  disabled?: boolean
  hasResults?: boolean
}

export function SearchForm({ onSubmit, onReset, disabled, hasResults }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [query, setQuery] = useState('')
  const [extraQueriesText, setExtraQueriesText] = useState('')
  const [maxItems, setMaxItems] = useState(60)
  const [top, setTop] = useState(12)
  const [cities, setCities] = useState<string[]>(['buenosaires'])

  const canSubmit = !!file && query.trim().length > 0 && cities.length > 0 && !disabled

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || !file) return
    const previewUrl = URL.createObjectURL(file)
    const extraQueries = extraQueriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    onSubmit({ image: file, query: query.trim(), extraQueries, maxItems, top, cities }, previewUrl)
  }

  return (
    <motion.form
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
      onSubmit={handleSubmit}
      className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-10"
    >
      <Dropzone file={file} onFile={setFile} disabled={disabled} />

      <div className="flex flex-col gap-5">
        {/* Query */}
        <Field
          label="[02] ¿Qué buscás?"
          hint="Cualquier producto — texto literal de Marketplace"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={disabled}
            placeholder="ej: taladro, heladera, membrana, bicicleta…"
            className="w-full bg-transparent text-display text-2xl text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-dim)] disabled:opacity-50"
          />
        </Field>

        {/* Sliders */}
        <div className="grid grid-cols-2 gap-3">
          <Slider
            label="Max listings"
            value={maxItems}
            min={20}
            max={150}
            step={10}
            onChange={setMaxItems}
            disabled={disabled}
          />
          <Slider
            label="Top resultados"
            value={top}
            min={4}
            max={30}
            step={1}
            onChange={setTop}
            disabled={disabled}
          />
        </div>

        {/* Ciudades */}
        <CitiesPicker selected={cities} onChange={setCities} disabled={disabled} />

        {/* Términos adicionales (multi-producto) */}
        <Field
          label="[03] Términos adicionales (opcional)"
          hint="Separados por coma — se buscan en paralelo"
        >
          <input
            type="text"
            value={extraQueriesText}
            onChange={(e) => setExtraQueriesText(e.target.value)}
            disabled={disabled}
            placeholder="ej: taladro percutor, taladro inalámbrico"
            className="w-full bg-transparent text-mono text-base text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-dim)] disabled:opacity-50"
          />
        </Field>

        {/* Actions */}
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={!canSubmit}
            className="group relative inline-flex flex-1 items-center justify-between gap-3 overflow-hidden rounded-lg bg-[var(--color-accent)] px-5 py-3.5 text-mono text-sm uppercase tracking-[0.14em] text-[var(--color-bg-deep)] transition-all hover:bg-[var(--color-accent-dim)] disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial sm:px-7"
          >
            <span>{disabled ? 'buscando…' : 'lanzar busqueda'}</span>
            <span
              aria-hidden
              className="transition-transform group-hover:translate-x-1"
            >
              →
            </span>
          </button>

          {hasResults && (
            <button
              type="button"
              onClick={() => {
                setFile(null)
                onReset?.()
              }}
              className="rounded-lg border border-[var(--color-line)] px-4 py-3 text-mono text-xs uppercase tracking-[0.14em] text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-accent-dim)] hover:text-[var(--color-accent)]"
            >
              nueva busqueda
            </button>
          )}
        </div>

        <p className="text-mono text-[0.65rem] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
          ~30-60 segundos por corrida · Apify scrape + CLIP encode
        </p>
      </div>
    </motion.form>
  )
}

function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint: string
  children: React.ReactNode
}) {
  return (
    <label className="surface block px-5 py-4 transition-colors hover:border-[var(--color-accent-dim)] focus-within:border-[var(--color-accent)]">
      <div className="flex items-center justify-between text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
        <span>{label}</span>
        <span className="hidden text-[var(--color-text-muted)] sm:inline">{hint}</span>
      </div>
      <div className="mt-2">{children}</div>
    </label>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  disabled,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  disabled?: boolean
}) {
  return (
    <div className="surface px-4 py-3">
      <div className="flex items-baseline justify-between">
        <span className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
          {label}
        </span>
        <span className="text-mono text-lg text-[var(--color-accent)]">{value}</span>
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[var(--color-accent)] disabled:opacity-40"
      />
    </div>
  )
}
