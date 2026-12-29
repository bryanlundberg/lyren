// The imports are synchronous. Start the Promise only after poll has
// unwound, then acknowledge exactly that suspension on fulfillment.
export async function run({ wasm, wait = delay, readFile } = {}) {
  const output = []
  const files = fileHost(readFile, wait)
  let pending
  const { instance } = await WebAssembly.instantiate(wasm ?? await load(), {
    env: {
      wait(s, ns) { pending = () => wait(s >>> 0, ns) },
      control(op, a, b) {
        if (op !== 1) return files.control(op, a, b)
        pending = () => files.suspend(a >>> 0, b)
        return 0
      },
      write(byte) { output.push(byte) },
    },
  })
  const { poll } = instance.exports
  try {
    let ticket = poll(0)
    while (ticket > 0) {
      await pending()
      ticket = poll(ticket)
    }
    const text = new TextDecoder().decode(Uint8Array.from(output))
    if (ticket < 0) throw new Error(text.trimEnd())
    return text
  } finally {
    files.close()
  }
}
