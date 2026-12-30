import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

// Keep the test short. Replace five billion with 2^20 in the initial
// allowance and any refill, keeping the same signed LEB width.
function smallBudget(wasm) {
  const fuel = Buffer.from([0x42, 0x80, 0xe4, 0x97, 0xd0, 0x12])
  const smaller = Buffer.from([0x42, 0x80, 0x80, 0xc0, 0x80, 0x00])
  let at = wasm.indexOf(fuel)
  assert.ok(at >= 0)
  while (at >= 0) {
    smaller.copy(wasm, at)
    at = wasm.indexOf(fuel, at + fuel.length)
  }
  return wasm
}

export function testBudget({ build, bytes, file, run }) {
  const source = 'tests/compiler/wasm/poll/heartbeat.lyr'
  for (const workers of [false, true]) {
    const mode = workers ? 'workers' : 'single'
    test(mode + ' shares fuel by default and can renew it between polls', async () => {
      const name = mode + 'Heartbeat'
      build(source, name, '--js', null, workers)
      const { run } = await import(pathToFileURL(file(name + '.js')))
      const wasm = smallBudget(bytes(name))
      let calls = 0
      const imports = { next_frame(n) { calls++; return Number(n < 40) } }
      await assert.rejects(run({ wasm, imports }), WebAssembly.RuntimeError)
      assert.ok(calls > 0 && calls < 41)
      calls = 0
      assert.equal(await run({ wasm, imports, fuel: 'per-poll' }), 'value 40\n')
      assert.equal(calls, 41)
      await assert.rejects(run({ wasm, imports, fuel: 'unlimited' }), TypeError)
      assert.equal(calls, 41)
    })
  }

  test('per-poll fuel lets the same import send more than a MiB of names', async () => {
    // Reallocating the same name on each call would exhaust the B0 memory.
    const name = 'next_frame_'.repeat(16)
    const count = Math.ceil(1024 * 1024 / name.length)
    const program = readFileSync(source, 'utf8').replaceAll('next_frame', name)
    writeFileSync(file('names.lyr'), program)
    build(file('names.lyr'), 'names', '--js')
    const { run } = await import(pathToFileURL(file('names.js')))
    const imports = { [name]: n => Number(n < count) }
    const output = await run({ wasm: bytes('names'), imports, fuel: 'per-poll' })
    assert.equal(output, 'value ' + count + '\n')
  })

  test('a custom host can stop renewing fuel without reviving old tickets', () => {
    build(source, 'manualFuel')
    const module = new WebAssembly.Module(smallBudget(bytes('manualFuel')))
    let id, renew = 1
    const { poll } = new WebAssembly.Instance(module, { env: {
      write: assert.fail,
      control(op, a) {
        if (op === 14) id = a
        if (op === 1) return renew
        if (op === 17) return id
        if (op === 24) return 1
        return 0
      },
    } }).exports
    let ticket = poll(0)
    for (let n = 0; n < 40; n++) {
      assert.ok(ticket > 0)
      assert.throws(() => poll(ticket - 1), WebAssembly.RuntimeError)
      ticket = poll(ticket)
    }
    renew = 0
    assert.throws(() => {
      for (let n = 0; n < 40; n++) ticket = poll(ticket)
    }, WebAssembly.RuntimeError)
    assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
  })

  test('per-poll fuel still bounds work after the host resumes the guest', async () => {
    writeFileSync(file('longTurn.lyr'), `let env.core.(
  effect.(diverge), num.(u32), task.(async, future),
)

let start : u32 -> u32 / async, io

let count : u32 -> u32 / diverge :=
  | 0 -> 0
  | n -> count (n - 1)

let main := | () -> count (future (start 0)).await
`)
    build(file('longTurn.lyr'), 'longTurn', '--js')
    const { run } = await import(pathToFileURL(file('longTurn.js')))
    const wasm = smallBudget(bytes('longTurn'))
    let calls = 0
    const imports = { start() { calls++; return 1000000 } }
    await assert.rejects(run({ wasm, imports, fuel: 'per-poll' }), WebAssembly.RuntimeError)
    assert.equal(calls, 1)
  })

  test('a Worker parent can renew fuel at timer deadlines', async () => {
    writeFileSync(file('timerFuel.lyr'), `let env.core.(
  effect.(diverge), num.(u32), task.(async, future),
)

let main := | () -> (future (frames 100)).await

let frames : u32 -> u32 / async, diverge :=
  | 0 -> 42
  | n -> (pass_time 0 1; frames (n - 1))

let pass_time : u32 -> u32 -> () / async
`)
    build(file('timerFuel.lyr'), 'timerFuel', '--js', null, true)
    const { run } = await import(pathToFileURL(file('timerFuel.js')))
    const wasm = smallBudget(bytes('timerFuel'))
    let calls = 0
    const wait = () => { calls++ }
    await assert.rejects(run({ wasm, wait }), WebAssembly.RuntimeError)
    assert.ok(calls > 0 && calls < 100)
    calls = 0
    assert.equal(await run({ wasm, wait, fuel: 'per-poll' }), 'value 42\n')
    assert.equal(calls, 100)
  })

  test('a single-thread timer module cannot promise a per-poll fuel limit', async () => {
    await assert.rejects(run({ wasm: bytes('app'), fuel: 'per-poll' }), /env.control/)
  })
}
