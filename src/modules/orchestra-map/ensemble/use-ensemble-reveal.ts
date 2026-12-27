import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { instrumentMetadata, type OrchestraInstrument } from '../../../domain/orchestra'
import { navigationPath } from '../navigation/navigation-path'
import type { EnsembleSnapshot } from './ensemble'

export function useEnsembleReveal(entries: EnsembleSnapshot, members: readonly OrchestraInstrument[]) {
  const listRef = useRef<HTMLUListElement>(null)
  const previous = useRef({ entries, members })
  const cancel = useRef<() => void>(undefined)

  useLayoutEffect(() => () => cancel.current?.(), [])

  useLayoutEffect(() => {
    const list = listRef.current
    const before = previous.current
    previous.current = { entries, members }
    if (!list || members === before.members) return
    cancel.current?.()
    if (!members.length) {
      list.scrollTop = list.scrollLeft = 0
      return
    }

    if (list.closest('[inert], [data-hidden], [data-handoff]')) return
    const existing = new Set(before.entries.map(({ group }) => navigationPath(group)))
    const appeared = entries.map(({ group }) => group).filter(group => !existing.has(navigationPath(group)))
    if (!appeared.length) return

    const added = members.filter(id => !before.members.includes(id))
    const target = added.toReversed().map(id => appeared.find(group => group.level === 'instrument'
      ? group.instrumentId === id : group.familyId === instrumentMetadata(id)?.familyId)).find(Boolean)
    const removedFromFullFamily = target ? undefined : before.members.findLast(id => !members.includes(id) && before.entries.some(({ group }) =>
      group.level === 'family' && group.familyId === instrumentMetadata(id)?.familyId))
    const familyId = removedFromFullFamily && instrumentMetadata(removedFromFullFamily)?.familyId
    const block = target ? [target] : appeared.filter(group => group.level === 'instrument' && group.familyId === familyId)
    if (!block.length) return

    const findEntry = (path: string) => list.querySelector<HTMLButtonElement>(`[data-ensemble-entry="${path}"]:not([inert] *)`)
    const first = findEntry(navigationPath(block[0]))
    const last = findEntry(navigationPath(block[block.length - 1]))
    const host = list.closest<HTMLElement>('[data-orientation]')
    if (!host || !first || !last) return

    const horizontal = host.dataset.orientation === 'portrait'
    const axis = horizontal ? 'scrollLeft' : 'scrollTop'
    const viewport = list.getBoundingClientRect()
    const firstRect = first.getBoundingClientRect()
    const lastRect = first === last ? firstRect : last.getBoundingClientRect()
    const start = horizontal ? viewport.left + list.clientLeft : viewport.top + list.clientTop
    const extent = horizontal ? list.clientWidth : list.clientHeight
    const itemStart = horizontal ? firstRect.left : firstRect.top
    const itemEnd = horizontal ? lastRect.right : lastRect.bottom
    const offset = list[axis]
    const delta = itemEnd - itemStart > extent || itemStart < start ? itemStart - start : Math.max(0, itemEnd - start - extent)
    const maximum = (horizontal ? list.scrollWidth : list.scrollHeight) - extent
    const destination = Math.max(0, Math.min(maximum, offset + delta))
    if (Math.abs(destination - offset) < 1) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) {
      list[axis] = destination
      return
    }

    const listeners = new AbortController()
    const state = { offset }
    let written = offset
    const observer = new MutationObserver(stop)
    const tween = gsap.to(state, {
      offset: destination, duration: .35, ease: 'power2.out',
      onUpdate() {
        written = state.offset
        list[axis] = written
      },
      onComplete: stop,
    })
    function stop() {
      tween.kill()
      observer.disconnect()
      listeners.abort()
      if (cancel.current === stop) cancel.current = undefined
    }
    cancel.current = stop
    const options = { signal: listeners.signal, passive: true }
    list.addEventListener('pointerdown', stop, options)
    list.addEventListener('wheel', stop, options)
    list.addEventListener('keydown', stop, options)
    list.addEventListener('scroll', () => {
      if (Math.abs(list[axis] - written) > 1) stop()
    }, options)
    window.addEventListener('resize', stop, options)
    motion.addEventListener('change', () => {
      if (!motion.matches) return
      stop()
      list[axis] = destination
    }, options)
    const attributes = { attributeFilter: ['data-orientation', 'data-hidden', 'data-handoff', 'inert'] }
    observer.observe(host, attributes)
    if (list.parentElement) observer.observe(list.parentElement, attributes)
  }, [entries, members])

  return listRef
}
