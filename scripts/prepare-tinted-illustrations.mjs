import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'
import { basename, join, relative, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { createServer } from 'vite'

const { values } = parseArgs({ options: {
  source: { type: 'string', default: 'public/images/instruments' },
  masters: { type: 'string' },
  'matched-output': { type: 'string', default: 'reports/assets/illustrations/tinted-illustrations/matched' },
  'optimized-output': { type: 'string', default: 'reports/assets/illustrations/tinted-illustrations/optimized' },
  'small-edge': { type: 'string', default: '768' },
  'large-edge': { type: 'string', default: '1920' },
} })
const source = resolve(values.source)
const masters = values.masters && resolve(values.masters)
const matched = resolve(values['matched-output'])
const optimized = resolve(values['optimized-output'])
const edges = [Number(values['large-edge']), Number(values['small-edge'])]
if (!edges.every(Number.isSafeInteger) || edges[1] < 1 || edges[0] <= edges[1]) throw Error('Invalid edge sizes')
const inside = (parent, child) => child === parent || (!relative(parent, child).startsWith('..' + sep) && relative(parent, child) !== '..')
if ([source, masters].filter(Boolean).some(path => [matched, optimized].includes(path)) ||
    inside(matched, optimized) || inside(optimized, matched)) throw Error('Use distinct output directories')
const mastersList = new Set(masters ? await readdir(masters) : [])

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } })
const jobs = new Map()
let tintCoefficients
try {
  const { mapArtwork, artworkTintKey } = await server.ssrLoadModule('/src/modules/orchestra-map/illustrations/illustration-treatment.ts')
  const { illustrationAssets } = await server.ssrLoadModule('/src/modules/orchestra-map/illustrations/illustration-assets.ts')
  const { familyIds } = await server.ssrLoadModule('/src/modules/orchestra-map/navigation/navigation.ts')
  const { instrumentCatalog } = await server.ssrLoadModule('/src/modules/orchestra-map/catalog.ts')
  const tintModule = await server.ssrLoadModule('/src/modules/orchestra-map/art-direction/tint.ts')
  tintCoefficients = tintModule.tintCoefficients
  const routes = [
    ...familyIds.map(familyId => ({ level: 'family', familyId })),
    ...instrumentCatalog.map(({ instrument, familyId }) => ({ level: 'instrument', instrumentId: instrument, familyId })),
  ]
  for (const route of routes) {
    for (const orientation of ['landscape', 'portrait']) {
      const artwork = mapArtwork(route, orientation)
      if (!artwork?.tint) continue
      const { figure, tint } = artwork
      if (!/^#[\da-f]{6}$/i.test(tint.color) || !Number.isFinite(tint.strength) || tint.strength < 0 || tint.strength > 1) {
        throw Error('Invalid tint for ' + JSON.stringify(route))
      }
      const key = artworkTintKey(figure.src, tint)
      if (!jobs.has(key)) jobs.set(key, { name: basename(figure.src), tint, assets: illustrationAssets(figure.src), uses: [] })
      jobs.get(key).uses.push({ route, orientation })
    }
  }
} finally {
  await server.close()
}

const digest = value => createHash('sha256').update(value).digest('hex')
const encoding = { lossless: true, effort: 5 }
const recipe = 'orchestra-tint-v1'
async function describe(file) {
  const { size } = await stat(file)
  const { width, height } = await sharp(file).metadata()
  return { file: basename(file), width, height, bytes: size }
}

async function tintedPixels(input, tint, edge) {
  let image = sharp(input).autoOrient().toColourspace('srgb').ensureAlpha()
  if (edge) image = image.resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
  const matrix = tintCoefficients(tint.color, tint.strength)
  const { width, height, channels } = info
  if (channels !== 4) throw Error('Expected straight RGBA')
  let left = width, right = -1, top = height, bottom = -1
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i + 3] === 0) continue
      const r = data[i], g = data[i + 1], b = data[i + 2]
      for (let c = 0; c < 3; c++) {
        const [red, green, blue] = matrix[c]
        data[i + c] = Math.round(r * red + g * green + b * blue)
      }
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < 0) throw Error('Artwork is fully transparent')
  return {
    image: () => sharp(data, { raw: { width, height, channels } }),
    crop: { left, top, width: right - left + 1, height: bottom - top + 1 },
    frame: { width, height },
  }
}

async function writeVariant(directory, stem, label, input, tint, edge, trim) {
  const signature = digest(JSON.stringify([recipe, sharp.versions, digest(input), tintCoefficients(tint.color, tint.strength), edge, encoding]))
  const file = join(directory, `${stem}-${label}.${signature.slice(0, 20)}.webp`)
  const trimmed = file.replace(/\.webp$/, '-trim.webp')
  const prior = await describe(file).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  const cropInfo = trim ? await readFile(file + '.crop.json', 'utf8').then(JSON.parse).catch(error => {
    if (error.code !== 'ENOENT') throw error
  }) : undefined
  if (prior && !trim) return prior
  if (prior && cropInfo) {
    const stillExists = await stat(trimmed).then(() => true).catch(error => {
      if (error.code !== 'ENOENT') throw error
      return false
    })
    if (stillExists) return { ...prior, ...cropInfo }
  }
  const pixels = await tintedPixels(input, tint, edge)
  await pixels.image().webp(encoding).toFile(file + '.new')
  await rename(file + '.new', file)
  if (trim) {
    const { frame, crop } = pixels
    await pixels.image().extract(crop).webp(encoding).toFile(trimmed + '.new')
    await rename(trimmed + '.new', trimmed)
    const details = { frame, crop, trimmed: await describe(trimmed) }
    await writeFile(file + '.crop.json.new', JSON.stringify(details) + '\n')
    await rename(file + '.crop.json.new', file + '.crop.json')
    return { ...await describe(file), ...details }
  }
  return describe(file)
}

for (const directory of [matched, optimized]) await mkdir(directory, { recursive: true })
const matchedEntries = {}, optimizedEntries = {}
for (const [key, { name, tint, assets, uses }] of jobs) {
  const stem = basename(name, '.webp')
  const neutral = await readFile(join(source, name))
  const original = await writeVariant(matched, stem, 'large', neutral, tint)
  if (assets.original.dimensions && (original.width !== assets.original.dimensions.width || original.height !== assets.original.dimensions.height)) {
    throw Error(`Matched artwork changed the runtime dimensions for ${name}`)
  }
  let small
  if (assets.small) {
    const currentSmall = await readFile(join(source, basename(assets.small.url)))
    small = await writeVariant(matched, stem, 'small', currentSmall, tint)
    if (small.width !== assets.small.dimensions.width || small.height !== assets.small.dimensions.height) {
      throw Error(`Matched small artwork changed the runtime dimensions for ${name}`)
    }
  }
  matchedEntries[key] = { original, small, uses }
  const master = ['png', 'tif', 'tiff', 'webp'].map(ext => stem + '.' + ext).find(file => mastersList.has(file))
  const input = master ? await readFile(join(masters, master)) : neutral
  const masterSize = (await sharp(input).metadata()).autoOrient
  if (Math.abs(masterSize.width * original.height - masterSize.height * original.width) >
      Math.max(masterSize.width, masterSize.height, original.width, original.height)) {
    throw Error(`Normalized master aspect ratio differs for ${name}`)
  }
  optimizedEntries[key] = {
    original: await writeVariant(optimized, stem, 'large', input, tint, edges[0], true),
    small: await writeVariant(optimized, stem, 'small', input, tint, edges[1], true),
    source: master ?? name, uses,
  }
}
for (const [output, profile, entries] of [[matched, 'matched', matchedEntries], [optimized, 'optimized', optimizedEntries]]) {
  const path = join(output, 'manifest.json')
  await writeFile(path + '.new', JSON.stringify({ version: 1, profile, entries }, null, 2) + '\n')
  await rename(path + '.new', path)
}
console.log(`Prepared ${jobs.size} authored tint configurations across the matched and optimized profiles.`)
