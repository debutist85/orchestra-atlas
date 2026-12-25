import { inspectorCompositions, readInspectorCompositions } from '../../modules/instrument-inspector/composition/definitions'
export const inspectorStorageKey = 'atlas.inspector-composition-editor.v1'

export function loadInspectorWorkspace() {
  try {
    const data = JSON.parse(localStorage.getItem(inspectorStorageKey) ?? 'null') as { draft?: unknown; saved?: unknown } | null
    if (data) return { draft: readInspectorCompositions(data.draft), saved: readInspectorCompositions(data.saved) }
  } catch { /* An invalid draft should never block the editor. */ }
  return { draft: inspectorCompositions, saved: inspectorCompositions }
}
