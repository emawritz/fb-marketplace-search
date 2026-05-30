export type PriceTier = 'deal' | 'normal' | 'premium' | 'outlier'

export interface SearchResult {
  rank: number
  score: number
  per_image_scores: number[]
  matched_via_query: string
  matched_via_city: string
  title: string
  price: string | null
  price_numeric: number | null
  currency: string | null
  price_tier: PriceTier
  location: string | null
  url: string | null
  matched_image_url: string | null
  thumbnail: string | null
  all_image_urls: string[]
  description: string | null
  listing_id: string
  condition: string | null
  timestamp: string | null
  delivery_types: string[]
  lat: number | null
  lng: number | null
}

export interface PriceStats {
  min: number
  max: number
  median: number
  mean: number
  stdev: number
}

export interface SearchStats {
  total: number
  with_price: number
  price?: PriceStats
  top_locations: { name: string; count: number }[]
}

export interface SearchResponse {
  search_id: string
  query: string
  queries_used: string[]
  cities_used: string[]
  total_listings: number
  scored_listings: number
  results: SearchResult[]
  stats: SearchStats
}

export interface SearchParams {
  image: File
  query: string
  extraQueries: string[]
  maxItems: number
  top: number
  cities: string[]
}

export interface FilterState {
  minScore: number
  priceMin: number | null
  priceMax: number | null
  location: string | null
  tiersEnabled: Record<PriceTier, boolean>
  sortKey: 'score' | 'price-asc' | 'price-desc' | 'recent'
}

export interface HistoryEntry {
  search_id: string
  query: string
  thumbnail_data_url: string | null
  total: number
  top_score: number
  ts: number
}

// ---- Anti-plagio ----

export interface PlagiarismMatch {
  rank: number
  confidence: number
  reason: string
  mirrored: boolean
  phash_distance: number
  clip_similarity: number
  original_id: string
  original_image: string
  suspect_thumbnail: string | null
  suspect_image_url: string | null
  title: string
  price: string | null
  location: string | null
  url: string | null
  listing_id: string
  description: string | null
  all_image_urls: string[]
}

export interface PlagiarismResponse {
  search_id: string
  query: string
  originals_count: number
  listings_scanned: number
  matches: PlagiarismMatch[]
  profile_url: string | null
  error?: string
}

export interface PlagiarismParams {
  profileUrl: string
  images: File[]
  query: string
  extraQueries: string[]
  maxItems: number
  cities: string[]
}

export type AppMode = 'search' | 'protect'
