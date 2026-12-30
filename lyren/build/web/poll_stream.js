
export function textChunks(open) {
  // A previous slice may end with up to three bytes of a scalar.
  return streamChunks(open, { chunkSize: 4096 - 3, decodeText: true })
}

export function byteChunks(open, { chunkSize = 4096, coalesce = false } = {}) {
  if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > maxReplyBytes) {
    throw new RangeError('chunkSize must be an integer from 1 to ' + maxReplyBytes)
  }
  if (typeof coalesce !== 'boolean') throw new TypeError('coalesce must be a boolean')
  return streamChunks(open, { chunkSize, coalesce })
}

// A reader belongs to one run. The host may use the same adapter in
// simultaneous runs, each of which opens its own source on the first pull.
function streamChunks(open, options) {
  const streams = new WeakMap()
  return async ({ signal, lifetime }) => {
    lifetime.throwIfAborted()
    signal.throwIfAborted()
    let stream = streams.get(lifetime)
    if (!stream) {
      stream = chunkReader(open, lifetime, options)
      streams.set(lifetime, stream)
    }
    return stream(signal)
  }
}

function chunkReader(open, lifetime, { chunkSize, decodeText, coalesce }) {
  const decoder = decodeText
    ? new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }) : null
  const empty = decoder ? '' : new Uint8Array()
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
    if (end) return empty
    if (!reader) {
      const source = await open({ signal: lifetime })
      const errno = source?.errno
      if (source === null || errno !== undefined) {
        close()
        return source === null ? empty : { errno }
      }
      if (end) {
        source.cancel(lifetime.reason).catch(() => {})
        return empty
      }
      reader = source.getReader()
    }
    // A losing race leaves this pull pending, including any bytes already copied.
    let batch, used = 0, reads = 0
    for (;;) {
      if (!bytes) {
        // Empty or coalesced chunks can keep a single reply in the microtask
        // queue. Give timers a turn even before the guest can resume.
        if (reads === 256) {
          await nextTurn(lifetime)
          if (end) return empty
          reads = 0
        }
        reads++
        const result = await reader.read()
        if (end) return empty
        if (result.done) close()
        else {
          if (!(result.value instanceof Uint8Array)) {
            throw new TypeError('Expected a byte stream')
          }
          if (!result.value.length) continue
          bytes = result.value
        }
      }
      const room = chunkSize - used
      const chunk = bytes?.subarray(0, room)
      bytes = bytes?.length > room ? bytes.subarray(room) : undefined
      if (!decoder) {
        if (end) return batch ? batch.slice(0, used) : empty
        // A view would also expose the unread part through chunk.buffer.
        if (!coalesce || chunk.length === chunkSize) return new Uint8Array(chunk)
        batch ??= new Uint8Array(chunkSize)
        batch.set(chunk, used)
        used += chunk.length
        if (used === chunkSize) return batch
        continue
      }
      // Flush at EOF so a truncated scalar cannot look like clean EOF.
      try {
        if (end) return decoder.decode()
        const text = decoder.decode(chunk, { stream: true })
        if (text) return text
      } catch (error) {
        if (!(error instanceof TypeError)) throw error
        close()
        return { errno: 84 }
      }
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
