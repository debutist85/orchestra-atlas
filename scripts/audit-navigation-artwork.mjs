import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { loadEnv } from 'vite'
import inventory from '../src/modules/orchestra-map/illustrations/illustration-variants.json' with { type: 'json' }

const base = loadEnv('development', process.cwd(), 'VITE_').VITE_MEDIA_URL?.trim().replace(/\/+$/, '')
const origin = process.argv[2]?.replace(/\/+$/, '') ?? (base && `${base}/images/generated/neutral`)
if (!origin) throw new Error('Set VITE_MEDIA_URL or pass the illustration directory URL')
const folder = await mkdtemp(join(tmpdir(), 'atlas-artwork-audit-'))
const files = join(folder, 'assets')
const variants = join(folder, 'variants')
await mkdir(files)
await mkdir(variants)

async function inspect(name) {
  const response = await fetch(origin + '/' + name, { signal: AbortSignal.timeout(20000) })
  if (response.status === 404 || response.status === 410) return null
  if (!response.ok) throw Error(`${name}: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const image = sharp(bytes)
  const metadata = await image.metadata()
  const { data, info: { width, height } } = await image.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let clear = 0, partial = 0, opaque = 0
  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0, offset = 3; y < height; y++) {
    for (let x = 0; x < width; x++, offset += 4) {
      const alpha = data[offset]
      if (!alpha) { clear++; continue }
      if (alpha === 255) opaque++
      else partial++
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  }
  await writeFile(join(files, name), bytes)
  return {
    width, height, compressedBytes: bytes.length, decodedRgbaBytes: width * height * 4, hasAlpha: Boolean(metadata.hasAlpha),
    pixels: { clear, partial, opaque },
    content: right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 },
    padding: right < 0 ? null : { top, right: width - 1 - right, bottom: height - 1 - bottom, left },
  }
}

const names = Object.keys(inventory).sort()
const entries = []
for (let offset = 0; offset < names.length; offset += 3) {
  const batch = await Promise.all(names.slice(offset, offset + 3).map(async name => {
    const original = await inspect(name)
    if (!original) throw Error(`Missing original: ${name}`)
    const small = await inspect(name.replace('.webp', '-sm.webp'))
    const reduction = small && {
      width: 1 - small.width / original.width, height: 1 - small.height / original.height,
      pixels: 1 - small.width * small.height / (original.width * original.height),
    }
    return { name, original, small, reduction, runtimeHasSmall: Boolean(inventory[name].small) }
  }))
  entries.push(...batch)
}

for (const name of ['horn.webp', 'contrabass.webp', 'trombone.webp']) {
  const { original } = entries.find(entry => entry.name === name)
  for (const percent of [75, 50, 25]) {
    await sharp(join(files, name)).resize({
      width: Math.round(original.width * percent / 100), height: Math.round(original.height * percent / 100), fit: 'inside',
    }).webp({ lossless: true }).toFile(join(variants, name.replace('.webp', `-${percent}.webp`)))
  }
}
await writeFile(join(folder, 'audit.json'), JSON.stringify({ origin, entries }, null, 2))
console.log(folder)
