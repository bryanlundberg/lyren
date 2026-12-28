// Keep the message port live while Atomics.waitAsync is pending.
async function child({ module, words, snapshot }, reply) {
  try {
    reply(await drive(module, words, { suspend: p => p }, snapshot))
  } catch (error) {
    reply({ error: String(error) })
  }
}

if (typeof globalThis.postMessage === 'function') {
  globalThis.onmessage = e => child(e.data, data => globalThis.postMessage(data))
} else {
  const { parentPort } = await import('node:worker_threads')
  parentPort.on('message', data => child(data, result => parentPort.postMessage(result)))
}
