import { lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

const exists = path => lstatSync(path, { throwIfNoEntry: false }) !== undefined

// Stage the whole tree and any launcher beside it before swapping outputs.
export async function generate(target, overwrite, write, launcher) {
  const targets = launcher ? [target, launcher] : [target]
  const collision = targets.find(exists)
  if (collision && !overwrite) throw Error(collision + ' exists. Run again with --overwrite to replace it.')
  mkdirSync(dirname(target), { recursive: true })
  const temp = mkdtempSync(target + '.tmp-')
  const out = join(temp, 'output')
  const staged = [out, join(temp, 'launcher')]
  const backups = []
  const installed = []
  try {
    mkdirSync(out)
    await write(out, staged[1])
    for (const [i, path] of targets.entries()) {
      if (exists(path)) {
        if (!overwrite) throw Error(path + ' appeared during the build.')
        const backup = join(temp, 'old-' + i)
        renameSync(path, backup)
        backups.push([backup, path])
      }
      renameSync(staged[i], path)
      installed.push([path, staged[i]])
    }
  } catch (error) {
    for (const pair of installed) renameSync(...pair)
    for (const pair of backups) renameSync(...pair)
    rmSync(temp, { recursive: true, force: true })
    throw error
  }
  rmSync(temp, { recursive: true, force: true })
  console.log('Ready at ' + target)
}
