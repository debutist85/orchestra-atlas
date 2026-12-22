import { landscapeSizingDefaults, readLandscapeSizing } from '../../orchestra-map/art-direction/landscape-sizing'
import { landscapeFramingDefaults, readLandscapeFraming } from '../cinematic-viewport'
import { useCallback, useEffect, useState } from 'react'
import { navigateTo, useNavigationStore } from '../../../store/navigation-store'
import { parseNavigationPath } from '../../orchestra-map/utils/navigation-path'
import type { FocusDiagnostics } from '../../orchestra-map/utils/composition'
import { type Definitions, type PreviewProfile } from '../../orchestra-map/art-direction/model'
import { AtlasExperience } from '../AtlasExperience'

export default function CompositionPreview() {
  const [drafts, setDrafts] = useState<Definitions>()
  const [profile, setProfile] = useState<PreviewProfile>('auto')
  const [freeAspect, setFreeAspect] = useState(false)
  const [framing, setFraming] = useState(landscapeFramingDefaults)
  const [sizing, setSizing] = useState(landscapeSizingDefaults)
  const navigation = useNavigationStore(state => state.navigation)
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== parent || !event.data) return
      if (event.data.type === 'atlas-drafts') {
        setDrafts(event.data.drafts)
        setProfile(event.data.profile)
        setFreeAspect(event.data.freeAspect === true)
        setFraming(readLandscapeFraming(event.data.framing))
        setSizing(readLandscapeSizing(event.data.sizing))
      }
      if (event.data.type === 'atlas-navigate') navigateTo(parseNavigationPath(event.data.path).navigation)
    }
    window.addEventListener('message', receive)
    parent.postMessage({ type: 'atlas-ready' }, location.origin)
    return () => window.removeEventListener('message', receive)
  }, [])
  useEffect(() => { parent.postMessage({ type: 'atlas-selection', navigation }, location.origin) }, [navigation])
  const onFrame = useCallback((frame: FocusDiagnostics) => parent.postMessage({ type: 'atlas-frame', frame }, location.origin), [])
  return <AtlasExperience drafts={drafts} profile={profile} freeAspect={freeAspect} landscapeFraming={framing} landscapeSizing={sizing} onPreviewFrame={onFrame} />
}
