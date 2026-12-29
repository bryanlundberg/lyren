export type RunOptions = {
  /** Omit in a browser to fetch the sibling .wasm. */
  wasm?: ArrayBuffer | Uint8Array
  /** Called after suspension. Resolving acknowledges the whole interval. */
  wait?: (seconds: number, nanos: number) => void | PromiseLike<void>
  /** Explicit file capability. Return a positive errno for a guest I/O error. */
  readFile?: (path: string, options: { signal: AbortSignal }) =>
    Uint8Array | { errno: number } | PromiseLike<Uint8Array | { errno: number }>
  /** Concurrent children per run, 0..16. Zero runs every task locally. */
  maxWorkers?: number
}

/** Run a fresh group and return its UTF-8 transcript, including the value. */
export function run(options?: RunOptions): Promise<string>
