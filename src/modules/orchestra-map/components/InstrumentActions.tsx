import type { CSSProperties } from 'react'
import { ActionIcon, ActionSurface } from '../../../components/ActionIcon'
import { actionViewportPercent, minimumActionTarget, titleActionGap } from '../composition/composition'
import { actionDefaults, type ResolvedComposition } from '../art-direction/model'

type Props = {
  name: string
  color: string
  art?: ResolvedComposition
  pinned: boolean
  pinDisabled?: boolean
  onToggle?: () => void
  onExplore?: () => void
  inert?: boolean
}

export function InstrumentActions({ name, color, art, pinned, pinDisabled, onToggle, onExplore, inert }: Props) {
  const values = art?.sections.actions ?? actionDefaults()
  if (!values.visible) return null
  const pinTitle = pinned ? `Unpin ${name} from Personal Ensemble` : `Pin ${name} to Personal Ensemble`
  const exploreTitle = `Explore ${name}`
  const style = {
    '--action-color': color, '--action-viewport-diameter': `calc(var(--map-art-short-side, 100cqmin) * ${actionViewportPercent / 100})`,
    '--action-spacing': values.spacing, '--action-icon-scale': values.iconScale,
    '--title-action-gap': `${titleActionGap}px`,
    '--action-min-target': `${minimumActionTarget}px`,
  } as CSSProperties

  return <div className="map-instrument-actions" role="group" aria-label={`${name} actions`}
    data-map-actions={onExplore ? 2 : 1} data-arrangement={values.arrangement} style={style} inert={inert}
    onPointerDown={event => event.stopPropagation()}>
    <button type="button" className="circular-action" disabled={pinDisabled} aria-label={pinDisabled ? `${name} has no recording to pin` : pinTitle}
      title={pinDisabled ? 'No audio stem in this recording' : pinTitle} aria-pressed={pinned} onClick={event => { event.stopPropagation(); onToggle?.() }}>
      <ActionSurface><ActionIcon media="pin" filled={pinned} /></ActionSurface>
    </button>
    {onExplore && <button type="button" className="circular-action" data-explore-instrument aria-label={exploreTitle}
      title={exploreTitle} onClick={event => { event.stopPropagation(); onExplore() }}>
      <ActionSurface><ActionIcon media="inspect" /></ActionSurface>
    </button>}
  </div>
}
