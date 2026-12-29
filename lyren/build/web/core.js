// The compiler embeds the field map from this build in layout. Compile the
// conversion for each input once, including the writer for each slice element.
function scalar(type) {
  if (type === 'bool') return value => {
    if (typeof value !== 'boolean') throw new TypeError('Expected a boolean')
    return Number(value)
  }
  if (type === 'f32' || type === 'f64') return value => {
    if (typeof value !== 'number') throw new TypeError('Expected a number')
    return value
  }
  const width = Number(type.slice(1))
  const signed = type[0] === 'i'
  if (width > 32) {
    const narrow = signed ? BigInt.asIntN : BigInt.asUintN
    return value => {
      if (typeof value !== 'bigint') throw new TypeError('Expected a bigint')
      if (narrow(width, value) !== value) throw new RangeError('Outside ' + type)
      return value
    }
  }
  const limit = 2 ** (signed ? width - 1 : width)
  const min = signed ? -limit : 0
  return value => {
    if (!Number.isInteger(value)) throw new TypeError('Expected an integer')
    if (value < min || value >= limit) throw new RangeError('Outside ' + type)
    return value
  }
}

const setters = {
  bool: 'setUint8', u8: 'setUint8', u16: 'setUint16', u32: 'setUint32',
  i8: 'setInt8', i16: 'setInt16', i32: 'setInt32',
  u64: 'setBigUint64', i64: 'setBigInt64', f32: 'setFloat32', f64: 'setFloat64',
}

function input({ type, fields, columns, element, stride, alignment }) {
  if (type === 'unit') return (_, value) => {
    if (value !== undefined) throw new TypeError('Expected undefined')
  }
  if (fields) {
    const tuple = type === 'tuple'
    const parts = fields.map(input)
    return (call, value, address) => {
      if (tuple) {
        if (!Array.isArray(value) || value.length !== parts.length) {
          throw new TypeError('Expected a tuple of length ' + parts.length)
        }
      } else if (!value || typeof value !== 'object') {
        throw new TypeError('Expected a record')
      }
      for (let i = 0; i < parts.length; i++) {
        const field = fields[i]
        const key = tuple ? i : field.name
        if (!Object.hasOwn(value, key)) throw new TypeError('Missing field ' + key)
        parts[i](call, value[key], address + (field.offset ?? 0))
      }
    }
  }
  if (type === 'slice') {
    const store = input(element)
    return (call, value) => {
      if (!value || typeof value !== 'object') throw new TypeError('Expected a slice')
      const n = value.length
      if (!Number.isSafeInteger(n) || n < 0 || n > 0xffffffff) {
        throw new RangeError('Invalid slice length')
      }
      call.words[columns[1]] = n
      // A slice without storage consumes no space, even for padding.
      const base = call.buffer.byteOffset
      if (!n || !stride) {
        call.words[columns[0]] = base
        return
      }
      const start = Math.ceil((base + call.cursor) / alignment) * alignment - base
      call.cursor = start + n * stride
      if (call.cursor > call.buffer.byteLength) {
        throw new RangeError('Insufficient --host-buffer for slice')
      }
      call.words[columns[0]] = base + start
      for (let i = 0; i < n; i++) store(call, value[i], start + i * stride)
    }
  }
  const check = scalar(type)
  if (columns) return (call, value) => { call.words[columns[0]] = check(value) }
  const set = setters[type]
  return (call, value, address) => call.buffer[set](address, check(value), true)
}

function lift({ type, fields, columns }, words) {
  if (type === 'unit') return undefined
  if (type === 'tuple') return fields.map(field => lift(field, words))
  if (type === 'record') {
    return Object.fromEntries(fields.map(field => [field.name, lift(field, words)]))
  }
  const value = words[columns[0]]
  if (type === 'bool') return value !== 0
  if (type === 'f32' || type === 'f64') return value
  const width = Number(type.slice(1))
  if (width > 32) {
    return type[0] === 'i' ? BigInt.asIntN(width, value) : BigInt.asUintN(width, value)
  }
  const shift = 32 - width
  return type[0] === 'i' ? value << shift >> shift : value << shift >>> shift
}

function result(fn, raw) {
  const words = fn.results.length === 1 ? [raw] : raw
  if (!fn.errors) return lift(fn.ok, words)
  const tag = words[fn.tagColumn]
  if (tag === fn.okTag) return { ok: true, value: lift(fn.ok, words) }
  const failure = fn.errors.find(row => row.tag === tag)
  if (!failure) throw new Error('Unknown Wasm failure tag ' + tag)
  const field = failure.value
  const error = { type: field.declaration ?? field.type }
  // Prelude failures carry no words. Read only the selected payload.
  if (field.fields || field.columns.length || field.type === 'unit') {
    error.value = lift(field, words)
  }
  return { ok: false, error }
}

export async function instantiate({ wasm, write } = {}) {
  const bytes = wasm ?? await load()
  const module = await WebAssembly.compile(bytes)
  const ids = WebAssembly.Module.customSections(module, 'lyren.build')
  if (ids.length !== 1 || ids[0].byteLength !== layout.buildId.length ||
      new TextDecoder().decode(ids[0]) !== layout.buildId) {
    throw new Error('Load the JS and Wasm files from the same Lyren build')
  }
  const instance = await WebAssembly.instantiate(module, { env: { write } })
  const guest = instance.exports
  const [base, size] = guest.host_buffer().map(n => n >>> 0)
  const buffer = new DataView(guest.memory.buffer, base, size)
  let busy = false
  return Object.fromEntries(Object.entries(layout.exports).map(([name, fn]) => {
    const unit = fn.inputs.length === 1 && fn.inputs[0].type === 'unit' &&
      !fn.inputs[0].loan
    const inputs = unit ? [] : fn.inputs.map(input)
    return [name, (...args) => {
      if (args.length !== inputs.length) throw new TypeError('Wrong arity for ' + name)
      // Getters and log callbacks must not overwrite a live call's input.
      if (busy) throw new Error('Cannot reenter this Wasm instance')
      busy = true
      try {
        const call = { buffer, cursor: 0, words: [] }
        for (let i = 0; i < inputs.length; i++) inputs[i](call, args[i], 0)
        return result(fn, guest[name](...call.words))
      } finally {
        busy = false
      }
    }]
  }))
}
