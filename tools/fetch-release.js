// Collect the five native packages while one release run is still in progress.
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, mkdtempSync, readdirSync, readFileSync, renameSync, rmdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { generate } from './output.js'

const packages = [
  'ProteinCart-Linux-x64.tar.gz', 'ProteinCart-Linux-arm64.tar.gz',
  'ProteinCart-macOS-x64.dmg', 'ProteinCart-macOS-arm64.dmg', 'ProteinCart-Windows-x64.exe',
]
const execute = promisify(execFile)
const github = async (...args) => (await execute('gh', args)).stdout
const repo = 'repos/{owner}/{repo}/'

async function digest(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

export async function collect(out, { run, sha, tag }, gh = github, pause = sleep) {
  const api = async path => JSON.parse(await gh('api', repo + path))
  const path = 'actions/runs/' + run
  const pending = new Map()
  const verified = new Map()
  let failure

  async function download(name) {
    const dir = mkdtempSync(join(out, 'part-'))
    await gh('run', 'download', run, '--name', name, '--dir', dir)
    const files = readdirSync(dir)
    const file = packages.find(f => files.includes(f))
    if (!file || files.length !== 2 || !files.includes(file + '.sha256')) {
      throw Error('Unexpected files in ' + name)
    }
    const hash = await digest(join(dir, file))
    const checksum = join(dir, file + '.sha256')
    if (readFileSync(checksum, 'utf8') !== hash + '  ' + file + '\n') throw Error('Bad checksum for ' + file)
    const sidecar = await digest(checksum)
    if (verified.has(file)) throw Error('Duplicate package ' + file)
    verified.set(file, 'sha256:' + hash)
    verified.set(file + '.sha256', 'sha256:' + sidecar)
    for (const f of files) renameSync(join(dir, f), join(out, f))
    rmdirSync(dir)
    console.log('Verified ' + file)
  }

  // Keep polling while earlier downloads are running. Settle them before
  // generate() removes the staging directory, even if a job fails.
  try {
    while (!failure) {
      const info = await api(path)
      if (info.path !== '.github/workflows/release.yml' || info.head_sha !== sha) {
        throw Error('Run ' + run + ' does not match release.yml at ' + sha)
      }
      const done = info.status === 'completed'
      if (done && info.conclusion !== 'success') throw Error('Release run ended with ' + info.conclusion)
      const { artifacts } = await api(path + '/artifacts')
      const desktop = artifacts.filter(item => item.name.startsWith('desktop-'))
      if (desktop.length > packages.length || (done && desktop.length !== packages.length)) {
        throw Error('Expected five desktop artifacts, found ' + desktop.length)
      }
      for (const { id, name, expired } of desktop) {
        if (expired) throw Error('Expired artifact ' + name)
        if (pending.has(name)) {
          if (pending.get(name).id !== id) throw Error('Artifact replaced during download: ' + name)
          continue
        }
        const job = download(name).catch(error => { failure = error })
        pending.set(name, { id, job })
      }
      if (done) break
      await pause(10000)
    }
  } finally {
    await Promise.all([...pending.values()].map(item => item.job))
  }
  if (failure) throw failure
  for (const file of packages) if (!verified.has(file)) throw Error('Missing ' + file)
  if (!tag) return

  const release = await api('releases/tags/' + tag)
  const commit = await gh('api', repo + 'commits/refs/tags/' + tag, '-H', 'Accept: application/vnd.github.sha')
  if (release.tag_name !== tag || release.draft || release.prerelease || commit.trim() !== sha) {
    throw Error('Expected a published release for ' + tag + ' at ' + sha)
  }
  for (const { name, state, digest } of release.assets) {
    if (state !== 'uploaded' || !verified.has(name) || verified.get(name) !== digest) {
      throw Error('Unexpected or mismatched release asset ' + name)
    }
    verified.delete(name)
  }
  if (verified.size) throw Error('Missing release assets: ' + [...verified.keys()].join(', '))
  console.log('All published files match ' + tag)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values: { run, published, overwrite } } = parseArgs({ options: {
    run: { type: 'string' }, published: { type: 'boolean' }, overwrite: { type: 'boolean' },
  } })
  if (!/^[1-9]\d*$/.test(run)) throw Error('Use --run ID [--published] [--overwrite]')
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  const tag = published ? 'v' + JSON.parse(readFileSync('package.json', 'utf8')).version : undefined
  if (tag && !/^v\d+\.\d+\.\d+$/.test(tag)) throw Error('Invalid release version ' + tag)
  const target = tag ? resolve('dist/releases', tag) : resolve('dist/checks', run)
  await generate(target, overwrite, out => collect(out, { run, sha, tag }))
}
