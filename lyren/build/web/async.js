// The driver and the guest must agree before any Wasm start function or
// callback can run. Instantiate this exact module, even for mutable inputs.
async function hostModule(wasm, signal) {
  const module = await WebAssembly.compile(wasm ?? await load(signal))
  signal?.throwIfAborted()
  if (!matchesSection(module, 'lyren.host', hostId)) {
    throw new TypeError('Incompatible Lyren async host. Rebuild the JS and Wasm together.')
  }
  return module
}

function requiredImport(imports, name, host) {
  const call = imports && Object.hasOwn(imports, name) && imports[name]
  if (typeof call !== 'function') throw new TypeError('Missing ' + host + ' import ' + name)
  return call
}

// A callback may ignore cancellation. Stop waiting for it and detach the
// listener after every suspension so a long stream retains no old waits.
async function interruptible(task, signal) {
  let abort
  try {
    return await new Promise((resolve, reject) => {
      // Queue the abort so it cannot overtake an earlier rejection.
      abort = () => queueMicrotask(() => reject(signal.reason))
      if (signal.aborted) abort()
      else signal.addEventListener('abort', abort, { once: true })
      Promise.resolve(task).then(resolve, reject)
    })
  } finally {
    signal.removeEventListener('abort', abort)
  }
}

function nextTurn(signal) {
  if (typeof setImmediate === 'function') return new Promise(r => setImmediate(r))
  return timeout(0, signal)
}

// Ready Promises can keep a run in the microtask queue indefinitely. Give
// timers, input and worker messages a turn without advancing the guest clock.
function suspender(signal) {
  let resumes = 0
  return task => {
    const ready = signal ? interruptible(task, signal) : task
    if (++resumes < 16) return ready
    resumes = 0
    return Promise.resolve(ready).then(async value => {
      await nextTurn(signal)
      signal?.throwIfAborted()
      return value
    })
  }
}

function timeout(ms, signal) {
  if (signal?.aborted) return
  return new Promise(resolve => {
    const timer = setTimeout(finish, ms)
    function finish() {
      clearTimeout(timer)
      signal?.removeEventListener('abort', finish)
      resolve()
    }
    signal?.addEventListener('abort', finish)
  })
}
