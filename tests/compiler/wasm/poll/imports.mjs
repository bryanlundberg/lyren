import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

export function testImports({ build, bytes, file, lyr }) {
  const named = 'tests/compiler/wasm/poll/imports.lyr'

  test('named imports share a driver and retain their types on a cache hit', async () => {
    build(named, 'plainImports')
    build(named, 'named', '--js')
    build(named, 'importTypes', '--types')
    assert.deepEqual(bytes('named'), bytes('plainImports'))
    assert.deepEqual(bytes('named'), bytes('importTypes'))
    assert.deepEqual(readFileSync(file('named.js')), readFileSync(file('app.js')))
    const types = readFileSync(file('importTypes.d.ts'), 'utf8')
    assert.ok(readFileSync(file('named.d.ts'), 'utf8').startsWith(types))
    assert.match(types, /'fetch_text': \(arg0: string,/)
    assert.match(types, /'count_after': \(arg0: number, arg1: number,/)
    const { run } = await import(pathToFileURL(file('named.js')))
    const wasm = bytes('named')
    const inherited = Object.create({ fetch_text: () => 'ok', count_after: () => 0 })
    await assert.rejects(run({ wasm, imports: inherited }), /Missing Lyren import/)
  })

  test('the two hosts join the same Promises in argument order', async () => {
    build(named, 'pair', '--js')
    build(named, 'barePair')
    const { run } = await import(pathToFileURL(file('pair.js')))
    const { runJoin } = await import('./join_host.mts')
    const wasm = bytes('pair')
    const module = new WebAssembly.Module(bytes('barePair'))
    await checkJoin(imports => run({ wasm, imports }))
    await checkJoin(imports => runJoin(module, imports))
  })

  async function checkJoin(start) {
    const gate = Promise.withResolvers()
    const imports = {
      fetch_text(path, { signal }) {
        assert.equal(path, '/test')
        assert.equal(signal.aborted, false)
        return gate.promise
      },
      async count_after(x, y) {
        setImmediate(() => gate.resolve('こんにちは'))
        return x + y
      },
    }
    assert.equal(await start(imports), 'value (ok "こんにちは", 13)\n')
    imports.count_after = (x, y) => x + y
    imports.fetch_text = () => ({ errno: 404 })
    assert.equal(await start(imports), 'value (err 404, 13)\n')
    imports.fetch_text = () => 'a'.repeat(16385)
    assert.equal(await start(imports), 'value (err 27, 13)\n')
    imports.fetch_text = () => 'ok'
    for (const invalid of [-1, 0x100000000, 1.5, true, { errno: 2 }]) {
      imports.count_after = () => invalid
      await assert.rejects(start(imports), TypeError)
    }
    const waiting = Promise.withResolvers()
    imports.count_after = (_, __, options) => {
      waiting.resolve(options)
      return new Promise(() => {})
    }
    const failure = new Error('refused')
    imports.fetch_text = async () => { await waiting.promise; throw failure }
    await assert.rejects(start(imports), error => error === failure)
    const { signal, lifetime } = await waiting.promise
    assert.equal(signal.aborted, true)
    assert.equal(lifetime.aborted, true)
  }

  test('race cancels a named import and ignores its late reply during the next call', async () => {
    writeFileSync(file('contest.lyr'), `let env.core.(
  mem.(ref), num.(u32), result.(result),
  task.(async, future, race), text.(string),
)

let main :=
  | () -> (
    let win := (race (future (read_file "a"), future (fetch_text "b"))).await;
    (win, read_file "c")
  )

let fetch_text : ref string -> result string u32 / async, net

let read_file : ref string -> result string u32 / async, fs.read
`)
    build(file('contest.lyr'), 'contest', '--js')
    const { run } = await import(pathToFileURL(file('contest.js')))
    const late = Promise.withResolvers()
    let signal
    const imports = {
      async fetch_text() { return 'first' },
      read_file(path, options) {
        if (path === 'a') { signal = options.signal; return late.promise }
        assert.equal(path, 'c')
        late.resolve('ignored')
        return 'last'
      },
    }
    const output = await run({ wasm: bytes('contest'), imports })
    assert.equal(output, 'value (ok "first", ok "last")\n')
    assert.equal(signal.aborted, true)
  })

  test('a custom host can return a full u32, independently of the status', async () => {
    const source = readFileSync(named, 'utf8').replace(/^  \| \(\) -> .*$/m,
      '  | () -> count_after 8 5')
    writeFileSync(file('word.lyr'), source)
    build(file('word.lyr'), 'word', '--types')
    assert.doesNotMatch(readFileSync(file('word.d.ts'), 'utf8'), /fetch_text/)
    const name = [], args = [], output = []
    let id, released
    const { instance } = await WebAssembly.instantiate(bytes('word'), { env: {
      write(byte) { output.push(byte) },
      control(op, a, b) {
        switch (op) {
          case 14: id = a; assert.equal(b, 11); break
          case 15: name.push(a); break
          case 21: assert.equal(Buffer.from(name).toString(), 'count_after'); break
          case 23: assert.equal(b, 1); args.push(a); break
          case 16: assert.equal(a, id); break
          case 1: assert.deepEqual([a, b], [0, 1_000_000_000]); break
          case 17: return id
          case 18: return 0
          case 24: assert.equal(a, id); return 0xffffffff
          case 20: released = a; break
          default: assert.fail('unexpected operation ' + op)
        }
        return 0
      },
    } })
    const { poll } = instance.exports
    const ticket = poll(0)
    assert.ok(ticket > 0)
    assert.deepEqual(args, [8, 5])
    assert.equal(poll(ticket), 0)
    assert.equal(released, id)
    assert.equal(Buffer.from(output).toString(), 'value 4294967295\n')
  })

  for (const workers of [false, true]) {
    const name = workers ? 'parallelFrames' : 'frames'
    test(name + ' carries both words of each f64 and rounds f32 once', async () => {
      const path = 'tests/compiler/wasm/poll/frames.lyr'
      build(path, name, '--js', null, workers)
      build(path, name + 'Types', '--types', null, workers)
      const wasm = bytes(name)
      assert.deepEqual(bytes(name + 'Types'), wasm)
      const { run } = await import(pathToFileURL(file(name + '.js')))
      const seen = []
      const imports = {
        async frame(dt, previous, part) {
          seen.push([dt, previous, part])
          return previous === 1.25 ? 16.625 : 0.1
        },
        fraction(x) { assert.equal(x, 0.5); return 0.1 },
        finish(x) { assert.equal(x, 0.1); return 16.625 },
      }
      assert.equal(await run({ wasm, imports }), 'value ok 0x1.0ap+4\n')
      assert.deepEqual(seen, [[0.5, 1.25, 0.25], [0.5, 16.625, Math.fround(0.1)]])
      for (const [value, expected] of [
        [-0, 'ok -0'], [Infinity, 'ok inf'], [NaN, 'ok nan'], [{ errno: 22 }, 'err 22'],
      ]) {
        const callbacks = { ...imports, finish: () => value }
        assert.equal(await run({ wasm, imports: callbacks }), 'value ' + expected + '\n')
      }
      for (const bad of [
        { frame: () => ({ errno: 1 }) }, { fraction: () => '0.1' }, { finish: () => 1n },
      ]) {
        await assert.rejects(run({ wasm, imports: { ...imports, ...bad } }), TypeError)
      }
    })
  }

  test('the scalar control protocol sends the low word of an f64 first', async () => {
    build('tests/compiler/wasm/poll/frames.lyr', 'rawFrames')
    const args = [], reads = [], output = []
    const replies = [[0, 0x4030a000], [0x3dcccccd], [0x9999999a, 0x3fb99999]]
    let id, index = 0
    const { instance } = await WebAssembly.instantiate(bytes('rawFrames'), { env: {
      write(byte) { output.push(byte) },
      control(op, a, b) {
        switch (op) {
          case 14: id = a; assert.equal(b, [18, 17, 18, 8][index]); break
          case 15: case 21: case 16: case 1: break
          case 23: args.push([b, a >>> 0]); break
          case 17: return id
          case 18: return index === 3 ? -22 : 0
          case 24: assert.equal(a, id); reads.push(b); return replies[index][b]
          case 20: assert.equal(a, id); index++; break
          default: assert.fail('unexpected operation ' + op)
        }
        return 0
      },
    } })
    const { poll } = instance.exports
    let ticket = poll(0)
    for (let i = 0; i < 4; i++) {
      assert.ok(ticket > 0)
      ticket = poll(ticket)
    }
    assert.equal(ticket, 0)
    assert.equal(index, 4)
    assert.deepEqual(args, [
      [8, 0], [8, 0x3fe00000], [8, 0], [8, 0x3ff40000], [7, 0x3e800000],
      [7, 0x3f000000],
      [8, 0], [8, 0x3fe00000], [8, 0], [8, 0x4030a000], [7, 0x3dcccccd],
      [8, 0x9999999a], [8, 0x3fb99999],
    ])
    assert.deepEqual(reads, [0, 1, 0, 0, 1])
    assert.equal(Buffer.from(output).toString(), 'value err 22\n')
  })

  test('typed calls preserve boolean, signed integer, string and unit values', async () => {
    writeFileSync(file('scalars.lyr'), `let env.core.(
  bool.(bool, true), num.(i32), task.(async, future), text.(string),
)

let changed : bool -> i32 -> string -> bool / async, io

let signed : () -> i32 / async, io

let finish : () -> () / async, io

let main :=
  | () -> (
    let number := (future (signed ())).await;
    let value := changed true number "hello";
    finish ();
    (value, number)
  )
`)
    build(file('scalars.lyr'), 'scalars', '--js')
    const { run } = await import(pathToFileURL(file('scalars.js')))
    let ended = false
    const imports = {
      signed: () => -6,
      changed(flag, value, text) {
        assert.deepEqual([flag, value, text], [true, -6, 'hello'])
        return false
      },
      async finish({ signal }) { ended = !signal.aborted },
    }
    assert.equal(await run({ wasm: bytes('scalars'), imports }), 'value (false, -6)\n')
    assert.equal(ended, true)
  })

  test('named imports require poll and both async and a host effect', () => {
    const source = readFileSync(named, 'utf8')
    for (const [name, row] of [['sync', 'net'], ['pure', 'async'], ['local', 'async, log']]) {
      writeFileSync(file(name + '.lyr'), source.replace('async, net', row))
      build(file(name + '.lyr'), name, '--js', /effect check/)
    }
    const invalid = source.replace('result string u32', 'result string string')
    writeFileSync(file('unsupported.lyr'), invalid)
    const unsupported = spawnSync(lyr, ['build', '--dialect', 'full', '--wasm-poll',
      '--js', file('unsupported.lyr'), '--out', file('unsupported.wasm')], { encoding: 'utf8' })
    assert.equal(unsupported.status, 2)
    assert.match(unsupported.stderr, /unsupported poll import/)
    assert.equal(existsSync(file('unsupported.wasm')), false)
    const result = spawnSync(lyr, ['build', '--dialect', 'full', named, '--out', file('native')],
      { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /effect check/)
    assert.equal(existsSync(file('native')), false)
  })
}
