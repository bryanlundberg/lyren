/** Invoke main once on a fresh instance. This requires WebAssembly JSPI. */
export function run(options: {
  wasm?: ArrayBuffer | Uint8Array
  imports: HostImports
  signal?: AbortSignal
}): Promise<number>
