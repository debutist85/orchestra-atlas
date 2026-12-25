import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import './information-overlay.css'

export function InformationOverlay({ title, description, part, credits, onClose }: {
  title: string
  description?: string
  part?: { title: string; description: string }
  credits?: ReactNode
  onClose: () => void
}) {
  const heading = useId()
  const close = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => { close.current?.focus({ preventScroll: true }) }, [])
  return <section className="atlas-information-overlay" role="dialog" aria-labelledby={heading}>
    <header>
      <h2 id={heading}><span aria-hidden="true">About the instrument</span><span className="sr-only">About {title}</span></h2>
      <button ref={close} type="button" onClick={onClose} aria-label="Close instrument information">Close</button>
    </header>
    {description && <p>{description}</p>}
    {part && <section><h3>{part.title}</h3>{part.description && <p>{part.description}</p>}</section>}
    {credits}
  </section>
}
