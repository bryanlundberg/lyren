// Run in a separate Node process with --expose-gc. See compat.test.mjs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setImmediate } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

// The application can keep a Promise pending after its run was cancelled.
const pending = Promise.withResolvers()
const refs = []

async function cancel(prefix) {
  const { run } = await import(pathToFileURL(prefix + '.js'))
  const wasm = readFileSync(prefix + '.wasm')
  const stop = new AbortController()
  const started = Promise.withResolvers()
  function wait() {
    started.resolve()
    return pending.promise
  }
  const imports = {
    next_frame: wait,
    exchange(data) {
      refs.push([prefix + ' argument', new WeakRef(data)])
      return wait()
    },
  }
  refs.push([prefix + ' imports', new WeakRef(imports)])
  const task = run({ wasm, signal: stop.signal, imports, wait })
  await started.promise
  const reason = { stopped: true }
  refs.push([prefix + ' reason', new WeakRef(reason)])
  stop.abort(reason)
  await assert.rejects(task, error => error === reason)
}

for (const prefix of process.argv.slice(2)) await cancel(prefix)
// A newly created WeakRef keeps its target alive through the current turn.
for (let i = 0; i < 4; i++) {
  await setImmediate()
  globalThis.gc()
}
const kept = refs.filter(([, ref]) => ref.deref()).map(([name]) => name)
pending.reject(new Error('late rejection'))
await setImmediate()
assert.deepEqual(kept, [])
