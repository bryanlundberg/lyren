
// Share an adapter across runs. Each run opens and closes its own stream.
export function byteSink(open) {
  const sinks = new WeakMap()
  function send(chunk, { signal, lifetime }) {
    lifetime.throwIfAborted()
    signal.throwIfAborted()
    if (!sinks.has(lifetime)) sinks.set(lifetime, sinkWriter(open, lifetime))
    return sinks.get(lifetime)(chunk, signal)
  }
  return {
    async write(chunk, options) {
      if (!(chunk instanceof Uint8Array)) throw new TypeError('Expected a byte chunk')
      return send(chunk, options)
    },
    async close(options) { return send(undefined, options) },
  }
}

function sinkWriter(open, lifetime) {
  const controller = new AbortController()
  let writer, busy = false, ended = false

  function release() {
    ended = true
    lifetime.removeEventListener('abort', stop)
    writer?.releaseLock()
    writer = undefined
  }

  // An active write can have external effects even when it loses a race.
  // Abort the sink instead of retrying it or accepting further writes.
  function stop(event) {
    const reason = event.target.reason
    controller.abort(reason)
    writer?.abort(reason).catch(() => {})
    release()
  }
  lifetime.addEventListener('abort', stop, { once: true })

  return async (chunk, signal) => {
    if (ended) return { errno: 32 }
    if (busy) return { errno: 16 }
    busy = true
    signal.addEventListener('abort', stop, { once: true })
    try {
      if (!writer) {
        const stream = await open({ signal: controller.signal })
        const errno = stream?.errno
        if (errno !== undefined) {
          release()
          return { errno }
        }
        if (ended) {
          stream.abort(controller.signal.reason).catch(() => {})
          return { errno: 32 }
        }
        writer = stream.getWriter()
      }
      if (chunk === undefined) {
        await writer.close()
        release()
        return
      }
      const length = chunk.byteLength
      await writer.write(chunk)
      return length
    } catch (error) {
      release()
      throw error
    } finally {
      signal.removeEventListener('abort', stop)
      busy = false
    }
  }
}
