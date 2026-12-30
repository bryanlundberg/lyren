// Wasm writes one byte at a time. Decode the used prefix once, after the
// last poll, so a multibyte scalar can straddle any buffer boundary.
function transcript() {
  let bytes = new Uint8Array(64), used = 0
  return {
    write(byte) {
      if (used === bytes.length) {
        const next = new Uint8Array(2 * used)
        next.set(bytes)
        bytes = next
      }
      bytes[used++] = byte
    },
    poll(resume, ticket) {
      try {
        return resume(ticket)
      } catch (error) {
        // machine_ends writes one final line before trapping. Keep the
        // engine's exception and stack, without copying earlier logs.
        const end = used - 1
        if (error instanceof WebAssembly.RuntimeError && end > 0 && bytes[end] === 10) {
          const start = bytes.lastIndexOf(10, end - 1) + 1
          const line = new TextDecoder().decode(bytes.subarray(start, end))
          if (line.startsWith('fault: ')) error.message += '\n' + line
        }
        throw error
      }
    },
    text() {
      return used ? new TextDecoder().decode(bytes.subarray(0, used)) : ''
    },
  }
}
