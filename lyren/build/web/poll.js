// The imports are synchronous. Start the Promise only after poll has
// unwound, then acknowledge exactly that suspension on fulfillment.
export async function run({ wasm, wait = delay } = {}) {
  const output = []
  let seconds, nanos
  const { instance } = await WebAssembly.instantiate(wasm ?? await load(), {
    env: {
      wait(s, ns) { seconds = s >>> 0; nanos = ns },
      write(byte) { output.push(byte) },
    },
  })
  const { poll } = instance.exports
  let ticket = poll(0)
  while (ticket > 0) {
    await wait(seconds, nanos)
    ticket = poll(ticket)
  }
  const text = new TextDecoder().decode(Uint8Array.from(output))
  if (ticket < 0) throw new Error(text.trimEnd())
  return text
}
