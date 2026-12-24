import generated from './illustration-generated.json'
import { localMediaUrl } from '../../../shared/utilities/media-url'
import type { IllustrationAsset } from './illustration-assets'

type DerivedImage = NonNullable<IllustrationAsset['dimensions']> & { file: string }
export type TintedIllustrations = Record<string, { original: DerivedImage; small?: DerivedImage }>

const generatedDirectory = 'https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/assets/images/generated'
export const generatedTintedArtwork: TintedIllustrations = generated

const directory = 'reports/assets/tinted-illustrations/matched'
declare const __ATLAS_PACKAGED_TINTED_ARTWORK__: TintedIllustrations | null
export const packagedTintedArtwork = import.meta.env.PROD ? __ATLAS_PACKAGED_TINTED_ARTWORK__ : null

export async function loadTintedIllustrations(): Promise<TintedIllustrations> {
  const result = await fetch(localMediaUrl(`${directory}/manifest.json`))
  if (!result.ok) throw new Error(`Tinted artwork manifest: HTTP ${result.status}`)
  const manifest = await result.json()
  if (manifest.version !== 1 || manifest.profile !== 'matched' || !manifest.entries) {
    throw new Error('Expected the matched pre-tinted artwork manifest')
  }
  return manifest.entries
}

export function tintedIllustrationAssets(entry: TintedIllustrations[string], remote = false) {
  const assetDirectory = import.meta.env.PROD ? 'images/instruments/tinted' : directory
  const asset = ({ file, ...dimensions }: DerivedImage, variant: IllustrationAsset['variant']): IllustrationAsset => ({
    url: remote ? `${generatedDirectory}/${file}` : localMediaUrl(`${assetDirectory}/${file}`), variant, dimensions,
  })
  return { original: asset(entry.original, 'original'), small: entry.small && asset(entry.small, 'small') }
}
