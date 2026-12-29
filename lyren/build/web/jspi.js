
// A signature starts with the reply tag. Wasm receives signed i32 bits
// for u32 (1) and numbers for f32 (7) and f64 (8).
function fromWasm(tag, value) {
  return tag === '1' ? value >>> 0 : value
}

function toWasm(name, tag, value) {
  if (typeof value !== 'number') throw new TypeError(name + ' must return a number')
  if (tag === '1' && value !== (value >>> 0)) {
    throw new RangeError(name + ' must return a u32')
  }
  return value
}

export async function run({ wasm, imports, signal } = {}) {
  signal?.throwIfAborted()
  if (typeof WebAssembly.Suspending !== 'function' ||
      typeof WebAssembly.promising !== 'function') {
    throw new Error('This host lacks WebAssembly JSPI. Build with --wasm-poll instead.')
  }
  const scope = new AbortController()
  const lifetime = signal ? AbortSignal.any([signal, scope.signal]) : scope.signal
  const suspend = suspender(lifetime)
  const bindings = Object.create(null)
  try {
    for (const [name, tags] of signatures) {
      const call = imports && Object.hasOwn(imports, name) && imports[name]
      if (typeof call !== 'function') throw new TypeError('Missing JSPI import ' + name)
      bindings[name] = new WebAssembly.Suspending(async (...args) => {
        lifetime.throwIfAborted()
        const inputs = args.map((value, i) => fromWasm(tags[i + 1], value))
        const reply = await suspend(call(...inputs, { signal: lifetime, lifetime }))
        lifetime.throwIfAborted()
        return toWasm(name, tags[0], reply)
      })
    }
    const bytes = wasm ?? await load(lifetime)
    const { instance } = await WebAssembly.instantiate(bytes, { 'lyren:jspi': bindings })
    lifetime.throwIfAborted()
    const result = await WebAssembly.promising(instance.exports.main)()
    return fromWasm(resultTag, result)
  } finally {
    scope.abort()
  }
}
