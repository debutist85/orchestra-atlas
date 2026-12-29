import { memo, useLayoutEffect, useRef, useState } from 'react'

const pixelsPerSecond = 22

export const RecordingCaption = memo(function RecordingCaption({ title }: { title: string }) {
  const viewport = useRef<HTMLDivElement>(null)
  const firstTitle = useRef<HTMLSpanElement>(null)
  const [copies, setCopies] = useState(2)

  useLayoutEffect(() => {
    const element = viewport.current!
    const label = firstTitle.current!
    const measure = () => {
      const titleWidth = label.getBoundingClientRect().width
      const availableWidth = element.getBoundingClientRect().width
      const gap = parseFloat(getComputedStyle(label.parentElement!).columnGap) || 0
      const distance = titleWidth + gap
      if (distance <= 0 || availableWidth <= 0) return
      // Cover the viewport even just before the track advances by one title.
      setCopies(1 + Math.ceil((availableWidth + gap) / distance))
      element.style.setProperty('--recording-repeat', distance + 'px')
      element.style.setProperty('--recording-duration', distance / pixelsPerSecond + 's')
    }
    const visibility = () => element.toggleAttribute('data-document-hidden', document.hidden)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(label)
    document.addEventListener('visibilitychange', visibility)
    visibility()
    measure()
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [title])

  return <div ref={viewport} className="atlas-recording-caption">
    <span className="sr-only">{title}</span>
    <div key={title} className="atlas-recording-caption__track" aria-hidden="true">
      <span ref={firstTitle}>{title}</span>
      {Array.from({ length: copies - 1 }, (_, index) => <span key={index}>{title}</span>)}
    </div>
  </div>
})
