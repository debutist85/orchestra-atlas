import { spawnSync } from 'node:child_process'
import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('../..', import.meta.url))
const spec = JSON.parse(await readFile(new URL('./toolchain.json', import.meta.url), 'utf8'))
const command = (name, args) => spawnSync(name, args, { cwd: project, encoding: 'utf8', timeout: 15000 })
let failed = false
if (process.platform !== spec.platform || process.arch !== spec.architecture) {
  console.error(`Expected ${spec.platform}/${spec.architecture}, found ${process.platform}/${process.arch}`)
  failed = true
}
for (const tool of spec.tools) {
  const executable = path.resolve(project, tool.executable)
  try {
    await access(executable)
    const probe = tool.probe === 'node' ? process.execPath : tool.probe ? path.resolve(project, tool.probe) : executable
    const version = command(probe, tool.args)
    const observed = (version.stdout + '\n' + version.stderr).trim()
    if (version.status !== 0 || !observed.includes(tool.version)) {
      throw Error(`expected ${tool.version}, exit ${version.status}: ${observed.split('\n').slice(0, 3).join(' ')}`)
    }
    const architecture = command('/usr/bin/file', ['-Lb', tool.native ? executable : process.execPath])
    if (tool.native && !architecture.stdout.includes('arm64')) throw Error(architecture.stdout.trim())
    console.log(`OK  ${tool.name} ${tool.version} · ${executable}`)
  } catch (error) {
    console.error(`FAIL  ${tool.name} · ${error.message}`)
    failed = true
  }
}
process.exitCode = failed ? 1 : 0
