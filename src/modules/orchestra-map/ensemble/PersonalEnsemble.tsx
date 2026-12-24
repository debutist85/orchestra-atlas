import { useRef, type CSSProperties } from 'react'
import type { GroupReference } from '../composition/composition'
import { navigationPath } from '../navigation/navigation-path'
import { groupName, miniatureFor, type EnsembleSnapshot } from './ensemble'
import './personal-ensemble.css'

export function MiniatureConstellation({ group }: { group: GroupReference }) {
  const miniature = miniatureFor(group)
  if (!miniature) return null
  return (
    <svg viewBox={miniature.viewBox} aria-hidden="true">
      {miniature.lights.map(light => <circle key={light.id} cx={light.x} cy={light.y} r={light.radius} fill={light.color} />)}
    </svg>
  )
}

export function PersonalEnsemble({ entries, exiting, onExplore, onRemove, style }: {
  entries: EnsembleSnapshot
  exiting: EnsembleSnapshot
  onExplore: (group: GroupReference) => void
  onRemove?: (group: GroupReference) => void
  style?: CSSProperties
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <aside className="atlas-ensemble" style={style} aria-label="Personal ensemble">
      <h2 ref={heading} tabIndex={-1}>Personal ensemble</h2>
      <ul className="atlas-ensemble-list">
        {[...entries, ...exiting].map(({ group, muted }, index) => {
          const closing = index >= entries.length
          const name = groupName(group)
          return (
            <li key={navigationPath(group)} data-muted={muted} data-exiting={closing} inert={closing}>
              <button type="button" onClick={() => onExplore(group)} aria-label={`Explore ${name}`}>
                <MiniatureConstellation group={group} />
                <span>{name}</span>
              </button>
              {onRemove && <button className="atlas-ensemble-remove" type="button" aria-label={`Remove ${name} from Personal Ensemble`}
                onClick={() => {
                  heading.current?.focus({ preventScroll: true })
                  onRemove(group)
                }}>×</button>}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
