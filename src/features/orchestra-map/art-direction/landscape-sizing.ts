export const landscapeSizingControls = {
  title: { label: 'Base title font size', initial: 48, min: 20, max: 100 },
  breadcrumb: { label: 'Base breadcrumb font size', initial: 14, min: 12, max: 28 },
  diameter: { label: 'Base action button diameter', initial: 51.2, min: 24, max: 96 },
  icon: { label: 'Action icon size', initial: 23, min: 12, max: 48 },
  spacing: { label: 'Action button spacing', initial: 10, min: 0, max: 36 },
  minDiameter: { label: 'Minimum visible button diameter', initial: 32, min: 24, max: 56 },
  maxDiameter: { label: 'Maximum visible button diameter', initial: 96, min: 44, max: 120 },
} as const

export type LandscapeSizing = Record<keyof typeof landscapeSizingControls, number>
type SizingKey = keyof LandscapeSizing
const sizingKeys = Object.keys(landscapeSizingControls) as SizingKey[]

export function readLandscapeSizing(values?: Partial<LandscapeSizing>): LandscapeSizing {
  const sizing = {} as LandscapeSizing
  for (const key of sizingKeys) {
    const { initial, min, max } = landscapeSizingControls[key]
    const value = values?.[key]
    sizing[key] = typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : initial
  }
  sizing.maxDiameter = Math.max(sizing.minDiameter, sizing.maxDiameter)
  return sizing
}

export const landscapeSizingDefaults = readLandscapeSizing()

export function landscapeControlSizes(sizing: LandscapeSizing, width: number, height: number, preferredHeight: number) {
  const shortSide = Math.min(width, height)
  const typeScale = Math.min(1.5, Math.max(.75, shortSide / 640))
  const frameExpansion = height / preferredHeight
  const reduction = Math.max(.72, 1 - (1 - 1 / frameExpansion) * 1.4)
  const preferredShortSide = Math.min(width, preferredHeight)
  const referenceDiameter = sizing.diameter * Math.max(550, preferredShortSide) / 640
  const diameter = Math.min(sizing.maxDiameter, Math.max(sizing.minDiameter, referenceDiameter * frameExpansion * reduction))
  const actionScale = diameter / sizing.diameter
  return {
    title: sizing.title * typeScale,
    breadcrumb: Math.max(12, sizing.breadcrumb * typeScale),
    diameter,
    icon: Math.max(14, sizing.icon * actionScale),
    border: Math.max(1, actionScale),
    spacing: sizing.spacing * actionScale,
    glow: Math.min(1.35, actionScale),
  }
}

export function fittedTitleScale(naturalWidth: number, availableWidth: number) {
  return Math.min(1, availableWidth / Math.max(1, naturalWidth))
}
