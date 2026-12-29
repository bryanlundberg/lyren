# Drive an asynchronous Lyren program with poll

`lyr build --wasm-poll [--workers] [--js|--types] FILE... [--out NAME.wasm]` builds a
[full-dialect unit](../next.md#units) as a core Wasm module. Choose who
resumes it. Both hosts use the same Wasm bytes.

| Build option | Files for an output named `app.wasm` | Who resumes the program |
| --- | --- | --- |
| `--js` | `app.wasm`, `app.js`, `app.d.ts` | The generated ES module |
| None | `app.wasm` | Your host |
| `--types` | `app.wasm`, `app.d.ts` | Your host, with types for the Wasm boundary |

Declare [named host operations](promises.md) to await JS Promises from Lyren.
Use [textChunks](promises.md#read-a-stream) for UTF-8 or
[byteChunks](promises.md#stream-binary-data) for arbitrary bytes over 16 KiB.
Use [byteSink](promises.md#write-a-stream) to send bytes to a writable stream.
The [file adapters](files.md) for `take_text` and `pour_file` use the same
control import and support the `readFile` shorthand.
Add [`--workers`](workers.md) for parallel tasks and shared mutexes. This
selects a different Wasm ABI. With `--js` it also writes `app.worker.js`.
The examples and host contract below use the default single-threaded ABI.

Without `--out`, the last source gives the name in `.work/next/NAME.wasm`.
With `--out`, give a path ending in `.wasm`. The driver creates parent
directories and puts the requested bindings beside the module.
The [driver](../../cli/poll.lyr) resolves imports, checks the program and
evaluates compile-time expressions as for a native build. It caches Wasm by
the joined source, runtime and tools. Changing host options reuses those
bytes and writes the requested bindings from the installed templates.

Use this option with source files. The [workspace profiles](../wasm.md)
select backends for target labels. The `wasm1` profile still exports
the single-use `run()`.

## Prepare the example

Use Bash in the repository root on Apple silicon with the Xcode command line
tools or on Linux x86-64. Use Node.js 24 or later for the local examples.
Run the following once, then keep the same shell for either example.
The repository defaults to S0, so these builds specify `--dialect full`.
In a full-dialect project, use `lyr build --wasm-poll` directly. The
installed driver carries the emitter, runtime and bindings. Building the
module requires neither Node.js nor a local Lyren source checkout.

```bash
set -euo pipefail
./x boot
lyr=$(cat .work/boot-path)
out=$(mktemp -d .work/poll-example.XXXXXXXX)
src=tests/compiler/wasm/poll/timer.lyr
printf '{"type":"module"}\n' > "$out/package.json"
```

The [example](../../../tests/compiler/wasm/poll/timer.lyr) waits one
millisecond inside a future and returns 42.

```lyren
let env.core.(num.(u32), task.(async, future))

let main :=
  | () -> (future (pass_time 0 1000000; u32 42)).await

let pass_time : u32 -> u32 -> () / async
```

## Generate JavaScript and Wasm

After [setup](#prepare-the-example), build with `--js`. In Node, pass the bytes
to `run`. This prints `value 42` followed by a newline.

```bash
"$lyr" build --dialect full --wasm-poll --js "$src" --out "$out/app.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './app.js'

const wasm = await readFile('./app.wasm')
process.stdout.write(await run({ wasm }))
JS
)
```

In a browser, serve the files together over HTTP and use the following from
an ES module in the same directory. The default loader fetches the Wasm
relative to the imported JS. Each call instantiates a fresh program.

```js
import { run } from './app.js'

console.log(await run())
```

The [declarations](poll.d.ts) give `run(options?: RunOptions): Promise<string>`.
The result contains the UTF-8 log and final value as text. The default timer
rounds up to milliseconds. Supply `wait(seconds, nanos)` to integrate another
clock. For example, a test can resolve immediately after recording the delay.

```ts
import { run, type RunOptions } from './app.js'

const delays: number[] = []
const options: RunOptions = {
  async wait(seconds, nanos) {
    delays.push(seconds * 1000 + nanos / 1_000_000)
  },
}
const text = await run(options) // "value 42\n", delays is [1]
```

A rejected wait rejects `run` with the original reason and abandons the
instance. A guest failure rejects with an Error containing the transcript.
A trap propagates as a WebAssembly.RuntimeError.

## Generate Wasm and drive it yourself

After [setup](#prepare-the-example), omit the option. This writes only
`bare.wasm`. The Node example uses a manual clock. It records the request
inside the import, then advances the clock and acknowledges it **after**
`poll` returns. It prints `wait 0s 1000000ns` and `value 42`.

```bash
"$lyr" build --dialect full --wasm-poll "$src" --out "$out/bare.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'

const wasm = await readFile('./bare.wasm')
let delay
const output = []
const { instance } = await WebAssembly.instantiate(wasm, {
  env: {
    wait(s, ns) { delay = [s >>> 0, ns] },
    write(byte) { output.push(byte) },
  },
})
const { poll } = instance.exports
let ticket = poll(0)
while (ticket > 0) {
  const [seconds, nanos] = delay
  console.log(`wait ${seconds}s ${nanos}ns`)
  // This manual clock acknowledges the full delay immediately.
  // A real host schedules its timer here and resumes only once it fires.
  ticket = poll(ticket)
}
process.stdout.write(Buffer.from(output))
if (ticket < 0) process.exitCode = 1
JS
)
```

For a TypeScript host, use the following variant after [setup](#prepare-the-example).
It writes only Wasm and the [boundary types](poll_abi.d.ts).

```bash
"$lyr" build --dialect full --wasm-poll --types "$src" --out "$out/raw.wasm"
```

```ts
import type { PollImports, PollExports } from './raw.d.ts'

function start(module: WebAssembly.Module, imports: PollImports) {
  const instance = new WebAssembly.Instance(module, imports)
  const { poll } = instance.exports as PollExports
  return { poll, ticket: poll(0) }
}
```

## Host contract

These imports apply to a program without file reads or workers. All three
variants use the same single-use tickets.

| Binding | Wasm signature | Meaning |
| --- | --- | --- |
| Import `env.wait` | `(i32, i32) -> ()` | Record relative seconds and nanoseconds synchronously. Seconds are unsigned. Nanoseconds are below one billion. |
| Import `env.write` | `(i32) -> ()` | Append one byte to the transcript. |
| Export `poll` | `(i32) -> i32` | Start with 0. Return 0 on success, −1 on guest failure or a positive ticket for the pending timer. |

There is one outstanding timer per instance. Never call back into `poll`
from an import or return a Promise from an import. The host must wait for
the recorded interval and pass the current ticket exactly once. A wrong or
stale ticket, reentry and polling after completion trap. Use a fresh instance
for each run. There is no busy polling, exported memory or background worker.

The [scheduler](../../generate/turns.md) runs ready tasks, including
`future`, `join` and `race`, inside Wasm. Only when all remaining tasks
are waiting does it ask the host for the earliest deadline. The logical
clock advances to that deadline on acknowledgment. Time spent computing
or extra time in a late callback does not advance it. A Promise represents
one host wait. Several futures can become ready together.

Long computations can occupy the calling thread until the next wait or
completion. For programs with host operations see the
[Promise ABI](promises.md#supply-a-host). Built-in commands, file writes
and sockets remain unsupported.

## What the module holds

[Coda](../../../coda/graph/poll.md) makes the module from the program and the parts of its
[runtime](../../generate/turns.md#a-program-that-rests) that it reaches. The example above takes
about 2.4 KiB, or 1.4 KiB with `gzip -n`. A program with tasks, `join` and
`race` that all wait takes about 11 KiB.

Nothing counts the steps of the program or the depth of its calls. A program that does not end
runs until its host stops it. If too many calls nest, the engine throws, in Node.js a
`RangeError`. The memory has 15 MiB and does not grow. A program that needs more traps.

For host imports, units Coda refuses or builds with [`--workers`](workers.md), the [poll
emitter](../../compiler/backends/wasm/poll.lyr) makes the module from the [machine of a
test](../../generate/runtime_poll.lyr) instead. Such a module takes 60 KB and more.

## Check the examples

After running both builds, the `--types` variant and both [worker
examples](workers.md), compare the binaries and run the host tests. With TypeScript 6 on PATH, also check the generated types.

```bash
cmp "$out/app.wasm" "$out/bare.wasm"
cmp "$out/app.wasm" "$out/raw.wasm"
cmp "$out/parallel.wasm" "$out/manual.wasm"
cmp "$out/parallel.wasm" "$out/typed.wasm"
input=tests/compiler/wasm/poll/read.lyr
"$lyr" build --dialect full --wasm-poll --js "$input" --out "$out/read.wasm"
"$lyr" build --dialect full --wasm-poll --types "$input" --out "$out/files.wasm"
cmp "$out/read.wasm" "$out/files.wasm"
input=tests/compiler/wasm/poll/binary.lyr
"$lyr" build --dialect full --wasm-poll --js "$input" --out "$out/binary.wasm"
input=tests/compiler/wasm/poll/write.lyr
"$lyr" build --dialect full --wasm-poll --js "$input" --out "$out/write.wasm"
input=tests/compiler/wasm/poll/imports.lyr
"$lyr" build --dialect full --wasm-poll --js "$input" --out "$out/named.wasm"
"$lyr" build --dialect full --wasm-poll --types "$input" --out "$out/bareImports.wasm"
cmp "$out/named.wasm" "$out/bareImports.wasm"
input=tests/compiler/wasm/poll/stream.lyr
"$lyr" build --dialect full --wasm-poll --js "$input" --out "$out/stream.wasm"
input=tests/compiler/wasm/poll/byte_stream.lyr
"$lyr" build --dialect full --wasm-poll --js "$input" --out "$out/byteStream.wasm"
"$lyr" build --dialect full --wasm-poll --types "$input" --out "$out/byteOnly.wasm"
cmp "$out/byteStream.wasm" "$out/byteOnly.wasm"
node --test --test-concurrency=1 tests/compiler/wasm/poll/*.test.mjs
cp tests/compiler/wasm/poll/types.mts "$out/"
tsc --strict --noEmit --module nodenext --target es2022 "$out/types.mts"
```

Expect all tests to pass and no type diagnostics. If a build fails, check its
exit status and diagnostic before using any previous output. Run `./x boot`
again after changing the frontend tools or moving the checkout. Use a fresh
output directory when switching modes. A build only replaces its own files.
