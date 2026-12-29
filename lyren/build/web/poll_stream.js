
// A reader belongs to one run. The host may use the same adapter in
// simultaneous runs, each of which opens its own source on the first pull.
export function textChunks(open) {
  const streams = new WeakMap()
  return async ({ signal, lifetime }) => {
    lifetime.throwIfAborted()
    signal.throwIfAborted()
    let stream = streams.get(lifetime)
    if (!stream) {
      stream = textReader(open, lifetime)
      streams.set(lifetime, stream)
    }
    return stream(signal)
  }
}

function textReader(open, lifetime) {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  let reader, bytes, last
  let end = false

  function close() {
    lifetime.removeEventListener('abort', close)
    end = true
    bytes = undefined
    if (reader) {
      reader.cancel(lifetime.reason).catch(() => {})
      reader.releaseLock()
      reader = undefined
    }
  }
  lifetime.addEventListener('abort', close, { once: true })

  async function pull() {
    if (end) return ''
    if (!reader) {
      const source = await open({ signal: lifetime })
      if (source === null || source?.errno !== undefined) {
        close()
        return source ?? ''
      }
      if (end) {
        source.cancel(lifetime.reason).catch(() => {})
        return ''
      }
      reader = source.getReader()
    }
    for (;;) {
      if (!bytes?.length) {
        const result = await reader.read()
        if (end) return ''
        if (result.done) close()
        else if (result.value instanceof Uint8Array) bytes = result.value
        else throw new TypeError('Expected a byte stream')
      }
      // A previous slice may end with up to three bytes of a scalar.
      // Flush at EOF so a truncated scalar cannot look like clean EOF.
      let text
      try {
        text = end ? decoder.decode()
          : decoder.decode(bytes.subarray(0, 4093), { stream: true })
      } catch (error) {
        if (!(error instanceof TypeError)) throw error
        close()
        return { errno: 84 }
      }
      if (end) return text
      bytes = bytes.subarray(4093)
      if (text) return text
    }
  }

  // A cancelled read leaves its bytes for the next caller. Never issue
  // two reads on the same stream, even when a race cancels the first.
  return async signal => {
    if (last && !last.signal.aborted && !last.done) return { errno: 16 }
    const pending = last?.signal.aborted ? last.pending : pull()
    const request = { signal, pending }
    last = request
    try {
      return await pending
    } finally {
      request.done = true
    }
  }
}
