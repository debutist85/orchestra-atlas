import { CINEMATIC_ASPECT_RATIO } from '../../atlas-composition/cinematic-viewport'
import { landscapeControlSizes } from '../art-direction/landscape-sizing'

export const contentStyle = {
  title: 68,
  familyTitleScale: .9,
  minimumTitle: 20,
  breadcrumb: 14,
  diameter: 51.2,
  icon: 23,
  spacing: 10,
  minDiameter: 32,
  maxDiameter: 96,
  minimumTouchTarget: 44,
  breadcrumbIconGapEm: .4,
  actionRowGap: 8,
  titleLineHeight: .96,
  titleLetterSpacingEm: 0,
  breadcrumbLineHeight: 1.2,
  breadcrumbLetterSpacingEm: .08,
}

export function contentSizes(width: number, height: number, landscape: boolean, availableWidth: number, availableHeight: number) {
  const base = landscapeControlSizes(contentStyle, width, height,
    landscape ? Math.min(height, width / CINEMATIC_ASPECT_RATIO) : height)
  const scale = landscape ? Math.min(1, availableWidth / 420, availableHeight / 400) : 1
  return {
    ...base,
    title: Math.max(contentStyle.minimumTitle, base.title * scale),
    breadcrumb: Math.max(11, base.breadcrumb * scale),
    diameter: Math.max(contentStyle.minDiameter, base.diameter * scale),
    icon: Math.max(14, base.icon * scale),
    spacing: Math.max(4, base.spacing * scale),
    actionRowGap: Math.max(3, contentStyle.actionRowGap * scale),
  }
}

export function fitContentTitle(nominal: number, measured: number, available: number) {
  return Math.min(nominal, Math.max(contentStyle.minimumTitle, nominal * available / Math.max(1, measured)))
}
