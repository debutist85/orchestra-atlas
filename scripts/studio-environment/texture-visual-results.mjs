import { readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const output = 'reports/3d/textures/experiment-4-textures'
const policy = process.argv[2] ?? 'fixed'
const read = file => sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const matches = []
for (const phase of ['visual', 'mobile']) {
  const control = join(output, 'control-' + phase)
  const candidate = join(output, policy + '-' + phase)
  for (const file of (await readdir(control)).filter(file => file.endsWith('-visible.png'))) {
    const [before, after] = await Promise.all([read(join(control, file)), read(join(candidate, file))])
    if (before.info.width !== after.info.width || before.info.height !== after.info.height) {
      throw Error('Capture dimensions differ for ' + file)
    }
    const pixels = before.data.length / 3
    let changed = 0, aboveEight = 0, maxDifference = 0, sum = 0
    for (let i = 0; i < before.data.length; i += 3) {
      const difference = Math.max(
        Math.abs(before.data[i] - after.data[i]),
        Math.abs(before.data[i + 1] - after.data[i + 1]),
        Math.abs(before.data[i + 2] - after.data[i + 2]),
      )
      if (difference) changed++
      if (difference > 8) aboveEight++
      maxDifference = Math.max(maxDifference, difference)
      sum += difference
    }
    matches.push({ phase, file, pixels, changed, aboveEight, maxDifference, meanMaxChannelDifference: sum / pixels })
  }
}
await writeFile(join(output, 'visual-comparison.json'), JSON.stringify(matches, null, 2) + '\n')
console.table(matches)
