import { useLayoutEffect, useRef } from 'react'

const stateKey = 'atlasPerformance'

export function usePerformanceHistory(id: string, open: boolean, enabled: boolean, close: () => void) {
  const location = useRef<string>(undefined)
  const returning = useRef(false)
  const requested = useRef(open)
  useLayoutEffect(() => {
    if (!enabled) return
    const history = window.history
    const marker = () => history.state?.[stateKey]
    const push = () => history.pushState({ ...history.state, [stateKey]: id }, '', window.location.href)
    const pop = () => {
      if (window.location.href !== location.current || (!requested.current && !returning.current)) return
      if (returning.current) {
        returning.current = false
        if (requested.current && marker() !== id) push()
      } else if (marker() !== id) close()
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [close, enabled, id])

  useLayoutEffect(() => {
    requested.current = open
    if (!enabled || returning.current) return
    const history = window.history
    if (open) {
      location.current = window.location.href
      if (history.state?.[stateKey] !== id) {
        history.pushState({ ...history.state, [stateKey]: id }, '', location.current)
      }
    } else if (window.location.href === location.current && history.state?.[stateKey] === id) {
      returning.current = true
      history.back()
    }
  }, [enabled, id, open])
}
