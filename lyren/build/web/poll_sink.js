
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
      if (!isByteArray(chunk)) throw new TypeError('Expected a byte chunk')
      return send(chunk, options)
    },
    async close(options) { return send(undefined, options) },
  }
}

function sinkWriter(open, lifetime) {
  const controller = new AbortController()
  let writer, request, busy = false, ended = false

  // A ready write can still lose to a deadline before the guest takes it.
  // Watch it until the next call starts or the sink ends.
  function watch(signal) {
    request?.removeEventListener('abort', stop)
    request = signal === lifetime ? undefined : signal
    request?.addEventListener('abort', stop, { once: true })
  }

  function release() {
    ended = true
    watch()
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
    watch(signal)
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
      const length = byteLength.call(chunk)
      await writer.write(chunk)
      return length
    } catch (error) {
      release()
      throw error
    } finally {
      busy = false
    }
  }
}
