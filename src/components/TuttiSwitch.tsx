import { useId } from 'react'

export function TuttiSwitch({ checked = false, onToggle }: { checked?: boolean; onToggle?: () => void }) {
  const description = useId()
  return <>
    <button type="button" className="atlas-tutti-switch" role="switch" aria-checked={checked}
      aria-describedby={description} disabled={!onToggle} onClick={onToggle}>
      <svg width="24" height="20" viewBox="0 0 24 20" fill="none" aria-hidden="true">
        <rect x="1" y="4" width="22" height="12" rx="6" stroke="currentColor" />
        <circle cx={checked ? 17 : 7} cy="10" r="3.5" fill="currentColor" />
      </svg>
      <span>Tutti</span>
    </button>
    <p id={description} hidden>Keeps the full orchestra audible while you explore.</p>
  </>
}
