import { anchorPoints, textElements, type TextElement } from './typography'
import { familyIds, type NavigationState } from '../utils/navigation'
import { instrumentCatalog } from '../catalog'

export const profiles = ['landscape', 'portrait'] as const
export type Orientation = typeof profiles[number]
export type PreviewProfile = Orientation | 'auto'

type Field = { key: string; label: string; initial: number | boolean | string; min?: number; max?: number; step?: number; choices?: string[]; angle?: boolean; optional?: boolean }
const number = (key: string, label: string, initial: number, min: number, max: number, step = .01, optional = false): Field =>
  ({ key, label, initial, min, max, step, optional })
const angle = (key: string, label: string, optional = false): Field =>
  ({ ...number(key, label, 0, -180, 180, 1, optional), angle: true })
const toggle = (key: string, label: string, initial = false): Field => ({ key, label, initial })
const select = (key: string, label: string, choices: string[], optional = false): Field =>
  ({ key, label, initial: choices[0], choices, optional })

const ellipse = (target: 'illustration' | 'typography'): Field[] => [
  toggle('enabled', 'Enable suppression'),
  select('anchor', 'Anchor target', [target, 'group', ...(['illustration', 'typography'].filter(item => item !== target)), ...textElements, 'actions']),
  { ...select('targetPoint', 'Target anchor', anchorPoints), initial: 'center' },
  { ...select('maskPoint', 'Mask anchor', anchorPoints), initial: 'center' },
  number('offsetX', 'Group-relative X', 0, -8, 8), number('offsetY', 'Group-relative Y', 0, -8, 8),
  number('width', 'Width in group units', target === 'illustration' ? 1 : .5, .01, 12),
  number('height', 'Height in group units', target === 'illustration' ? 1 : .5, .01, 12),
  angle('rotation', 'Rotation'), toggle('inheritScale', 'Inherit target scale', target === 'illustration'),
  toggle('inheritRotation', 'Inherit target rotation', target === 'illustration'),
  toggle('autoSize', 'Size to typography bounds'), number('padding', 'Group-relative padding', .05, 0, 3),
  number('softness', 'Softness', .4, .01, 1), number('strength', 'Strength', 1, 0, 1),
]
const textFields = (id: TextElement): Field[] => {
  const peers = textElements.filter(item => item !== id)
  const target = id === 'title' ? 'group' : id === 'description' ? 'pin' : 'title'
  const above = id === 'parent' || id === 'title'
  const maxOffset = id === 'title' ? 3 : 2
  const fields = [toggle('visible', 'Visible', id !== 'description'),
    { ...select('target', 'Anchor target', ['group', 'block', ...peers]), initial: target },
    { ...select('targetPoint', 'Target anchor', anchorPoints), initial: above ? 'top-left' : 'bottom-left' },
    { ...select('elementPoint', 'Element anchor', anchorPoints), initial: above ? 'bottom-left' : 'top-left' },
    number('x', 'Group-relative X', 0, -maxOffset, maxOffset),
    number('y', 'Group-relative Y', id === 'title' ? -.04 : 0, -maxOffset, maxOffset),
    number('scale', 'Font scale', 1, .35, id === 'title' ? 6 : 3), select('align', 'Text alignment', ['start', 'center', 'end'], true),
    number('width', 'Maximum width', 1, .1, id === 'title' ? 6 : 3), number('lineHeight', 'Line height', 1.15, .8, 2.5, .01, true),
    number('tracking', 'Letter spacing (em)', 0, -.1, .5, .01, true), number('opacity', 'Opacity', 1, 0, 1)]
  return id === 'parent' ? fields.filter(field =>
    !['target', 'targetPoint', 'elementPoint', 'x', 'y', 'scale'].includes(field.key)) : fields
}
export const sections = {
  treatment: [toggle('visible', 'Show illustration', true), toggle('tint', 'Enable tint'),
    select('source', 'Tint source', ['automatic', 'custom']), { key: 'color', label: 'Custom tint', initial: '#91aebc' },
    number('strength', 'Tint strength', .25, 0, 1), number('brightness', 'Brightness', 1, 0, 2),
    number('contrast', 'Contrast', 1, 0, 2), number('opacity', 'Opacity', .3, 0, 1, .01, true)],
  illustration: [{ ...select('anchor', 'Group anchor', anchorPoints), initial: 'center' }, number('x', 'Legacy horizontal offset', 0, -1.5, 1.5), number('y', 'Legacy vertical offset', 0, -1.5, 1.5),
    number('groupX', 'Group-relative X', 0, -3, 3), number('groupY', 'Group-relative Y', 0, -3, 3),
    number('scale', 'Scale multiplier', 1, .1, 8), angle('rotation', 'Rotation offset'),
    toggle('flipX', 'Flip horizontally'), toggle('flipY', 'Flip vertically'),
    number('originX', 'Origin X', .5, 0, 1), number('originY', 'Origin Y', .5, 0, 1)],
  gradient: [select('mode', 'Gradient mask', ['original', 'off', 'custom']), angle('angle', 'Fade angle'),
    number('start', 'Fade start', .25, 0, 1), number('end', 'Fade end', .9, 0, 1),
    number('softness', 'Softness', .5, 0, 1), toggle('invert', 'Invert mask')],
  illustrationMask: ellipse('illustration'),
  typographyMask: ellipse('typography'),
  typography: [number('x', 'Horizontal offset', 0, -1, 1), number('y', 'Vertical offset', 0, -1, 1),
    select('align', 'Text alignment', ['start', 'center', 'end'], true), number('scale', 'Title scale', 1, .45, 1.6),
    number('width', 'Maximum width', 1, .25, 1), number('spacing', 'Internal spacing', 0, 0, 32, 1)],
  title: textFields('title'), parent: textFields('parent'), pin: textFields('pin'), description: textFields('description'),
  actions: [toggle('visible', 'Visible', true),
    number('iconScale', 'Icon scale', 1, .5, 1.5),
    number('spacing', 'Button spacing (group units)', .04, 0, .35),
    select('arrangement', 'Arrangement', ['horizontal', 'vertical'])],
  focus: [number('x', 'Center X', .5, 0, 1), number('y', 'Center Y', .5, 0, 1),
    number('width', 'Width', 1, .25, 1), number('height', 'Height', 1, .25, 1),
    number('padding', 'Focus padding', .06, 0, .2, .01, true),
    number('maxZoom', 'Maximum zoom', 4.5, 1, 10, .1, true), number('zoom', 'Zoom adjustment', 1, .45, 1.4)],
} satisfies Record<string, Field[]>
export type Section = keyof typeof sections
type Values = Record<string, string | boolean | number>

export function actionDefaults(): Values {
  return Object.fromEntries(sections.actions.map(field => [field.key, field.initial]))
}
export type Definition = { treatment?: Values; landscape?: Partial<Record<Section, Values>>; portrait?: Partial<Record<Section, Values>> }
export type Definitions = Record<string, Definition>
export const targetKey = (state: NavigationState) => state.level === 'orchestra' ? '' :
  state.level === 'family' ? `family:${state.familyId}` : `instrument:${state.instrumentId}`
const keys = new Set(['default', ...familyIds.map(id => `family:${id}`), ...instrumentCatalog.map(item => `instrument:${item.instrument}`)])

export function readDefinitions(value: unknown): Definitions {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a composition definitions object.')
  const readValues = (section: Section, input: unknown): Values => {
    const valid: Values = {}
    if (!input || typeof input !== 'object') return valid
    for (const field of sections[section] as Field[]) {
      const current = (input as Values)[field.key]
      if (typeof current !== typeof field.initial) continue
      if (typeof current === 'number' && Number.isFinite(current)) valid[field.key] = Math.max(field.min!, Math.min(field.max!, current))
      if (typeof current === 'boolean' || (typeof current === 'string' && (field.choices?.includes(current) || (field.key === 'color' && /^#[\da-f]{6}$/i.test(current))))) valid[field.key] = current
    }
    if (section === 'illustrationMask' || section === 'typographyMask') {
      const old = input as Values
      for (const key of ['x', 'y']) if (typeof old[key] === 'number' && Number.isFinite(old[key])) valid[key] = old[key]
      if (old.anchor === 'viewport') valid.anchor = 'viewport'
      if (old.groupSpace === true) valid.groupSpace = true
    }
    return valid
  }
  const output: Definitions = {}
  for (const [key, entry] of Object.entries(value)) {
    if (!keys.has(key) || !entry || typeof entry !== 'object') continue
    const definition: Definition = {}
    if (entry.treatment) {
      const treatment = readValues('treatment', entry.treatment)
      if (Object.keys(treatment).length) definition.treatment = treatment
    }
    for (const profile of profiles) if (entry[profile]) {
      const values: NonNullable<Definition[Orientation]> = {}
      for (const section of Object.keys(sections) as Section[]) {
        if (section === 'treatment' || !entry[profile][section]) continue
        const settings = readValues(section, entry[profile][section])
        if (Object.keys(settings).length) values[section] = settings
      }
      if (Object.keys(values).length) definition[profile] = values
    }
    if (Object.keys(definition).length) output[key] = definition
  }
  return output
}

export function inheritedValues(definitions: Definitions, key: string, profile: Orientation, section: Section): Values {
  if (section === 'actions') return { ...actionDefaults(), ...definitions.default?.[profile]?.actions, ...definitions[key]?.[profile]?.actions }
  return section === 'treatment'
    ? { ...definitions.default?.treatment, ...definitions[key]?.treatment }
    : { ...definitions.default?.[profile]?.[section], ...definitions[key]?.[profile]?.[section] }
}

export const responsiveThresholds = { portrait: .85, landscape: 4 / 3 }
export function resolveComposition(definitions: Definitions, key: string, width: number, height: number, profile: PreviewProfile = 'auto', cinematicLandscape = false) {
  if (!key || (profile === 'auto' && !definitions[key] && !definitions.default)) return undefined
  const ratio = width / Math.max(1, height)
  const t = profile === 'portrait' ? 0 : profile === 'landscape' || cinematicLandscape ? 1 :
    Math.max(0, Math.min(1, (ratio - responsiveThresholds.portrait) / (responsiveThresholds.landscape - responsiveThresholds.portrait)))
  const resolved = {} as Record<Section, Values>
  for (const section of Object.keys(sections) as Section[]) {
    const portrait = inheritedValues(definitions, key, 'portrait', section)
    const landscape = inheritedValues(definitions, key, 'landscape', section)
    const values: Values = {}
    const amount = section === 'actions' ? Number(t >= .5) : t
    for (const field of sections[section] as Field[]) {
      const a = portrait[field.key], b = landscape[field.key]
      if (a === undefined && b === undefined && field.optional) continue
      const start = a ?? field.initial, end = b ?? field.initial
      if (typeof start === 'number' && typeof end === 'number') {
        const delta = field.angle ? ((end - start + 540) % 360) - 180 : end - start
        values[field.key] = amount === 0 ? start : amount === 1 ? end : start + delta * amount
      } else {
        const value = amount < .5 ? a : b
        if (value !== undefined || !field.optional) values[field.key] = value ?? field.initial
      }
    }
    resolved[section] = values
  }
  return { interpolation: t, customText: textElements.some(id => profiles.some(side => Object.keys(inheritedValues(definitions, key, side, id)).length > 0)), sections: resolved, orientation: (t < .5 ? 'portrait' : 'landscape') as Orientation,
    forced: profile !== 'auto' ? profile : undefined }
}
export type ResolvedComposition = NonNullable<ReturnType<typeof resolveComposition>>
export type Ellipse = { x: number; y: number; width: number; height: number; rotation: number; softness: number; strength: number }
export const numeric = (values: Values, name: string) => values[name] as number
