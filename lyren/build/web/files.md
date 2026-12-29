# Read files through a Promise

A [poll build](poll.md) can ask its host for the bytes of a file. A
`take_text` request checks UTF-8 and a `pour_file` request appends arbitrary
bytes to a borrowed vec. Both follow the existing [host
operations](../../elaborate/host.md). Declare the operation with `async` to
let other tasks run during the read. Without it the host still returns a
Promise, but the guest waits for this read alone.

The [example](../../../tests/compiler/wasm/poll/read.lyr) declares
`take_text : ref string -> result string u32 / async, fs.read` and awaits
`future (take_text "hello.txt")`. Run the [setup](poll.md#prepare-the-example)
first. The following commands use the same shell.

## Generate JavaScript

Only the function you supply can open a file or make a network request.
Here the host allows exactly one name and fetches a data URL, so the example
works offline. In a browser you can use a fixed URL relative to your module.
Choose the allowed paths and interpret HTTP status codes in your host.

```bash
input=tests/compiler/wasm/poll/read.lyr
"$lyr" build --dialect full --wasm-poll --js "$input" --out "$out/read.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './read.js'

const wasm = await readFile('./read.wasm')
const text = await run({
  wasm,
  async readFile(path, { signal }) {
    if (path !== 'hello.txt') return { errno: 2 }
    const response = await fetch('data:text/plain,hello', { signal })
    return new Uint8Array(await response.arrayBuffer())
  },
})
process.stdout.write(text)
JS
)
```

Expect `value ok "hello"`. The callback can return bytes or a positive
`errno` up to 2147483647, directly or by Promise. A missing callback or
invalid reply rejects `run`. Rejecting the Promise propagates the reason
when the guest consumes the read. Return `{ errno: 2 }` for a guest-visible
missing file. Invalid UTF-8 gives `err 84`. A read larger than 16 KiB, or a
text that cannot fit the remaining bounded text storage, gives `err 27`.
A refused reservation in the [vec example](../../../tests/compiler/wasm/poll/read_bytes.lyr)
gives `err 12`.

Several async requests can be pending at once. The host resumes the guest
after a read or the earliest timer, using one ticket per suspension. A read
leaves the logical clock unchanged. A losing task in a race releases its
request without writing the vec. The host aborts pending reads through
`signal` and discards late replies even if the callback ignores it.
[Worker builds](workers.md) run file callbacks on the parent.

## Supply a host

Build the same input after the previous example. The first command writes
only Wasm. The second adds [declarations](poll_io_abi.d.ts). A module that
reads files imports synchronous `env.control(op, a, b) -> i32` and
`env.write(byte)` and exports only `poll(ticket) -> i32` unless built with
`--workers`. Timer-only builds keep their [original imports](poll.md#host-contract).

```bash
"$lyr" build --dialect full --wasm-poll "$input" --out "$out/only.wasm"
"$lyr" build --dialect full --wasm-poll --types "$input" --out "$out/files.wasm"
cmp "$out/read.wasm" "$out/only.wasm"
cmp "$out/read.wasm" "$out/files.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'

const wasm = await readFile('./only.wasm')
const output = [], path = []
let id, reply
const { instance } = await WebAssembly.instantiate(wasm, { env: {
  write(byte) { output.push(byte) },
  control(op, a, b) {
    // This example accepts one asynchronous file read and no timer.
    switch (op) {
      case 14: id = a; break
      case 15: path.push(a); break
      case 16: break
      case 1:
        if (a !== 0 || b !== 1_000_000_000) throw new Error('Unexpected wait')
        break
      case 17: return id
      case 18: return reply.length
      case 19: return reply[b]
      case 20: reply = undefined; break
      default: throw new Error('Unexpected operation ' + op)
    }
    return 0
  },
} })
const { poll } = instance.exports
const ticket = poll(0)
if (ticket <= 0 || Buffer.from(path).toString() !== 'hello.txt') {
  throw new Error('Expected a read of hello.txt')
}
reply = Buffer.from(await (await fetch('data:text/plain,hello')).arrayBuffer())
if (poll(ticket) !== 0) throw new Error('Expected success')
process.stdout.write(Buffer.from(output))
JS
)
```

The output is again `value ok "hello"`. Keep request IDs separate from
[poll tickets](poll.md#host-contract). All arguments and replies are i32.
Return zero unless a reply is specified. Never reenter the guest from an
import. Only operation 1 suspends for a file or timer.

| Op | Action |
| --- | --- |
| 14 | Start a path for request `a`, with `b` UTF-8 bytes. |
| 15 | Append byte `a` to that path. |
| 16 | Submit request `a`. Schedule the callback outside the import. |
| 1 | For `b < 1000000000`, wait for a read or the timer of `a >>> 0` seconds and `b` ns. Otherwise wait for any read if `a = 0`, or the direct read if `a = -1`. |
| 17 | Return the ready request ID, or 0 if the timer fired. Direct calls skip this step. |
| 18 | Return the length of reply `a` or a negated errno. |
| 19 | Return byte `b` of reply `a`. |
| 20 | Release or cancel request `a`. Its ID can be reused immediately. |

The [generated host](poll_files.js) checks the identity of each outstanding
job before accepting its result. See the [guest driver](../../generate/poll_reads.lyr)
for the other side of these operations.
