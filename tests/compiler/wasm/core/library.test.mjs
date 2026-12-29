import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { resolve } from 'node:path'

const dir = mkdtempSync('.work/core-wasm-')
after(() => rmSync(dir, { recursive: true, force: true }))
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const step = 'tests/compiler/wasm/core/step.lyr'
const build = (...args) => spawnSync(lyr, ['build', '--dialect', 'full', ...args],
  { encoding: 'utf8' })

test('a core library needs no main or host imports and reuses a slice', () => {
  const path = dir + '/step.wasm'
  const result = build('--wasm-core', step, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(existsSync(dir + '/step.d.ts'), false)
  const typed = build('--wasm-core', '--types', step, '--out', dir + '/typed.wasm')
  assert.equal(typed.status, 0, typed.stderr)
  assert.deepEqual(readFileSync(dir + '/typed.wasm'), readFileSync(path))
  assert.match(readFileSync(dir + '/typed.d.ts', 'utf8'), /\[number, number\]/)
  const module = new WebAssembly.Module(readFileSync(path))
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  const { exports } = new WebAssembly.Instance(module)
  assert.deepEqual(Object.keys(exports).sort(), ['advance', 'count', 'first', 'memory'])
  const { advance, count, first, memory } = exports
  const base = memory.buffer.byteLength - 1024 * 1024
  const xs = new Uint32Array(memory.buffer, base, 3)
  xs.set([15, 25, 35])
  let x = 0.125
  for (let i = 0; i < 1000; i++) {
    const [ticks, next] = advance(x, 0.5)
    assert.equal(ticks, 1)
    x = next
  }
  assert.equal(x, 500.125)
  assert.equal(count(xs.byteOffset, xs.length), 3)
  assert.equal(first(xs.byteOffset + 4, 2), 25)
  xs[1] = 73
  assert.equal(first(xs.byteOffset + 4, 2), 73)
  assert.equal(first(xs.byteOffset, 0), 0)
  const end = new Uint32Array(memory.buffer, memory.buffer.byteLength - 4)
  end[0] = 0xffffffff
  assert.equal(first(end.byteOffset, 1) >>> 0, end[0])
})

test('a core library sends log bytes to env.write', () => {
  const src = dir + '/logger.lyr'
  const path = dir + '/logger.wasm'
  writeFileSync(src, `let env.core.effect.(log)

let {pub} record := | () -> log "start"
`)
  const result = build('--wasm-core', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const module = new WebAssembly.Module(readFileSync(path))
  const bytes = []
  const { exports } = new WebAssembly.Instance(module, {
    env: { write: byte => bytes.push(byte) },
  })
  exports.record()
  assert.equal(Buffer.from(bytes).toString(), 'start\n')
})

test('a full project can build a library at its default output path', () => {
  const project = mkdtempSync(dir + '/full-')
  writeFileSync(project + '/.config.lyr', readFileSync('tests/next/.config.lyr'))
  writeFileSync(project + '/step.lyr', readFileSync(step))
  const result = spawnSync(lyr, ['build', '--wasm-core', '--types', 'step.lyr'],
    { cwd: project, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const path = project + '/.work/next/step'
  assert.ok(WebAssembly.validate(readFileSync(path + '.wasm')))
  assert.match(readFileSync(path + '.d.ts', 'utf8'), /export type CoreExports/)
})

test('guest storage stays clear of the entire host buffer across calls', () => {
  const src = dir + '/work.lyr'
  const path = dir + '/work.wasm'
  writeFileSync(src, `let env.core.(array.(array, slice), num.(u32))

let first : slice u32 -> u32 :=
  | xs when 0 < slice.len xs -> xs[0]
  | _                        -> 0

let {pub} local : u32 -> u32 :=
  | n -> (
    let a : array u32 2 := [n, 9];
    first a[0..2]
  )
`)
  const result = build('--wasm-core', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path)))
  const { local, memory } = exports
  const data = new Uint8Array(memory.buffer, memory.buffer.byteLength - 1024 * 1024)
  data.fill(0xab)
  for (let i = 0; i < 100; i++) assert.equal(local(i), i)
  assert.ok(data.every(byte => byte === 0xab))
})

test('the generated declarations describe multi-value, i64 and unit results', () => {
  const src = dir + '/numbers.lyr'
  const path = dir + '/numbers.wasm'
  writeFileSync(src, `let env.core.num.(f32, u64)

let {pub} mix : u64 -> f32 -> (f32, u64) :=
  | x y -> (y, x + 1)

let {pub} empty : () -> () :=
  | () -> ()
`)
  const result = build('--wasm-core', '--types', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path)))
  assert.deepEqual(exports.mix(1n << 54n, 0.1), [Math.fround(0.1), (1n << 54n) + 1n])
  assert.equal(exports.empty(), undefined)
  const host = dir + '/numbers.mts'
  writeFileSync(host, `import type { CoreExports } from './numbers.d.ts'
declare const instance: WebAssembly.Instance
const core = instance.exports as CoreExports
const memory: WebAssembly.Memory = core.memory
const result: [number, bigint] = core.mix(4n, 0.5)
const unit: void = core.empty()
// @ts-expect-error An i64 takes a bigint.
core.mix(4, 0.5)
// @ts-expect-error The return value is synchronous.
const asyncResult: Promise<void> = core.empty()
`)
  execFileSync('tsc', [
    '--strict', '--noEmit', '--module', 'nodenext', '--target', 'es2022', host,
  ], { stdio: 'inherit' })
})

test('core libraries expose only public functions and reserve memory for the host', () => {
  const src = dir + '/tiny.lyr'
  const path = dir + '/tiny.wasm'
  writeFileSync(src, `let env.core.num.(u32)

let {pub} increment : u32 -> u32 :=
  | n -> n + 1

let main := | () -> ()
`)
  const result = build('--wasm-core', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path)))
  assert.deepEqual(Object.keys(exports).sort(), ['increment', 'memory'])
  assert.equal(exports.increment(41), 42)
  assert.ok(exports.memory.buffer.byteLength >= 1024 * 1024)
  const previous = readFileSync(path)
  for (const [source, reason] of [
    ['let main := | () -> ()', /export/],
    ['let {pub} memory := | () -> ()', /memory/],
  ]) {
    writeFileSync(src, source + '\n')
    const failure = build('--wasm-core', src, '--out', path)
    assert.equal(failure.status, 2, failure.stderr)
    assert.match(failure.stderr, /N38/)
    assert.match(failure.stderr, reason)
    assert.deepEqual(readFileSync(path), previous)
  }
})

test('a core build rejects poll options and protects its outputs', () => {
  const path = dir + '/invalid.wasm'
  for (const flags of [['--wasm-core', '--js'], ['--wasm-core', '--workers'],
    ['--memory', '16', '--wasm-core'], ['--stack', '64', '--wasm-core']]) {
    const result = build(...flags, step, '--out', path)
    assert.equal(result.status, 1, result.stderr)
    assert.equal(existsSync(path), false)
  }
  const invalid = build('--wasm-core', '--types', step, '--out', dir + '/invalid.js')
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /NAME\.wasm/)
  const types = dir + '/invalid.d.ts'
  writeFileSync(types, readFileSync(step))
  const result = build('--wasm-core', '--types', step, '--out', path)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /source file/)
  assert.deepEqual(readFileSync(types), readFileSync(step))
  assert.equal(existsSync(path), false)
})
