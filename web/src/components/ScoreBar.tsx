import { scoreTier, formatScore } from '../lib/format'

interface Props {
  score: number
  size?: 'sm' | 'md'
}

export function ScoreBar({ score, size = 'md' }: Props) {
  const tier = scoreTier(score)
  const pct = Math.max(0, Math.min(1, score)) * 100

  const tierLabel = tier === 'high' ? 'MATCH' : tier === 'mid' ? 'PARCIAL' : 'BAJO'
  const colorVar =
    tier === 'high'
      ? 'var(--color-accent)'
      : tier === 'mid'
        ? 'var(--color-warn)'
        : 'var(--color-text-dim)'

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span
          className={`text-mono uppercase tracking-[0.16em] ${size === 'sm' ? 'text-[0.6rem]' : 'text-[0.65rem]'}`}
          style={{ color: colorVar }}
        >
          {tierLabel}
        </span>
        <span
          className={`text-mono ${size === 'sm' ? 'text-sm' : 'text-base'}`}
          style={{ color: colorVar }}
        >
          {formatScore(score)}
        </span>
      </div>
      <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-[var(--color-line-soft)]">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%`, background: colorVar }}
        />
      </div>
    </div>
  )
}
