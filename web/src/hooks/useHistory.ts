import { useCallback, useEffect, useState } from 'react'
import type { HistoryEntry } from '../types'

const KEY = 'fbms.history.v1'
const MAX = 10

function load(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as HistoryEntry[]
    if (!Array.isArray(arr)) return []
    return arr
  } catch {
    return []
  }
}

function save(list: HistoryEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
  } catch {
    // QuotaExceeded — silently ignore
  }
}

export function useHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>(() => load())

  useEffect(() => {
    save(entries)
  }, [entries])

  const add = useCallback((entry: HistoryEntry) => {
    setEntries((prev) => {
      const without = prev.filter((e) => e.search_id !== entry.search_id)
      return [entry, ...without].slice(0, MAX)
    })
  }, [])

  const remove = useCallback((id: string) => {
    setEntries((prev) => prev.filter((e) => e.search_id !== id))
  }, [])

  const clear = useCallback(() => setEntries([]), [])

  return { entries, add, remove, clear }
}
