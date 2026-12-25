import type { CssPixelRect } from '../../domain/orchestra'
import type { CaptionCalibrationFrame } from '../../app/layout/useCaptionPlacement'
import { framingFill } from '../../modules/instrument-inspector/composition/overview-fit'

const guides = [
  ['Viewport', '#ddd'], ['Composition frame', '#a8d1d1'], ['Framing margin', '#85b1b1'],
  ['Projected model', '#91eebc'], ['Playback', '#e4bc65'], ['Miniature', '#a8beff'],
  ['Caption', '#f4a8c6'], ['Hotspot', '#ef9368'],
] as const

export function InspectorGuides({ frame, width, height }: { frame: CaptionCalibrationFrame; width: number; height: number }) {
  const overview = frame.geometry.overview
  if (!overview) return null
  const { frame: composition, bounds, playback } = overview
  const margin = (1 - framingFill) / 2
  const rect = (r: CssPixelRect, guide: number, key: string | number = guide) =>
    <rect key={key} x={r.left} y={r.top} width={r.width} height={r.height} stroke={guides[guide][1]} />
  const center = (r: CssPixelRect, guide: number) => {
    const x = r.left + r.width / 2, y = r.top + r.height / 2
    return <path stroke={guides[guide][1]} d={`M${x - 6},${y}h12 M${x},${y - 6}v12`} />
  }
  return <>
    {rect({ left: 0.5, top: 0.5, width: width - 1, height: height - 1 }, 0)}
    {rect(composition, 1)}{center(composition, 1)}
    {rect({ left: composition.left + composition.width * margin, top: composition.top + composition.height * margin,
      width: composition.width * framingFill, height: composition.height * framingFill }, 2)}
    {rect(bounds, 3)}{center(bounds, 3)}
    {rect({ left: 0, top: height - playback, width, height: playback }, 4)}
    {frame.miniature && rect(frame.miniature, 5)}
    {frame.geometry.overviewHotspots?.map(item => {
      const area = item.interactionBounds ?? item.projectedTarget ?? item.markerBounds
      return area && rect(area, 7, `target:${item.id}`)
    })}
  </>
}


export function InspectorGuideLegend() {
  return guides.map(([label, color]) => <div key={label} style={{ color }}>{label}</div>)
}
