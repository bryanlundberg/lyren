let ready = false

// Keep the message port live while Atomics.waitAsync is pending.
async function child(message, reply) {
  if (!ready) {
    if (message?.hostId !== workerHostId) return reply({ error: 'Incompatible Lyren worker' })
    ready = true
    return reply({ hostId: workerHostId })
  }
  const { id, module, words, snapshot, renew } = message
  try {
    const result = await drive(module, { words, suspend: p => p, renew }, snapshot)
    reply({ id, result })
  } catch (error) {
    reply({ error: String(error) })
  }
}

const browser = typeof globalThis.postMessage === 'function'
const endpoint = browser ? globalThis : (await import('node:worker_threads')).parentPort
const reply = data => endpoint.postMessage(data)
// A message that fails to deserialize never reaches child(). Wake the join.
const unreadable = () => reply({ error: 'Invalid worker message' })
if (browser) {
  endpoint.onmessage = e => child(e.data, reply)
  endpoint.onmessageerror = unreadable
} else {
  endpoint.on('message', data => child(data, reply))
  endpoint.on('messageerror', unreadable)
}
