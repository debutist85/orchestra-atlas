import type { CSSProperties } from 'react'
import type { GroupReference } from '../orchestra-map/utils/composition'
import { navigationPath } from '../orchestra-map/utils/navigation-path'
import { groupName, miniatureFor, type EnsembleEntry } from './ensemble'

export function MiniatureConstellation({ group }: { group: GroupReference }) {
  const miniature = miniatureFor(group)
  if (!miniature) return null
  return (
    <svg viewBox={miniature.viewBox} aria-hidden="true">
      {miniature.lights.map(light => <circle key={light.id} cx={light.x} cy={light.y} r={light.radius} fill={light.color} />)}
    </svg>
  )
}

export function PersonalEnsemble({ entries, exiting, onExplore, style }: {
  entries: readonly EnsembleEntry[]; exiting: readonly EnsembleEntry[]
  onExplore: (group: GroupReference) => void; style: CSSProperties
}) {
  return (
    <aside className="atlas-ensemble" style={style} aria-label="Personal ensemble">
      <h2>Personal ensemble</h2>
      <ul className="atlas-ensemble-list">
        {[...entries, ...exiting].map(({ group, muted }, index) => {
          const closing = index >= entries.length
          return (
            <li key={navigationPath(group)} data-muted={muted} data-exiting={closing} inert={closing}>
              <button type="button" onClick={() => onExplore(group)} aria-label={`Explore ${groupName(group)}`}>
                <MiniatureConstellation group={group} />
                <span>{groupName(group)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
