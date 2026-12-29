
type TextSource = ReadableStream<Uint8Array> | { errno: number } | null

/** Open one UTF-8 stream per run. Empty text marks EOF. */
export function textChunks(
  open: (options: { signal: AbortSignal }) => TextSource | PromiseLike<TextSource>
): (options: { signal: AbortSignal, lifetime: AbortSignal }) => Promise<string | { errno: number }>
