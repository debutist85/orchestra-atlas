const mediaBaseUrl = import.meta.env.VITE_MEDIA_URL?.trim().replace(/\/+$/, '')
const illustrationDirectory = import.meta.env.DEV
  ? import.meta.env.VITE_ILLUSTRATION_URL?.trim()
  : undefined
// A development override can select local files, but no second public origin.
const hasLocalIllustrationOverride = typeof illustrationDirectory === 'string'
  && !/^(?:[a-z][a-z\d+.-]*:|\/\/)|\\/i.test(illustrationDirectory)

export const usesPublishedIllustrations = Boolean(mediaBaseUrl && !hasLocalIllustrationOverride)

export function generatedIllustrationUrl(file: string): string {
  const relative = `images/generated/${publicRelative(file)}`
  return mediaBaseUrl ? `${mediaBaseUrl}/${relative}` : localMediaUrl(relative)
}

// The development proxy and the production build resolve the same public key.
export function mediaUrl(path: string): string {
  if (!mediaBaseUrl) return localMediaUrl(path)
  if (import.meta.env.DEV) return `/__media/${publicRelative(path)}`
  return `${mediaBaseUrl}/${publicRelative(path)}`
}

export function neutralIllustrationPath(path: string): string {
  return `images/generated/neutral/${publicRelative(path).split('/').at(-1)}`
}

export function illustrationUrl(path: string): string {
  if (usesPublishedIllustrations) return `${mediaBaseUrl}/${neutralIllustrationPath(path)}`
  if (hasLocalIllustrationOverride && illustrationDirectory) {
    return localMediaUrl(`${illustrationDirectory}/${publicRelative(path).split('/').at(-1)}`)
  }
  return localMediaUrl(path)
}

// The same asset from the local public/ folder, ignoring VITE_MEDIA_URL.
export function localMediaUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${publicRelative(path)}`
}

function publicRelative(path: string) {
  return path.replace(/^\/+/, '').replace(/^public\/+/, '').replace(/\/{2,}/g, '/')
}
