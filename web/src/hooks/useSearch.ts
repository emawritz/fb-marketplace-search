import { useCallback, useRef, useState } from 'react'
import type { SearchParams, SearchResponse } from '../types'
import { postSearch } from '../lib/api'

type Status = 'idle' | 'loading' | 'success' | 'error'

export function useSearch() {
  const [status, setStatus] = useState<Status>('idle')
  const [data, setData] = useState<SearchResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const run = useCallback(async (params: SearchParams) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setStatus('loading')
    setError(null)

    try {
      const result = await postSearch(params, controller.signal)
      if (controller.signal.aborted) return
      setData(result)
      setStatus('success')
    } catch (err) {
      if (controller.signal.aborted) return
      setError(err instanceof Error ? err.message : 'Error desconocido')
      setStatus('error')
    }
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    setStatus('idle')
    setData(null)
    setError(null)
  }, [])

  return { status, data, error, run, reset }
}
