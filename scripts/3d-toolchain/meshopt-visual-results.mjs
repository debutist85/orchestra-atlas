import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const root = 'reports/3d/meshopt/experiment-5.1-meshopt'
const comparison = []
for (const name of ['landscape', 'rotated', 'zoomed', 'hotspot', 'keys', 'portrait', 'overview-canvas']) {
  const relative = ['portrait', 'overview-canvas'].includes(name)
    ? variant => join(variant + '-' + (name === 'portrait' ? 'portrait' : 'visual'), 'A-woodwinds-flute-1-visible.png')
    : variant => variant + '-' + name + '.png'
  const files = ['original','exact'].map(variant => join(root, relative(variant)))
  if (!files.every(existsSync)) continue
  const [a, b] = await Promise.all(files.map(file => sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })))
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) throw Error('Capture dimensions differ: ' + name)
  let changed = 0, aboveEight = 0, peak = 0, sum = 0
  for (let i = 0; i < a.data.length; i += 3) {
    const difference = Math.max(...[0, 1, 2].map(channel => Math.abs(a.data[i + channel] - b.data[i + channel])))
    if (difference) changed++
    if (difference > 8) aboveEight++
    peak = Math.max(peak, difference)
    sum += difference
  }
  comparison.push({ name, pixels: a.data.length / 3, changed, aboveEight, peak, meanDifference: sum / (a.data.length / 3) })
}
writeFileSync(join(root, 'visual-comparison.json'), JSON.stringify(comparison, null, 2) + '\n')
console.table(comparison)
