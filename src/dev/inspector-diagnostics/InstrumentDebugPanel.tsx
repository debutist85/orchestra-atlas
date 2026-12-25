import { useEffect, useRef } from 'react'
import * as THREE from 'three'

import type { OrchestraInstrument } from '../../domain/orchestra'
import type { CameraReadout, InspectorDiagnosticBridge } from '../../modules/instrument-inspector/diagnostic-attachment'
import { LightingControls } from './LightingControls'
import { ModelPoseControls } from './ModelPoseControls'

type Props = { instrumentId: OrchestraInstrument; rotation: readonly [number, number, number]; bridge: InspectorDiagnosticBridge }

const fixed = (values: readonly number[]) => values.map(n => n.toFixed(4)).join(', ')
const degrees = (radians: number) => THREE.MathUtils.radToDeg(radians).toFixed(1)
const formatReadout = ({ target, position, azimuth, polar, distance }: CameraReadout) =>
  `target:   ${fixed(target)}\nposition: ${fixed(position)}\nazimuth ${degrees(azimuth)}°  polar ${degrees(polar)}°  distance ${distance.toFixed(4)}`

// The Inspector lab retains its model and lighting diagnostics.
export function InstrumentDebugPanel({ instrumentId, rotation, bridge }: Props) {
  const readoutRef = useRef<HTMLPreElement>(null)
  // Written straight to the DOM: it changes every frame of a drag.
  useEffect(() => bridge.onCamera(readout => {
    if (readoutRef.current) readoutRef.current.textContent = formatReadout(readout)
  }), [bridge])

  return (
    <div className="instrument-explore__debug pointer-events-auto absolute bottom-[calc(var(--map-footer-height)+0.75rem)] left-3 z-[5] grid max-h-[60vh] max-w-[min(22rem,calc(100vw-1.5rem))] gap-[0.35rem] overflow-auto bg-black/55 px-[0.65rem] py-2 text-[0.65rem] text-ivory">
      <pre className="m-0 whitespace-pre" ref={readoutRef} />
      <ModelPoseControls key={instrumentId} instrumentId={instrumentId} rotation={rotation} onChange={pose => bridge.target()?.setModelRotation(pose)} />
      <LightingControls key={instrumentId} instrumentId={instrumentId} onChange={settings => bridge.target()?.applyLighting(settings)} />
    </div>
  )
}
