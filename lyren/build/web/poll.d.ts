export type RunOptions = {
  /** Omit in a browser to fetch the sibling .wasm. */
  wasm?: ArrayBuffer | Uint8Array
  /** Called after suspension. Resolving acknowledges the whole interval. */
  wait?: (seconds: number, nanos: number) => void | PromiseLike<void>
}

/** Run a fresh instance and return its UTF-8 transcript, including the value. */
export function run(options?: RunOptions): Promise<string>
