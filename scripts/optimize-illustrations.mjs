import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'

const { values } = parseArgs({ options: {
  source: { type: 'string', default: 'public/images/instruments' },
  masters: { type: 'string' },
  output: { type: 'string' },
  'inventory-output': { type: 'string' },
  'small-edge': { type: 'string', default: '768' },
  'large-edge': { type: 'string', default: '1920' },
  quality: { type: 'string', default: '78' },
} })
const source = resolve(values.source)
if (!values.output) throw new Error('Provide --output for the local optimization experiment')
const output = resolve(values.output)
const masters = values.masters && resolve(values.masters)
if (source === output || masters === output) throw new Error('Choose an output directory separate from the sources')
const [smallEdge, largeEdge, quality] = [values['small-edge'], values['large-edge'], values.quality].map(Number)
if (![smallEdge, largeEdge, quality].every(Number.isInteger) || smallEdge < 1 || largeEdge < smallEdge || quality < 1 || quality > 100) {
  throw new Error('Supply valid edge sizes and a WebP quality from 1 to 100')
}
const masterFiles = masters ? await readdir(masters) : []
const files = (await readdir(source)).filter(name => /^[a-z-]+\.webp$/.test(name) && !name.endsWith('-sm.webp')).sort()
if (!files.length) throw new Error('No original WebP illustrations found in the source directory')
await mkdir(output, { recursive: true })

async function describe(buffer) {
  const { width, height, hasAlpha } = await sharp(buffer).metadata()
  if (!width || !height) throw new Error('Illustration has no dimensions')
  return { width, height, bytes: buffer.length, alpha: Boolean(hasAlpha), decodedBytes: width * height * 4 }
}

const inventory = {}
const report = []
for (const name of files) {
  const stem = name.slice(0, -5)
  const original = await readFile(join(source, name))
  const small = await readFile(join(source, stem + '-sm.webp')).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  const originalInfo = await describe(original)
  const smallInfo = small && await describe(small)
  const master = ['png', 'tif', 'tiff'].map(ext => stem + '.' + ext).find(file => masterFiles.includes(file))
  const input = master ? await readFile(join(masters, master)) : original
  const masterInfo = await describe(input)
  if (Math.abs(masterInfo.width * originalInfo.height - masterInfo.height * originalInfo.width) >
      Math.max(masterInfo.width, masterInfo.height, originalInfo.width, originalInfo.height)) {
    throw new Error(`Master aspect ratio differs from the original for ${name}`)
  }
  const variants = []
  for (const [label, edge] of [['small', smallEdge], ['large', largeEdge]]) {
    const data = await sharp(input).resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality, alphaQuality: 100, effort: 5 }).toBuffer()
    const info = await describe(data)
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
    const file = `${stem}-${label}.${hash}.webp`
    await writeFile(join(output, file), data)
    variants.push({ label, file, ...info, savingsPercent: +(100 * (1 - info.bytes / originalInfo.bytes)).toFixed(1) })
  }
  const entry = { width: originalInfo.width, height: originalInfo.height, bytes: originalInfo.bytes }
  if (smallInfo && smallInfo.width < originalInfo.width && smallInfo.bytes <= originalInfo.bytes * .85 &&
      Math.abs(smallInfo.width * originalInfo.height - smallInfo.height * originalInfo.width) <= Math.max(originalInfo.width, originalInfo.height)) {
    entry.small = { width: smallInfo.width, height: smallInfo.height, bytes: smallInfo.bytes }
  }
  inventory[name] = entry
  report.push({ file: name, source: master ?? name, original: originalInfo,
    existingSmall: smallInfo && { ...smallInfo, savingsPercent: +(100 * (1 - smallInfo.bytes / originalInfo.bytes)).toFixed(1) },
    optimized: variants })
}
await writeFile(join(output, 'report.json'), JSON.stringify({ smallEdge, largeEdge, quality, illustrations: report }, null, 2) + '\n')
if (values['inventory-output']) await writeFile(resolve(values['inventory-output']), JSON.stringify(inventory, null, 2) + '\n')
console.log(`Compared ${files.length} illustrations. Report: ${join(output, 'report.json')}`)
