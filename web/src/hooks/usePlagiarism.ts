import { useCallback, useRef, useState } from 'react'
import type { PlagiarismParams, PlagiarismResponse } from '../types'
import { postPlagiarism } from '../lib/api'

type Status = 'idle' | 'loading' | 'success' | 'error'

export function usePlagiarism() {
  const [status, setStatus] = useState<Status>('idle')
  const [data, setData] = useState<PlagiarismResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const run = useCallback(async (params: PlagiarismParams) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setStatus('loading')
    setError(null)
    try {
      const result = await postPlagiarism(params, controller.signal)
      if (controller.signal.aborted) return
      if (result.error) {
        setError(result.error)
        setStatus('error')
        return
      }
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
