interface City {
  slug: string
  label: string
}

const DEFAULT_CITIES: City[] = [
  { slug: 'buenosaires', label: 'CABA + GBA' },
  { slug: 'laplata', label: 'La Plata' },
  { slug: 'rosario', label: 'Rosario' },
  { slug: 'cordoba', label: 'Córdoba' },
  { slug: 'mendoza', label: 'Mendoza' },
  { slug: 'mardelplata', label: 'Mar del Plata' },
  { slug: 'bahiablanca', label: 'Bahía Blanca' },
  { slug: 'tucuman', label: 'Tucumán' },
]

interface Props {
  selected: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
}

export function CitiesPicker({ selected, onChange, disabled }: Props) {
  const toggle = (slug: string) => {
    if (selected.includes(slug)) {
      const next = selected.filter((s) => s !== slug)
      // Asegurar al menos una ciudad
      onChange(next.length > 0 ? next : [slug])
    } else {
      onChange([...selected, slug])
    }
  }

  return (
    <div className="surface flex flex-col gap-3 px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
          Ciudades
        </span>
        <span className="text-mono text-[0.6rem] uppercase tracking-[0.14em] text-[var(--color-text-muted)]">
          {selected.length} seleccionada{selected.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {DEFAULT_CITIES.map((city) => {
          const active = selected.includes(city.slug)
          return (
            <button
              key={city.slug}
              type="button"
              onClick={() => toggle(city.slug)}
              disabled={disabled}
              className="rounded-full border px-3 py-1.5 text-mono text-[0.65rem] uppercase tracking-[0.14em] transition-all disabled:opacity-50"
              style={{
                borderColor: active ? 'var(--color-accent)' : 'var(--color-line)',
                background: active ? 'var(--color-accent-glow)' : 'transparent',
                color: active ? 'var(--color-accent)' : 'var(--color-text-muted)',
              }}
            >
              {city.label}
            </button>
          )
        })}
      </div>

      {selected.length > 1 && (
        <p className="text-mono text-[0.6rem] uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
          ⚠ Más ciudades = más créditos Apify
        </p>
      )}
    </div>
  )
}

export { DEFAULT_CITIES }
