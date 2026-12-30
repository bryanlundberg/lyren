// Compare generated hosts for write.lyr. See .x/bench/wasm_async.md.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const paths = process.argv.slice(2)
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
const input = new Uint8Array((trace ? 8 : 1) * 1024 * 1024)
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

if (trace) {
  globalThis.gc()
  console.log('begin copies')
  for (let i = 0; i < 3; i++) await copy(hosts[0].run)
  globalThis.gc()
  console.log('end copies')
} else {
  for (let round = 0; round < 15; round++) {
    for (const host of hosts) {
      const time = await copy(host.run)
      if (round >= 2) host.times.push(time)
    }
    hosts.reverse()
  }
  for (const { prefix, times } of hosts) {
    times.sort((a, b) => a - b)
    console.log(prefix, ...[3, 6, 9].map(i => times[i].toFixed(3)))
  }
}
