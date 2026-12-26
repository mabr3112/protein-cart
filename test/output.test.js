import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { generate } from '../tools/output.js'

test('Setup replaces stale files and rolls back both outputs on failure', async t => {
  const root = mkdtempSync(join(tmpdir(), 'cart setup '))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  const runtime = join(root, 'runtime')
  const launcher = join(root, 'launcher')
  const stale = join(runtime, 'stale')
  mkdirSync(runtime)
  writeFileSync(stale, 'previous')
  mkdirSync(launcher)
  const write = (dir, file) => {
    writeFileSync(join(dir, 'game'), 'new')
    writeFileSync(file, 'run')
  }
  await assert.rejects(generate(runtime, false, write, launcher), /--overwrite/)
  await assert.rejects(generate(runtime, true, () => { throw Error('build failed') }, launcher), /build failed/)
  await assert.rejects(generate(runtime, true, () => {}, launcher), { code: 'ENOENT' })
  assert.equal(readFileSync(stale, 'utf8'), 'previous')
  assert.ok(existsSync(launcher))
  await generate(runtime, true, write, launcher)
  assert.ok(!existsSync(stale))
  assert.equal(readFileSync(join(runtime, 'game'), 'utf8'), 'new')
  assert.equal(readFileSync(launcher, 'utf8'), 'run')
})
