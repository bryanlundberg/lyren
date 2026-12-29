import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = mkdtempSync('.work/core-js-')
after(() => rmSync(dir, { recursive: true, force: true }))
writeFileSync(dir + '/package.json', '{"type":"module"}\n')
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const fixtures = 'tests/compiler/wasm/core/'
const build = (name, src, ...flags) => spawnSync(lyr,
  ['build', '--dialect', 'full', '--wasm-core', ...flags, src,
    '--out', dir + '/' + name + '.wasm'], { encoding: 'utf8' })

async function library(name, src, ...flags) {
  const result = build(name, src, '--js', ...flags)
  assert.equal(result.status, 0, result.stderr)
  const stem = dir + '/' + name
  const { instantiate } = await import(pathToFileURL(stem + '.js'))
  const wasm = readFileSync(stem + '.wasm')
  return instantiate({ wasm })
}

test('the module hides raw exports and copies slices into the buffer', async () => {
  const src = fixtures + 'step.lyr'
  const api = await library('step', src, '--host-buffer', '12')
  const raw = build('bare', src, '--host-buffer', '12')
  assert.equal(raw.status, 0, raw.stderr)
  assert.deepEqual(readFileSync(dir + '/step.wasm'), readFileSync(dir + '/bare.wasm'))
  assert.equal(existsSync(dir + '/step.abi.json'), false)
  assert.deepEqual(Object.keys(api).sort(), ['advance', 'count', 'first'])
  assert.deepEqual(api.advance(0.125, 0.5), [1, 0.625])
  assert.equal(api.first(new Uint32Array([12, 0xffffffff]).subarray(1)), 0xffffffff)
  assert.equal(api.first([]), 0)
  assert.equal(api.count([1, 2, 3]), 3)
  assert.throws(() => api.first([1, 2, 3, 4]), RangeError)
  assert.throws(() => api.first([-1]), RangeError)
  assert.throws(() => api.first({ length: -1 }), RangeError)
  assert.throws(() => api.first({ length: 1, get 0() { return api.count([]) } }),
    /reenter/)
  assert.throws(() => api.advance(1), TypeError)
  assert.equal(api.first([23]), 23)
})

test('success and each active failure recover source fields', async () => {
  const api = await library('fields', fixtures + 'fields.lyr', '--abi')
  assert.equal(existsSync(dir + '/fields.abi.json'), true)
  assert.deepEqual(api.pure(1.25), [1.25, 7])
  assert.deepEqual(api.sample(new Float64Array([1.25])), { ok: true, value: [1.25, 7] })
  assert.deepEqual(api.sample([]), { ok: false, error: { type: 'bounds' } })
  assert.deepEqual(api.choice([1.25], 0), { ok: true, value: [1.25, 11, 3.5] })
  assert.deepEqual(api.choice([], 9), { ok: false, error: { type: 'u32', value: 42 } })
  const cell = { mark: 4, price: 55.5, id: 0xffffffff }
  assert.deepEqual(api.read([cell, cell], 1), { ok: true, value: cell })
  assert.throws(() => api.read([{ ...cell, mark: 256 }], 0), RangeError)
})

test('the loader checks both code and source layout before instantiation', async () => {
  const src = dir + '/order.lyr'
  const variants = [
    ['left', 'f64, u32', 'xs[0], 7', [1.25, 7]],
    ['right', 'u32, f64', '7, xs[0]', [7, 1.25]],
    ['other', 'f64, u32', 'xs[0], 8', [1.25, 8]],
  ]
  for (const [name, pair, body, value] of variants) {
    writeFileSync(src, `let env.core.(num.(f64, u32), array.(slice), effect.(fail), failure.(bounds))

let {pub} sample : slice f64 -> (${pair}) / fail bounds :=
  | xs -> (${body})
`)
    const app = await library(name, src, '--abi')
    assert.deepEqual(app.sample([1.25]), { ok: true, value })
  }
  const stem = dir + '/left'
  const { instantiate } = await import(pathToFileURL(stem + '.js'))
  for (const name of ['right', 'other']) {
    const wasm = readFileSync(dir + '/' + name + '.wasm')
    await assert.rejects(instantiate({ wasm }), /build/i)
  }
  const bytes = readFileSync(stem + '.wasm')
  const sections = WebAssembly.Module.customSections(new WebAssembly.Module(bytes),
    'lyren.build')
  assert.equal(sections.length, 1)
  const { buildId } = JSON.parse(readFileSync(stem + '.abi.json'))
  assert.match(buildId, /^[a-f0-9]{16}$/)
  assert.equal(Buffer.from(sections[0]).toString(), buildId)
  assert.ok(readFileSync(stem + '.d.ts', 'utf8').includes(buildId))
  const empty = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0)
  await assert.rejects(instantiate({ wasm: empty }), /build/i)
  const section = Buffer.from('\x00\x1c\x0blyren.build' + buildId)
  const duplicate = Buffer.concat([bytes, section])
  await assert.rejects(instantiate({ wasm: duplicate }), /build/i)
})

test('aligned slices, named failures and a log callback', async () => {
  const src = dir + '/extra.lyr'
  writeFileSync(src, `let env.core.(num.(u8, f64), array.(slice))
let env.core.(effect.(fail, log), failure.(bounds))

let {pub} sample : slice u8 -> slice f64 -> (u8, f64) / fail bounds :=
  | xs ys -> (xs[0], ys[0])

let {pub} problem := (code : u8, n : f64)

let {pub} reject : problem -> u8 / fail problem :=
  | p -> fail p

let {pub} record := | () -> log "start"
`)
  const built = build('extra', src, '--host-buffer', '17', '--js')
  assert.equal(built.status, 0, built.stderr)
  const { instantiate } = await import(pathToFileURL(dir + '/extra.js'))
  const wasm = readFileSync(dir + '/extra.wasm')
  const bytes = []
  const api = await instantiate({ wasm, write: byte => bytes.push(byte) })
  api.record()
  assert.equal(Buffer.from(bytes).toString(), 'start\n')
  assert.deepEqual(api.sample([7], [0.25]), { ok: true, value: [7, 0.25] })
  assert.throws(() => api.sample(new Uint8Array(9), [0.25]), RangeError)
  assert.deepEqual(api.sample(new Uint8Array(17), []),
    { ok: false, error: { type: 'bounds' } })
  const value = { code: 255, n: 1.25 }
  assert.deepEqual(api.reject(value), { ok: false, error: { type: 'problem', value } })
})

test('JS and TypeScript agree on records, bigint, unit and failures', async () => {
  const src = dir + '/echo.lyr'
  writeFileSync(src, `let env.core.(num.(u64, i8), bool.(bool))

let {pub} point := (visible : bool, xy : (u64, i8))

let {pub} echo : point -> point :=
  | p -> p

let {pub} empty : () -> () :=
  | () -> ()
`)
  const api = await library('echo', src)
  const p = { visible: true, xy: [0xffffffffffffffffn, -12] }
  assert.deepEqual(api.echo(p), p)
  assert.equal(api.empty(), undefined)
  assert.throws(() => api.echo({ ...p, visible: 1 }), TypeError)
  assert.throws(() => api.echo({ ...p, xy: [1, -12] }), TypeError)
  assert.throws(() => api.echo({ ...p, xy: [1n, -129] }), RangeError)
  await library('typed', fixtures + 'fields.lyr')
  const host = dir + '/host.mts'
  writeFileSync(host, `import { instantiate } from './echo.js'
import { instantiate as fields } from './typed.js'

const api = await instantiate()
const p = api.echo({ visible: true, xy: [5n, -1] })
const x: bigint = p.xy[0]
api.empty()
// @ts-expect-error A u64 input requires bigint.
api.echo({ visible: false, xy: [5, 1] })
// @ts-expect-error Applications do not see the guest heap.
api.memory
const core = await fields({ wasm: new Uint8Array() })
const result = core.choice(new Float64Array([2]), 0)
if (result.ok) {
  const tuple: [number, number, number] = result.value
} else if (result.error.type === 'u32') {
  const code: number = result.error.value
} else {
  const bounds: 'bounds' = result.error.type
}
// @ts-expect-error No result payload before narrowing.
result.value
// @ts-expect-error A slice is one argument.
core.sample(0, 1)
`)
  const types = readFileSync(dir + '/typed.d.ts', 'utf8')
  assert.doesNotMatch(types, /CoreExports|tagColumn|host_buffer/)
  execFileSync('tsc', ['--strict', '--noEmit', '--module', 'nodenext',
    '--target', 'es2022', host], { stdio: 'inherit' })
})

test('unsupported shapes and collisions preserve previous outputs', () => {
  const src = fixtures + 'step.lyr'
  const stem = dir + '/old'
  for (const ext of ['.wasm', '.js', '.d.ts']) writeFileSync(stem + ext, 'old')
  for (const flags of [['--types', '--js'], ['--js', '--types'], ['--js', '--js']]) {
    assert.equal(build('old', src, ...flags).status, 1)
  }
  const unsupported = build('old', fixtures + 'calls.lyr', '--js')
  assert.equal(unsupported.status, 2, unsupported.stderr)
  assert.match(unsupported.stderr, /N38/)
  const raw = dir + '/raw.lyr'
  const signatures = ['then : u32', 'nested : ref (ref u32)', 'edit : mut (slice u32)']
  for (const signature of signatures) {
    writeFileSync(raw, `let env.core.(num.(u32), mem.(mut, ref), array.(slice))

let {pub} ${signature} -> u32 := | _ -> 42
`)
    const plain = build('raw', raw)
    assert.equal(plain.status, 0, plain.stderr)
    const js = build('old', raw, '--js')
    assert.equal(js.status, 2, signature)
    assert.match(js.stderr, /N38/)
  }
  for (const ext of ['.wasm', '.js', '.d.ts']) {
    assert.equal(readFileSync(stem + ext, 'utf8'), 'old')
  }
  writeFileSync(stem + '.js', readFileSync(src))
  assert.equal(build('old', src, '--js').status, 1)
  assert.deepEqual(readFileSync(stem + '.js'), readFileSync(src))
  assert.equal(readFileSync(stem + '.wasm', 'utf8'), 'old')
})
