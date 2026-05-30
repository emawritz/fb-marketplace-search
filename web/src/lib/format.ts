import type { PriceTier } from '../types'

export function formatScore(score: number): string {
  if (score < 0) return '-'
  const pct = Math.round(score * 100)
  return `${pct}%`
}

export function scoreTier(score: number): 'high' | 'mid' | 'low' {
  if (score >= 0.7) return 'high'
  if (score >= 0.5) return 'mid'
  return 'low'
}

export function formatNow(): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export function truncate(text: string | null, max: number): string {
  if (!text) return ''
  if (text.length <= max) return text
  return text.slice(0, max).trimEnd() + '…'
}

export function formatMoney(n: number, currency = 'ARS'): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(n)
}

export function tierLabel(tier: PriceTier): string {
  switch (tier) {
    case 'deal':
      return 'BARATO'
    case 'premium':
      return 'PREMIUM'
    case 'outlier':
      return 'OUTLIER'
    default:
      return 'NORMAL'
  }
}

export function tierColor(tier: PriceTier): string {
  switch (tier) {
    case 'deal':
      return 'var(--color-accent)'
    case 'premium':
      return 'var(--color-warn)'
    case 'outlier':
      return 'var(--color-danger)'
    default:
      return 'var(--color-text-muted)'
  }
}

export function timeAgo(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diffMs = Date.now() - date.getTime()
  const diffMin = Math.floor(diffMs / 60_000)
  if (diffMin < 60) return `hace ${diffMin}min`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `hace ${diffH}h`
  const diffD = Math.floor(diffH / 24)
  if (diffD < 30) return `hace ${diffD}d`
  const diffMo = Math.floor(diffD / 30)
  return `hace ${diffMo}mo`
}
