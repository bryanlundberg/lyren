// Keep this module beside its .wasm or pass the bytes to run().
async function load() {
  const url = new URL(import.meta.url)
  url.pathname = url.pathname.replace(/\.js$/, '.wasm')
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Cannot load ${url} (HTTP ${response.status})`)
  return response.arrayBuffer()
}

async function delay(seconds, nanos, signal) {
  let ms = seconds * 1000 + Math.ceil(nanos / 1_000_000)
  while (ms > 0 && !signal?.aborted) {
    const chunk = Math.min(ms, 0x7fff_ffff)
    await new Promise(resolve => {
      const timer = setTimeout(finish, chunk)
      function finish() {
        clearTimeout(timer)
        signal?.removeEventListener('abort', finish)
        resolve()
      }
      signal?.addEventListener('abort', finish)
    })
    ms -= chunk
  }
}
