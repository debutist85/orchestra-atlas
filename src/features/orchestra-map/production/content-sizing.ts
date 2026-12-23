import { CINEMATIC_ASPECT_RATIO } from '../../atlas-composition/cinematic-viewport'
import { landscapeControlSizes } from '../art-direction/landscape-sizing'

export const contentStyle = {
  title: 68,
  minimumTitle: 20,
  breadcrumb: 14,
  diameter: 51.2,
  icon: 23,
  spacing: 10,
  minDiameter: 32,
  maxDiameter: 96,
  minimumTouchTarget: 44,
  familySpacingMultiplier: 3.2,
  breadcrumbIconGapEm: .4,
  actionRowGap: 8,
  titleLineHeight: .96,
  titleLetterSpacingEm: 0,
  breadcrumbLineHeight: 1.2,
  breadcrumbLetterSpacingEm: .08,
}

export function contentSizes(width: number, height: number, landscape: boolean) {
  return landscapeControlSizes(contentStyle, width, height,
    landscape ? Math.min(height, width / CINEMATIC_ASPECT_RATIO) : height)
}

export function fitContentTitle(nominal: number, measured: number, available: number) {
  return Math.min(nominal, Math.max(contentStyle.minimumTitle, nominal * available / Math.max(1, measured)))
}
