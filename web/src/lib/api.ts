import type {
  SearchParams,
  SearchResponse,
  PlagiarismParams,
  PlagiarismResponse,
} from '../types'

export async function postSearch(params: SearchParams, signal?: AbortSignal): Promise<SearchResponse> {
  const form = new FormData()
  form.append('image', params.image)
  form.append('query', params.query)
  form.append('max_items', String(params.maxItems))
  form.append('top', String(params.top))
  form.append('extra_queries', params.extraQueries.join(','))
  form.append('cities', params.cities.join(','))

  const res = await fetch('/api/search', { method: 'POST', body: form, signal })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { detail?: string }
      if (body.detail) detail = body.detail
    } catch {
      // ignore
    }
    throw new Error(detail)
  }
  return (await res.json()) as SearchResponse
}

export function thumbnailUrl(thumbnail: string | null): string | null {
  if (!thumbnail) return null
  return `/thumbnails/${thumbnail}`
}

export async function postPlagiarism(
  params: PlagiarismParams,
  signal?: AbortSignal,
): Promise<PlagiarismResponse> {
  const form = new FormData()
  form.append('query', params.query)
  form.append('extra_queries', params.extraQueries.join(','))
  form.append('profile_url', params.profileUrl)
  form.append('max_items', String(params.maxItems))
  form.append('cities', params.cities.join(','))
  for (const img of params.images) {
    form.append('images', img)
  }

  const res = await fetch('/api/plagiarism', { method: 'POST', body: form, signal })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { detail?: string }
      if (body.detail) detail = body.detail
    } catch {
      // ignore
    }
    throw new Error(detail)
  }
  return (await res.json()) as PlagiarismResponse
}
