import type { ReactNode } from 'react'
import './action-surface.css'

export function ActionSurface({ className = '', children }: { className?: string; children: ReactNode }) {
  return <span className={`explore-action-surface ${className}`} aria-hidden="true">{children}</span>
}

// Lucide Ear / Eye / Book Open / Pause / Pin / Circle Dashed / Search (the hotspots' magnifier).
// Provenance and license: public/licenses/lucide.txt.
export function ActionIcon({ media, filled = false }: { media: 'audio' | 'video' | 'discover' | 'pause' | 'inspect' | 'pin' | 'circle-dashed'; filled?: boolean }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {media === 'circle-dashed' ? (
      <path d="M10.1 2.2a10 10 0 0 1 3.8 0M17.6 3.72a10 10 0 0 1 2.68 2.68M21.8 10.1a10 10 0 0 1 0 3.8M20.28 17.6a10 10 0 0 1-2.68 2.68M13.9 21.8a10 10 0 0 1-3.8 0M6.4 20.28a10 10 0 0 1-2.68-2.68M2.2 13.9a10 10 0 0 1 0-3.8M3.72 6.4A10 10 0 0 1 6.4 3.72" />
    ) : media === 'pin' ? <>
      <path fill={filled ? 'currentColor' : undefined} d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
      <path d="M12 17v5" />
    </> : media === 'inspect' ? <>
      <path d="m21 21-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </> : media === 'pause' ? <>
      <rect x="14" y="3" width="5" height="18" rx="1" />
      <rect x="5" y="3" width="5" height="18" rx="1" />
    </> : media === 'discover' ? <>
      <path d="M12 5v16" />
      <path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z" />
    </> : media === 'audio' ? <>
      <path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0" />
      <path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4" />
    </> : <>
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </>}
  </svg>
}
