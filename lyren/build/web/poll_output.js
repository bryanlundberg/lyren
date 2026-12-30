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
    text() {
      return used ? new TextDecoder().decode(bytes.subarray(0, used)) : ''
    },
  }
}
