import { useCallback, useEffect, useState } from 'react'
import { ProductionExperience } from '../../app/ProductionExperience'
import type { CaptionCalibrationFrame } from '../../app/layout/useCaptionPlacement'
import type { InspectorLayout } from '../../modules/instrument-inspector'
import './inspector-calibration.css'
import { readInspectorComposition } from '../../modules/instrument-inspector/composition/definitions'

export default function InspectorCompositionPreview() {
  const [preview, setPreview] = useState<InspectorLayout['compositionPreview']>()
  const [showCaptionOutline, setShowCaptionOutline] = useState(false)
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== parent || parent === window || !event.data) return
      const { type, profile, composition, reset, captureOrbit, capturePosition, moveModel, showGuides } = event.data
      if (type !== 'atlas-inspector-draft' || (profile !== 'portrait' && profile !== 'landscape')) return
      setShowCaptionOutline(showGuides === true)
      setPreview({
        profile, composition: readInspectorComposition(composition), reset, showModelOutline: showGuides === true, moveModel: moveModel === true,
        onOrbitCommit: captureOrbit === true ? model => parent.postMessage({
          type: 'atlas-inspector-orbit-commit', profile, model,
        }, location.origin) : undefined,
        onModelPositionCommit: capturePosition === true ? position => parent.postMessage({
          type: 'atlas-inspector-position-commit', profile, position,
        }, location.origin) : undefined,
      })
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'd' || event.repeat || event.metaKey || event.ctrlKey
        || (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable]'))) return
      parent.postMessage({ type: 'atlas-inspector-toggle-guides' }, location.origin)
    }
    window.addEventListener('message', receive)
    window.addEventListener('keydown', keydown)
    parent.postMessage({ type: 'atlas-inspector-ready' }, location.origin)
    return () => {
      window.removeEventListener('message', receive)
      window.removeEventListener('keydown', keydown)
    }
  }, [])
  const onFrame = useCallback((frame: CaptionCalibrationFrame) => {
    parent.postMessage({ type: 'atlas-inspector-frame', frame }, location.origin)
  }, [])
  return <ProductionExperience compositionPreview={preview} onCalibrationFrame={onFrame} showInspectorCaptionOutline={showCaptionOutline} />
}
