import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync,
  writeFileSync,
} from 'node:fs'
import { after, test } from 'node:test'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'

const dir = mkdtempSync('.work/test-poll-')
after(() => rmSync(dir, { recursive: true, force: true }))
const lyr = process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim()
const timer = 'tests/compiler/wasm/poll/timer.lyr'
const values = 'tests/compiler/placement/values'
const file = name => `${dir}/${name}`
const bytes = name => readFileSync(file(name + '.wasm'))

function build(source, name, option, refused, workers = false) {
  const args = ['build', '--dialect', 'full', '--wasm-poll']
  if (workers) args.push('--workers')
  if (option) args.push(option)
  args.push(source, '--out', file(name + '.wasm'))
  const { status, stderr } = spawnSync(lyr, args, { encoding: 'utf8' })
  assert.equal(status, refused ? 1 : 0, stderr)
  if (refused) assert.match(stderr, refused)
  assert.equal(existsSync(file(name + '.wasm')), !refused)
  assert.equal(existsSync(file(name + '.js')), !refused && option === '--js')
  assert.equal(existsSync(file(name + '.worker.js')), !refused && workers && option === '--js')
  assert.equal(existsSync(file(name + '.d.ts')), !refused && !!option)
}

writeFileSync(file('package.json'), '{"type":"module"}\n')
build(timer, 'app', '--js')
const { run } = await import(pathToFileURL(file('app.js')))

test('all hosts get the same bytes and only the requested bindings', () => {
  build(timer, 'bare')
  build(timer, 'raw', '--types')
  assert.deepEqual(bytes('bare'), bytes('app'))
  assert.deepEqual(bytes('raw'), bytes('bare'))
  const mod = new WebAssembly.Module(bytes('raw'))
  assert.deepEqual(WebAssembly.Module.imports(mod), [
    { module: 'env', name: 'wait', kind: 'function' },
    { module: 'env', name: 'write', kind: 'function' },
  ])
  assert.deepEqual(WebAssembly.Module.exports(mod), [{ name: 'poll', kind: 'function' }])
})

test('JS waits for the Promise, propagates rejection and starts fresh', async () => {
  const wasm = bytes('app')
  const gate = Promise.withResolvers()
  const started = Promise.withResolvers()
  let done = false
  const pending = run({ wasm, wait(s, ns) {
    started.resolve([s, ns])
    return gate.promise
  } }).finally(() => { done = true })
  assert.deepEqual(await started.promise, [0, 1_000_000])
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(done, false)
  gate.resolve()
  assert.equal(await pending, 'value 42\n')
  const reason = new Error('cancelled')
  await assert.rejects(run({ wasm, wait: () => Promise.reject(reason) }), e => e === reason)
  assert.equal(await run({ wasm }), 'value 42\n')
})

test('manual host resumes once per deadline, with no wait for the race loser', () => {
  build(values + '/turn_times.lyr', 'tasks')
  const output = [], delays = []
  const mod = new WebAssembly.Module(bytes('tasks'))
  let ticket = 0
  const { poll } = new WebAssembly.Instance(mod, { env: {
    wait(s, ns) {
      delays.push([s, ns])
      assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
    },
    write(byte) { output.push(byte) },
  } }).exports
  assert.throws(() => poll(1), WebAssembly.RuntimeError)
  for (const ns of [50_000, 50_000, 100_000, 20_000, 80_000]) {
    const old = ticket
    ticket = poll(ticket)
    assert.ok(ticket > 0)
    assert.deepEqual(delays.splice(0), [[0, ns]])
    assert.throws(() => poll(old), WebAssembly.RuntimeError)
  }
  assert.equal(poll(ticket), 0)
  assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
  assert.deepEqual(delays, [])
  assert.equal(Buffer.from(output).toString(),
    'log d\nlog b\nlog c\nlog fast\nlog body\nlog a\nvalue 670\n')
})

test('relative intervals cross seconds, ready futures need no host turn', async () => {
  const source = readFileSync(timer, 'utf8')
  writeFileSync(file('two.lyr'),
    source.replace('pass_time 0 1000000', 'pass_time 0 900000000; pass_time 1 200000000'))
  build(file('two.lyr'), 'two')
  const delays = []
  const wait = (s, ns) => { delays.push([s, ns]) }
  assert.equal(await run({ wasm: bytes('two'), wait }), 'value 42\n')
  assert.deepEqual(delays, [[0, 900_000_000], [1, 200_000_000]])
  build(values + '/future_join.lyr', 'ready')
  assert.equal(await run({ wasm: bytes('ready'), wait: assert.fail }), 'value 7\n')
})

test('guest failure is terminal and rejects the JS promise', async () => {
  build(values + '/turn_refused.lyr', 'failure')
  const wasm = bytes('failure')
  const env = { wait: assert.fail, write() {} }
  const { instance } = await WebAssembly.instantiate(wasm, { env })
  assert.equal(instance.exports.poll(0), -1)
  assert.throws(() => instance.exports.poll(0), WebAssembly.RuntimeError)
  await assert.rejects(run({ wasm }), { message: 'log a\nfail oom' })
})

test('a typed failure reaches the host with its payload', async () => {
  build(values + '/stored_failure.lyr', 'typed-failure')
  await assert.rejects(run({ wasm: bytes('typed-failure') }), { message: 'fail 8' })
})

test('a module holds only what its program needs', () => {
  writeFileSync(file('nothing.lyr'), 'let main := | () -> ()\n')
  build(file('nothing.lyr'), 'nothing')
  const mod = new WebAssembly.Module(bytes('nothing'))
  assert.deepEqual(WebAssembly.Module.imports(mod), [
    { module: 'env', name: 'write', kind: 'function' },
  ])
  // They take 311 and 2,577 bytes on 2026-12-28, so a part that comes back shows.
  assert.ok(bytes('nothing').length < 400, `${bytes('nothing').length} bytes`)
  assert.ok(bytes('app').length < 3000, `${bytes('app').length} bytes`)
})

test('no number but the last answer gives a turn', () => {
  const mod = new WebAssembly.Module(bytes('app'))
  const env = { wait() {}, write() {} }
  for (const wrong of [1, 2, -1, -2147483648]) {
    const { poll } = new WebAssembly.Instance(mod, { env }).exports
    assert.throws(() => poll(wrong), WebAssembly.RuntimeError)
    const ticket = poll(0)
    assert.equal(ticket, 1)
    for (const other of [0, 2, -1]) assert.throws(() => poll(other), WebAssembly.RuntimeError)
    assert.equal(poll(ticket), 0)
    for (const late of [0, 1, 2, -1]) assert.throws(() => poll(late), WebAssembly.RuntimeError)
  }
})

test('a trap is the end of an instance', async () => {
  writeFileSync(file('deep.lyr'), `let env.core.num.(u32)

let down : u32 -> u32 :=
  | n -> match n with
    | 0 -> 0
    | _ -> 1 + down (n - 1)

let main :=
  | () -> down 100000000
`)
  build(file('deep.lyr'), 'deep')
  const env = { wait: assert.fail, write() {} }
  const { instance } = await WebAssembly.instantiate(bytes('deep'), { env })
  assert.throws(() => instance.exports.poll(0), RangeError)
  assert.throws(() => instance.exports.poll(0), WebAssembly.RuntimeError)
})

// The replay of tests/compiler/placement runs the same programs natively. Its answers also
// tell what happened to each slot, which only a test shows.
test('tasks take the turns that they take in a test', async () => {
  const names = readdirSync(values).filter(name => /^turn_.*\.out$/.test(name))
  assert.ok(names.includes('turn_loop.out'))
  for (const name of names) {
    const base = name.slice(0, -4)
    const seen = readFileSync(`${values}/${name}`, 'utf8').split('\n')
      .filter(line => /^(log|value|fail) /.test(line)).join('\n')
    build(`${values}/${base}.lyr`, base)
    const ran = run({ wasm: bytes(base), wait() {} })
    if (/^fail /m.test(seen)) await assert.rejects(ran, { message: seen }, base)
    else assert.equal(await ran, seen + '\n', base)
  }
})

test('a unit that Coda refuses gets the machine of a test', async () => {
  const tools = file('tools')
  cpSync(dirname(realpathSync(lyr)), tools, { recursive: true })
  rmSync(tools + '/compile_wasi')
  writeFileSync(tools + '/compile_wasi',
    '#!/bin/sh\ncat > /dev/null\necho unsupported size\nexit 1\n', { mode: 0o755 })
  // Another source, for the cache does not know the tool by its bytes.
  writeFileSync(file('refused.lyr'), readFileSync(timer, 'utf8') + '// refused\n')
  const { status, stderr } = spawnSync(resolve(tools, 'lyr'), [
    'build', '--dialect', 'full', '--wasm-poll', file('refused.lyr'),
    '--out', file('refused.wasm'),
  ], { encoding: 'utf8' })
  assert.equal(status, 0, stderr)
  assert.ok(bytes('refused').length > 20 * bytes('app').length)
  assert.equal(await run({ wasm: bytes('refused') }), 'value 42\n')
})

test('invalid input and host I/O produce no artifacts', () => {
  writeFileSync(file('bad.lyr'), 'let main := | () -> unknown_name\n')
  build(file('bad.lyr'), 'bad', '--js', /unknown_name/)
  build('tests/next/host/spoiled.lyr', 'host', '--js', /external I\/O/)
})

test('installed driver resolves imports and reuses Wasm across binding modes', async () => {
  const invoke = (...args) => spawnSync(lyr, ['build', '--wasm-poll', ...args], {
    cwd: dir, encoding: 'utf8',
  })
  writeFileSync(file('.config.lyr'), `let env.std.build.(full, package)

let {pub} project := package (dialect := full,)
`)
  writeFileSync(file('main.lyr'), `let env.core.(num.(u32), task.(async, future))
let env.step.(step)

let main :=
  | () -> (future (pass_time 0 1000000; step (u32 41))).await

let pass_time : u32 -> u32 -> () / async
`)
  const step = n => writeFileSync(file('step.lyr'), `let env.core.num.(u32)

let {pub} step : u32 -> u32 :=
  | n -> n + ${n}
`)
  const base = '.work/next/main'
  step(1)
  const cold = invoke('main.lyr')
  assert.equal(cold.status, 0, cold.stderr)
  assert.match(cold.stderr, /Built/)
  assert.equal(existsSync(file(base + '.js')), false)
  const first = bytes(base)
  assert.equal(await run({ wasm: first }), 'value 42\n')
  const warm = invoke('--js', 'step.lyr', 'main.lyr')
  assert.equal(warm.status, 0, warm.stderr)
  assert.match(warm.stderr, /Reused/)
  assert.deepEqual(bytes(base), first)
  assert.deepEqual(readFileSync(file(base + '.js')), readFileSync(file('app.js')))
  assert.deepEqual(readFileSync(file(base + '.d.ts')), readFileSync(file('app.d.ts')))

  step(2)
  const changed = invoke('--js', 'main.lyr')
  assert.equal(changed.status, 0, changed.stderr)
  assert.match(changed.stderr, /Built/)
  const lastGood = bytes(base)
  assert.equal(await run({ wasm: lastGood }), 'value 43\n')
  writeFileSync(file('step.lyr'), 'let broken := unknown_name\n')
  assert.equal(invoke('--js', 'main.lyr').status, 1)
  assert.deepEqual(bytes(base), lastGood)
})

const workers = 'tests/compiler/wasm/poll/workers.lyr'
const expected = 'value ((31, 2, 3), (31, 5, 6))\n'

test('worker ABI supports a manual host with no spare threads', async () => {
  build(workers, 'parallel', '--js', null, true)
  build(workers, 'manual', null, null, true)
  build(workers, 'typed', '--types', null, true)
  build(workers, 'local')
  assert.deepEqual(bytes('parallel'), bytes('manual'))
  assert.deepEqual(bytes('typed'), bytes('manual'))
  assert.equal(await run({ wasm: bytes('local') }), expected)
  const output = []
  const { instance } = await WebAssembly.instantiate(bytes('manual'), { env: {
    control(op) { assert.equal(op, 12); return 0 },
    write(byte) { output.push(byte) },
  } })
  assert.equal(instance.exports.poll(0), 0)
  assert.equal(Buffer.from(output).toString(), expected)
})

test('scope and host bound real workers, with independent runs and shared writes', async t => {
  build(workers, 'pool', '--js', null, true)
  const { run } = await import(pathToFileURL(file('pool.js')))
  const wasm = bytes('pool')
  let count = 0
  function spawn() { count++ }
  process.on('worker', spawn)
  t.after(() => process.off('worker', spawn))
  for (const maxWorkers of [0, 1, 2, 16]) {
    count = 0
    assert.equal(await run({ wasm, maxWorkers }), expected)
    assert.equal(count, Math.min(3, maxWorkers))
  }
  assert.deepEqual(await Promise.all([run({ wasm }), run({ wasm })]), [expected, expected])
  await assert.rejects(run({ wasm, maxWorkers: 17 }), RangeError)
})

test('a contended parent parks, wakes and retries without blocking JS', async t => {
  build(workers, 'busy', '--js', null, true)
  const { run } = await import(pathToFileURL(file('busy.js')))
  const send = Worker.prototype.postMessage
  const wait = Atomics.waitAsync
  let parked = false
  // Hold the first mutex across the spawn. With one child, the other
  // writer must take the same lock on the parent event loop.
  t.mock.method(Worker.prototype, 'postMessage', function (message, ...rest) {
    if (message.snapshot) {
      assert.equal(Atomics.compareExchange(message.words, 1, 0, 1), 0)
    }
    return send.call(this, message, ...rest)
  })
  t.mock.method(Atomics, 'waitAsync', (words, index, value) => {
    const pending = wait(words, index, value)
    if (!parked) {
      assert.equal(pending.async, true)
      parked = true
      setImmediate(() => {
        Atomics.store(words, index, 0)
        Atomics.notify(words, index)
      })
    }
    return pending
  })
  assert.equal(await run({ wasm: bytes('busy'), maxWorkers: 1 }), expected)
  assert.ok(parked)
})

test('a failed worker rejects the run and timers still use Promise waits', async () => {
  build(workers, 'exit', '--js', null, true)
  const { run } = await import(pathToFileURL(file('exit.js')))
  writeFileSync(file('exit.worker.js'), 'throw new Error("worker stopped")\n')
  await assert.rejects(run({ wasm: bytes('exit') }), /worker stopped/)
  build(timer, 'delay', null, null, true)
  const delays = []
  const wait = (s, ns) => { delays.push([s, ns]) }
  assert.equal(await run({ wasm: bytes('delay'), wait }), 'value 42\n')
  assert.deepEqual(delays, [[0, 1_000_000]])
  build('tests/next/host/spoiled.lyr', 'external', '--js', /external I\/O/, true)
})

test('a timed future stays on the parent beside a worker', async () => {
  writeFileSync(file('mixed.lyr'), `let env.core.(num.(u32), task.(async, future, scope, spawn))

let main :=
  | () -> with (scope 3) (
    let a := spawn (future (u32 20));
    let b := spawn (future (pass_time 0 500; u32 22));
    a.await + b.await
  )

let pass_time : u32 -> u32 -> () / async
`)
  build(file('mixed.lyr'), 'mixed', '--js', null, true)
  const { run } = await import(pathToFileURL(file('mixed.js')))
  const waits = []
  const wait = async (s, ns) => { waits.push([s, ns]) }
  assert.equal(await run({ wasm: bytes('mixed'), wait }), 'value 42\n')
  assert.deepEqual(waits, [[0, 500]])
})

test('worker locks preserve native poisoning and reader/writer semantics', async () => {
  // The native fixtures run with implicit imports. Supply them for the CLI.
  for (const [name, result] of [
    ['mutex_poison', '(true, true, true)'],
    ['rw_tasks', '(1, 1, 31)'],
  ]) {
    const imports = name === 'mutex_poison'
      ? 'bool.(bool, false, true), effect.(attempt, fail, state), mem.(cell, mut, ref), num.(u8, u32)'
      : 'effect.(state), mem.(mut, ref), num.(u32)'
    const source = readFileSync('tests/compiler/program/' + name + '.lyr', 'utf8')
    const common = 'result.(err, ok), task.(async, future, scope, spawn)'
    writeFileSync(file(name + '.lyr'), 'let env.core.(' + imports + ', ' + common + ')\n' + source)
    build(file(name + '.lyr'), name, '--js', null, true)
    const { run } = await import(pathToFileURL(file(name + '.js')))
    assert.equal(await run({ wasm: bytes(name) }), 'value (' + result + ', ' + result + ')\n')
  }
})
