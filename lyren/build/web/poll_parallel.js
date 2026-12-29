// A fresh group per run. An unexpected exit must wake the parent even
// if it is waiting on a mutex owned by the failed worker.
export async function run({
  wasm, wait = delay, readFile, imports = {}, signal: caller, maxWorkers = 16,
} = {}) {
  caller?.throwIfAborted()
  if (!Number.isInteger(maxWorkers) || maxWorkers < 0 || maxWorkers > 16) {
    throw new RangeError('maxWorkers must be an integer between 0 and 16')
  }
  if (maxWorkers && typeof SharedArrayBuffer === 'undefined') {
    throw new Error('Lyren workers require SharedArrayBuffer (cross-origin isolation)')
  }
  const module = await WebAssembly.compile(wasm ?? await load(caller))
  const words = maxWorkers ? new Int32Array(new SharedArrayBuffer(512 * 176)) : null
  const url = new URL(import.meta.url)
  url.pathname = url.pathname.replace(/\.js$/, '.worker.js')
  const node = typeof process !== 'undefined' && process.versions?.node
  const Worker = node && maxWorkers
    ? (await import('node:worker_threads')).Worker : globalThis.Worker
  const jobs = new Map()
  let next = 0
  // Do not accumulate a Promise.race reaction on a pending worker failure
  // for each chunk. Every suspension detaches its abort listener.
  const failure = new AbortController()
  const fail = error => failure.abort(error)
  const signal = caller ? AbortSignal.any([caller, failure.signal]) : failure.signal
  const requests = promiseHost(readFile ? { ...imports, readFile } : imports, wait, signal)
  const host = {
    signal,
    wait: requests.suspend,
    control: requests.control,
    suspend: task => interruptible(task, signal),
    available: () => Number(jobs.size < maxWorkers),
    spawn({ memory, pc, sp, rp }) {
      const id = ++next
      const worker = new Worker(url, node ? { execArgv: [] } : { type: 'module' })
      const { promise, resolve } = Promise.withResolvers()
      const job = { worker, promise }
      jobs.set(id, job)
      const done = data => {
        if (data.error) return fail(new Error(data.error))
        job.result = data
        resolve()
        worker.terminate()
      }
      if (node) {
        worker.once('message', done)
        worker.once('error', fail)
        worker.once('exit', code => {
          if (!job.result) fail(new Error('Worker exited early (' + code + ')'))
        })
      } else {
        worker.onmessage = e => done(e.data)
        worker.onerror = e => fail(e.error ?? new Error(e.message))
        worker.onmessageerror = () => fail(new Error('Invalid worker message'))
      }
      const snapshot = {
        memory: memory.buffer.slice(0), pc: pc.value, sp: sp.value, rp: rp.value,
      }
      worker.postMessage({ module, words, snapshot }, [snapshot.memory])
      return id
    },
    join: id => jobs.get(id).promise,
    word(id, index) {
      const { result } = jobs.get(id)
      if (index === 2) jobs.delete(id)
      return result[index]
    },
  }
  try {
    return await drive(module, words, host)
  } finally {
    requests.close()
    for (const job of jobs.values()) job.worker.terminate()
  }
}
