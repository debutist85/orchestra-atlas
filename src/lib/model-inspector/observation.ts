/** Optional consumer-owned observer. The library never installs a recorder. */
export type ModelObservation = (milestone: string, details?: Record<string, string | number | boolean>) => void
