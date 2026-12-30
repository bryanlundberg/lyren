// Compare byte transfers, Worker snapshots or log output. See .x/bench/wasm_async.md.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { line } from './transcript.mjs'

const logs = process.argv[2] === '--transcript'
const scopes = process.argv[2] === '--scopes'
const rounds = scopes ? Number(process.argv[3]) : 0
if (scopes) assert.ok(Number.isSafeInteger(rounds) && rounds > 0)
const paths = process.argv.slice(scopes ? 4 : logs ? 3 : 2)
const trace = typeof globalThis.gc === 'function'
assert.equal(paths.length, trace ? 1 : 2, 'Supply one build for GC or two for timing')
const wasm = readFileSync(paths[0] + '.wasm')
const hosts = []
for (const prefix of paths) {
  assert.deepEqual(readFileSync(prefix + '.wasm'), wasm)
  const { run } = await import(pathToFileURL(prefix + '.js'))
  hosts.push({ prefix, run, times: [] })
}

const size = 4096
const input = new Uint8Array(logs || scopes ? 0 : (trace ? 8 : 1) * 1024 * 1024)
for (let i = 0; i < input.length; i++) input[i] = i + (i >>> 8) + (i >>> 16)

async function copy(run) {
  const parts = []
  let offset = 0, closed = false
  const imports = {
    read_chunk() {
      const part = input.subarray(offset, offset + size)
      offset += part.length
      return part
    },
    send(part) { parts.push(part); return part.length },
    finish() { closed = true },
  }
  const start = performance.now()
  const result = await run({ wasm, imports, maxWorkers: 1 })
  const elapsed = performance.now() - start
  assert.equal(result, 'value ok ' + input.length + '\n')
  assert.equal(closed, true)
  assert.equal(parts.length, input.length / size)
  for (const [i, part] of parts.entries()) {
    assert.equal(part.buffer.byteLength, size)
    assert.deepEqual(part, input.subarray(i * size, (i + 1) * size))
  }
  return elapsed
}

async function transcript(run) {
  let calls = 0
  const imports = { next_frame(n) { calls++; return Number(n < 1024) } }
  const start = performance.now()
  const result = await run({ wasm, imports, maxWorkers: 0 })
  const elapsed = performance.now() - start
  assert.equal(calls, 1025)
  assert.equal(result, ('log ' + line + '\n').repeat(1024) + 'value 1024\n')
  return elapsed
}

async function snapshots(run, sizes) {
  const exits = []
  function started(worker) {
    exits.push(new Promise(resolve => worker.once('exit', resolve)))
    if (!sizes) return
    const send = worker.postMessage
    worker.postMessage = function (message, transfer) {
      if (transfer) sizes.push(transfer.reduce((n, part) => n + part.byteLength, 0))
      return send.call(this, message, transfer)
    }
  }
  const imports = { rounds: () => rounds }
  process.on('worker', started)
  try {
    const start = performance.now()
    const result = await run({ wasm, imports, maxWorkers: 1 })
    const elapsed = performance.now() - start
    assert.equal(result, 'value ' + rounds + '\n')
    assert.equal(exits.length, 1)
    return elapsed
  } finally {
    process.off('worker', started)
    await Promise.all(exits)
  }
}

const measure = scopes ? snapshots : logs ? transcript : copy
if (trace) {
  globalThis.gc()
  console.log('begin copies')
  for (let i = 0; i < 3; i++) await measure(hosts[0].run)
  globalThis.gc()
  console.log('end copies')
} else {
  for (let round = 0; round < 15; round++) {
    for (const host of hosts) {
      const time = await measure(host.run)
      if (round >= 2) host.times.push(time)
    }
    hosts.reverse()
  }
  for (const { prefix, times } of hosts) {
    times.sort((a, b) => a - b)
    console.log(prefix, ...[3, 6, 9].map(i => times[i].toFixed(3)))
  }
  // Count transferred buffers separately so instrumentation stays out of timings.
  if (scopes) for (const { prefix, run } of hosts) {
    const sizes = []
    await snapshots(run, sizes)
    assert.equal(sizes.length, rounds)
    console.log(prefix, 'transferred bytes', sizes.reduce((a, b) => a + b, 0))
  }
}
