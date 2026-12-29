import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import validator from 'gltf-validator'

const [input, output] = process.argv.slice(2)
if (!input || !output) throw Error('Usage: node validate-glb.mjs INPUT.glb REPORT.json')
const report = await validator.validateBytes(new Uint8Array(await readFile(input)), {
  uri: path.basename(input),
  maxIssues: 0,
  externalResourceFunction: async uri => {
    throw Error(`External resource access disabled: ${uri}`)
  },
})
await writeFile(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ validator: report.validatorVersion, issues: report.issues, extensions: report.info?.extensionsUsed }, null, 2))
if (report.issues.numErrors) process.exitCode = 1
