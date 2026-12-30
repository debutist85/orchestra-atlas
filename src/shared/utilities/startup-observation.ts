type StartupDetails = Record<string, string | number | boolean>
export type StartupObserver = (event: { name: string; timeMs: number; details?: StartupDetails }) => void

declare global {
  interface Window {
    __atlasStartupObserver?: StartupObserver
  }
}

export function startupMark(name: string, details?: StartupDetails) {
  const sink = typeof window === 'undefined' ? undefined : window.__atlasStartupObserver
  if (!sink) return
  try { sink({ name, timeMs: performance.now(), details }) } catch { /* Diagnostics cannot interrupt startup. */ }
}
