// Keep this module beside its .wasm or pass the bytes explicitly.
async function load(signal) {
  const url = new URL(import.meta.url)
  url.pathname = url.pathname.replace(/\.js$/, '.wasm')
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Cannot load ${url} (HTTP ${response.status})`)
  return response.arrayBuffer()
}
