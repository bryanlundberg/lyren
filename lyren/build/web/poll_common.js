// Keep this module beside its .wasm or pass the bytes to run().
async function load() {
  const url = new URL(import.meta.url)
  url.pathname = url.pathname.replace(/\.js$/, '.wasm')
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Cannot load ${url} (HTTP ${response.status})`)
  return response.arrayBuffer()
}

async function delay(seconds, nanos) {
  let ms = seconds * 1000 + Math.ceil(nanos / 1_000_000)
  while (ms > 0) {
    const chunk = Math.min(ms, 0x7fff_ffff)
    await new Promise(resolve => setTimeout(resolve, chunk))
    ms -= chunk
  }
}
