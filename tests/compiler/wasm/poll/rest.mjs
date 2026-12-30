import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const heartbeat = 'tests/compiler/wasm/poll/heartbeat.lyr'

async function frames(run, wasm) {
  const seen = []
  const imports = { async next_frame(n) { seen.push(n); return Number(n < 3) } }
  assert.equal(await run({ wasm, imports }), 'value 3\n')
  assert.deepEqual(seen, [0, 1, 2, 3])
}

export function testRest({ build, bytes, file, lyr, run, timer }) {
  const installed = dirname(realpathSync(lyr))

  test('a named callback resumes without the B0 dispatch table', async () => {
    build(heartbeat, 'resting', '--js')
    build(heartbeat, 'restingRaw')
    const wasm = bytes('resting')
    assert.deepEqual(bytes('restingRaw'), wasm)
    const mod = new WebAssembly.Module(wasm)
    assert.deepEqual(WebAssembly.Module.imports(mod), [
      { module: 'env', name: 'control', kind: 'function' },
      { module: 'env', name: 'write', kind: 'function' },
    ])
    assert.deepEqual(WebAssembly.Module.exports(mod), [
      { name: 'poll', kind: 'function' },
    ])
    assert.ok(wasm.length < 50000, `${wasm.length} bytes`)
    const host = await import(pathToFileURL(file('resting.js')))
    await frames(host.run, wasm)
  })

  test('a unit that Coda refuses gets the machine of a test', async () => {
    const tools = file('tools')
    cpSync(installed, tools, { recursive: true })
    rmSync(tools + '/compile_wasi')
    writeFileSync(tools + '/compile_wasi',
      '#!/bin/sh\ncat > /dev/null\necho unsupported size\nexit 1\n', { mode: 0o755 })
    function refused(source, name) {
      // Another source, for the cache does not know the tool by its bytes.
      writeFileSync(file(name + '.lyr'), readFileSync(source, 'utf8') + '// refused\n')
      execFileSync(resolve(tools, 'lyr'), [
        'build', '--dialect', 'full', '--wasm-poll', '--js', file(name + '.lyr'),
        '--out', file(name + '.wasm'),
      ])
      return bytes(name)
    }
    const slow = refused(timer, 'refused')
    assert.ok(slow.length > 20 * bytes('app').length)
    assert.equal(await run({ wasm: slow }), 'value 42\n')

    build(heartbeat, 'fast', '--js')
    const fallback = refused(heartbeat, 'fallback')
    assert.ok(fallback.length > 3 * bytes('fast').length)
    for (const ext of ['.js', '.d.ts']) {
      const expected = readFileSync(file('fast' + ext))
      assert.deepEqual(readFileSync(file('fallback' + ext)), expected)
    }
    const host = await import(pathToFileURL(file('fast.js')))
    await frames(host.run, fallback)
  })

  test('a direct file call after a callback waits for its own result', async () => {
    writeFileSync(file('directAfter.lyr'), `let env.core.(
  mem.(ref), num.(u32), result.(result), task.(async, future), text.(string),
)

let main :=
  | () -> (
    let n := (future (next_frame 2)).await;
    (n, take_text "hello.txt")
  )

let next_frame : u32 -> u32 / async, io

let take_text : ref string -> result string u32 / fs.read
`)
    build(file('directAfter.lyr'), 'directAfter', '--js')
    const host = await import(pathToFileURL(file('directAfter.js')))
    const imports = { next_frame: n => n + 1 }
    const readFile = async path => new TextEncoder().encode(path)
    assert.equal(await host.run({ wasm: bytes('directAfter'), imports, readFile }),
      'value (3, ok "hello.txt")\n')
  })

  test('a named reply can fail the guest after a suspension', async () => {
    writeFileSync(file('failAfter.lyr'), `let env.core.(
  effect.(fail), num.(u32), task.(async, future),
)

let next_frame : u32 -> u32 / async, io

let main :=
  | () -> match (future (next_frame 2)).await with
    | 0 -> fail 8
    | n -> n
`)
    build(file('failAfter.lyr'), 'failAfter', '--js')
    const host = await import(pathToFileURL(file('failAfter.js')))
    const wasm = bytes('failAfter')
    const imports = { next_frame: () => 0 }
    await assert.rejects(host.run({ wasm, imports }), { message: 'fail 8' })
    imports.next_frame = n => n
    assert.equal(await host.run({ wasm, imports }), 'value 2\n')
  })

  test('a non-byte reply traps and cannot be resumed', () => {
    build('tests/compiler/wasm/poll/read.lyr', 'badByte')
    const mod = new WebAssembly.Module(bytes('badByte'))
    for (const invalid of [-1, 256]) {
      let id
      const { poll } = new WebAssembly.Instance(mod, { env: {
        write: assert.fail,
        control(op, a) {
          if (op === 14) id = a
          if (op === 1) assert.throws(() => poll(0), WebAssembly.RuntimeError)
          if (op === 17) return id
          if (op === 18) return 1
          if (op === 19) return invalid
          return 0
        },
      } }).exports
      const ticket = poll(0)
      assert.equal(ticket, 1)
      assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
      assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
    }
  })

  test('the control adapter refuses a guest without fuel accounting', () => {
    const tool = name => resolve(installed, name)
    const image = execFileSync(tool('c0_wide'), {
      input: 'let main := | (_ : u32) : u32 -> write (read 0)\n',
    })
    const input = Buffer.concat([Buffer.from('F'), image])
    const module = execFileSync(tool('lift'), { input })
    const result = spawnSync(tool('compile_wasi'), [], {
      input: Buffer.concat([Buffer.from('control\n'), module]), encoding: 'utf8',
    })
    assert.equal(result.status, 1)
    assert.equal(result.stdout.trim(), 'unsupported control')
  })
}
