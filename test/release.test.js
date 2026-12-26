import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { collect } from '../tools/fetch-release.js'
import { generate } from '../tools/output.js'

const source = { run: '42', sha: 'abc', tag: 'v1.2.3' }
const hash = data => createHash('sha256').update(data).digest('hex')

function fixture(t) {
  t.mock.method(console, 'log', () => {})
  const out = mkdtempSync(join(tmpdir(), 'cart release '))
  t.after(() => rmSync(out, { recursive: true, force: true }))
  const files = ['Linux-x64.tar.gz', 'Linux-arm64.tar.gz', 'macOS-x64.dmg', 'macOS-arm64.dmg', 'Windows-x64.exe']
  const artifacts = files.map((_, id) => ({ id, name: 'desktop-' + id }))
  const run = { path: '.github/workflows/release.yml', head_sha: source.sha, status: 'completed', conclusion: 'success' }
  const release = { tag_name: source.tag, assets: [] }
  const started = []
  async function gh(command, path, ...args) {
    if (command === 'api') {
      switch (path) {
        case 'repos/{owner}/{repo}/actions/runs/42': return JSON.stringify(run)
        case 'repos/{owner}/{repo}/actions/runs/42/artifacts':
          return JSON.stringify({ artifacts: [...artifacts, { name: 'github-pages' }] })
        case 'repos/{owner}/{repo}/releases/tags/v1.2.3': return JSON.stringify(release)
        case 'repos/{owner}/{repo}/commits/refs/tags/v1.2.3': return source.sha
        default: assert.fail(path)
      }
    }
    const [id, flag, name, dirFlag, dir] = args
    assert.deepEqual([command, path, id, flag, dirFlag], ['run', 'download', '42', '--name', '--dir'])
    started.push(name)
    const file = 'ProteinCart-' + files[artifacts.find(item => item.name === name).id]
    for (const [filename, data] of [[file, name], [file + '.sha256', hash(name) + '  ' + file + '\n']]) {
      writeFileSync(join(dir, filename), data)
      release.assets.push({ name: filename, digest: 'sha256:' + hash(data), state: 'uploaded' })
    }
  }
  return { out, artifacts, run, release, started, gh }
}

test('Collect starts downloads before the run finishes and overlaps later arrivals', async t => {
  const { out, run, artifacts, started, gh } = fixture(t)
  run.status = 'in_progress'
  const later = artifacts.splice(2)
  let unblock
  const allStarted = new Promise(resolve => { unblock = resolve })
  await collect(out, source, async (...args) => {
    const result = await gh(...args)
    if (args[0] === 'run') {
      if (started.length === 5) unblock()
      await allStarted
    }
    return result
  }, async () => {
    assert.deepEqual(started, ['desktop-0', 'desktop-1'])
    artifacts.push(...later)
    run.status = 'completed'
  })
  assert.equal(started.length, 5)
  assert.equal(readdirSync(out).length, 10)
})

test('Collection rejects the wrong source, failed runs and missing artifacts', async t => {
  const { out, gh, run, artifacts, started } = fixture(t)
  await assert.rejects(collect(out, { ...source, sha: 'other' }, gh), /does not match/)
  run.conclusion = 'failure'
  await assert.rejects(collect(out, source, gh), /failure/)
  run.conclusion = 'success'
  artifacts.pop()
  await assert.rejects(collect(out, source, gh), /Expected five/)
  assert.deepEqual(started, [])
})

test('A check run replaces stale files without looking up a public release', async t => {
  const { out, gh } = fixture(t)
  writeFileSync(join(out, 'stale'), 'old')
  await generate(out, true, dir => collect(dir, { run: source.run, sha: source.sha }, (...args) => {
    if (args[0] === 'api') assert.ok(args[1].includes('/actions/runs/42'))
    return gh(...args)
  }))
  assert.equal(readdirSync(out).length, 10)
  assert.ok(!readdirSync(out).includes('stale'))
})

test('A corrupt package or published checksum preserves the previous output', async t => {
  const { out, gh, release } = fixture(t)
  const previous = join(out, 'previous')
  writeFileSync(previous, 'good')
  const fetch = client => generate(out, true, dir => collect(dir, source, client))
  await assert.rejects(fetch(async (...args) => {
    const result = await gh(...args)
    if (args[0] === 'run' && args[4] === 'desktop-0') writeFileSync(join(args[6], 'ProteinCart-Linux-x64.tar.gz'), 'bad')
    return result
  }), /Bad checksum/)
  release.assets.length = 0
  await assert.rejects(fetch((...args) => {
    if (args[1].includes('/releases/tags/')) release.assets[1].digest = 'wrong'
    return gh(...args)
  }), /mismatched release asset/)
  assert.deepEqual(readdirSync(out), ['previous'])
  assert.equal(readFileSync(previous, 'utf8'), 'good')
})
