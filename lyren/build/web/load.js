// Keep this module beside its .wasm or pass the bytes explicitly.
async function load(signal) {
  const url = new URL(import.meta.url)
  url.pathname = url.pathname.replace(/\.js$/, '.wasm')
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Cannot load ${url} (HTTP ${response.status})`)
  return response.arrayBuffer()
}

function matchesSection(module, name, expected) {
  const ids = WebAssembly.Module.customSections(module, name)
  return ids.length === 1 && ids[0].byteLength === expected.length &&
    new TextDecoder().decode(ids[0]) === expected
}
