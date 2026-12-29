
// A suspension ticket belongs to poll, a read ID to a guest request.
// Keep completed reads until the scheduler consumes or cancels them.
// Only imports touch the guest. Promise callbacks never call poll.
function fileHost(readFile, wait) {
  const reads = new Map()
  const ready = []
  let path, winner, notify, timer

  function submit(id) {
    const name = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      Uint8Array.from(path))
    path = undefined
    const job = { id, controller: new AbortController() }
    reads.set(id, job)
    // Leave the synchronous import before invoking application code.
    Promise.resolve().then(async () => {
      if (reads.get(id) !== job) return
      try {
        if (!readFile) throw new Error('Lyren file reads require a readFile callback')
        const reply = await readFile(name, { signal: job.controller.signal })
        if (reply instanceof Uint8Array) {
          if (reply.length > 16384) job.status = -27
          else {
            job.data = new Uint8Array(reply)
            job.status = reply.length
          }
        } else if (Number.isInteger(reply?.errno) && reply.errno > 0 &&
            reply.errno <= 0x7fffffff) {
          job.status = -reply.errno
        } else {
          throw new TypeError('readFile must return a Uint8Array or { errno }')
        }
      } catch (error) {
        job.error = error
      }
      if (reads.get(id) !== job) return
      job.done = true
      ready.push(job)
      notify?.()
    })
  }

  function release(id) {
    const job = reads.get(id)
    reads.delete(id)
    if (!job.done) queueMicrotask(() => job.controller.abort())
    const index = ready.indexOf(job)
    if (index >= 0) ready.splice(index, 1)
  }

  function stopTimer() {
    timer?.controller.abort()
    timer = undefined
  }

  // When a read wins, the guest clock stays still. Reuse the same
  // deadline if the next suspension asks for it again.
  async function suspend(seconds, nanos) {
    const timed = nanos < 1_000_000_000
    const direct = !timed && seconds === 0xffffffff
    if (timed && (timer?.seconds !== seconds || timer.nanos !== nanos)) {
      stopTimer()
      const alarm = { seconds, nanos, controller: new AbortController() }
      timer = alarm
      Promise.resolve(wait === delay
        ? delay(seconds, nanos, alarm.controller.signal)
        : wait(seconds, nanos)).then(
        () => { alarm.done = true },
        error => { alarm.error = error; alarm.done = true },
      ).then(() => { if (timer === alarm) notify?.() })
    } else if (!timed && !direct) stopTimer()
    for (;;) {
      const index = direct ? ready.findIndex(job => job.id === -1) : 0
      if (ready[index]) {
        winner = ready.splice(index, 1)[0].id
        return
      }
      if (timed && timer.done) {
        const alarm = timer
        timer = undefined
        if ('error' in alarm) throw alarm.error
        winner = 0
        return
      }
      await new Promise(resolve => { notify = resolve })
      notify = undefined
    }
  }

  function control(op, a, b) {
    switch (op) {
      case 14: path = []; break
      case 15: path.push(a); break
      case 16: submit(a); break
      case 17: return winner
      case 18: {
        const job = reads.get(a)
        if ('error' in job) throw job.error
        return job.status
      }
      case 19: return reads.get(a).data[b]
      case 20: release(a); break
      default: throw new Error('Unknown Lyren file operation ' + op)
    }
    return 0
  }

  return {
    control, suspend,
    close() {
      stopTimer()
      for (const id of reads.keys()) release(id)
    },
  }
}
