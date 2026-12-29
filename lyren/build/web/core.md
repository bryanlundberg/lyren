# Call a core Wasm library from JavaScript

Use `lyr build --wasm-core` when JavaScript drives the loop. A call returns
its result synchronously. To let Lyren wait for a JS Promise, use the
[poll target](poll.md) instead.

## Build the library

The [example](../../../tests/compiler/wasm/core/step.lyr) has three public
functions. `advance` returns a pair, `count` reads the length of a slice
and `first` reads its first element or returns zero for an empty slice.

Run the following in Bash from the repository root on Linux x86-64 or
Apple silicon with Node.js 24. Use the same shell for all the examples.

```bash
set -euo pipefail
./x boot
lyr=$(cat .work/boot-path)
out=$(mktemp -d .work/core-example.XXXXXXXX)
src=tests/compiler/wasm/core/step.lyr
"$lyr" build --dialect full --wasm-core "$src" --out "$out/step.wasm"
"$lyr" build --dialect full --wasm-core --types "$src" --out "$out/typed.wasm"
cmp "$out/step.wasm" "$out/typed.wasm"
cat "$out/typed.d.ts"
```

`cmp` exits silently. The second build adds `typed.d.ts`. Neither build
generates a JS loader. Without `--out` the output is
`.work/next/NAME.wasm`, named after the last input. A full-dialect project
can omit `--dialect full`.

## Reuse the instance and the buffer

```bash
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'

const module = await WebAssembly.compile(await readFile('./step.wasm'))
const instance = new WebAssembly.Instance(module)
const { advance, count, first, host_buffer, memory } = instance.exports
const [base, bytes] = host_buffer().map(n => n >>> 0)
if (bytes < 12) throw new RangeError('Need three words')
const xs = new Uint32Array(memory.buffer, base, 3)
xs.set([10, 20, 30])
let x = 0.125
for (let frame = 0; frame < 2; frame++) {
  const [ticks, next] = advance(x, 0.5)
  x = next
  console.log(ticks, x, count(xs.byteOffset, xs.length), first(xs.byteOffset, xs.length))
  xs[0] += 1
}
JS
)
```

Expect `1 0.625 3 10` and `1 1.125 3 11`. The same view works across calls.
In a browser you can load the same file with
`await WebAssembly.compileStreaming(fetch('./step.wasm'))` when the server
sends `application/wasm`.

## Choose a buffer size

The default is 1 MiB. Use `--host-buffer BYTES` to reserve a different size
when building the module. For example, a grid of 256 by 256 cells with 40
bytes per cell needs 2,621,440 bytes. This example fills its last word and
passes that one-element slice back to Lyren.

```bash
"$lyr" build --dialect full --wasm-core --host-buffer 2621440 --types \
  "$src" --out "$out/grid.wasm"
node --input-type=module - "$out/grid.wasm" <<'JS'
import { readFile } from 'node:fs/promises'

const { instance } = await WebAssembly.instantiate(await readFile(process.argv[2]))
const { first, host_buffer, memory } = instance.exports
const [base, length] = host_buffer().map(n => n >>> 0)
const words = new Uint32Array(memory.buffer, base, length / 4)
const last = words.subarray(-1)
last[0] = 42
console.log(length, first(last.byteOffset, last.length))
JS
```

Expect `2621440 42`. The option takes a positive decimal byte count up to
4,294,967,295. The total memory, including Lyren's storage and page rounding,
must fit in 4 GiB. If the build reports N38 for the host buffer, reduce the
requested size. The host must also be able to allocate the memory at load time.

## Supply memory at instantiation

The module defines a fixed memory by default. Use `--import-memory` to supply an unshared
`WebAssembly.Memory` as `env.memory`. The module re-exports the same
object. You can combine this option with `--host-buffer` and `--types`.

```bash
"$lyr" build --dialect full --wasm-core --import-memory --host-buffer 4194304 \
  "$src" --out "$out/host.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'

const module = await WebAssembly.compile(await readFile('./host.wasm'))
const [layout] = WebAssembly.Module.customSections(module, 'lyren.memory')
const minimum = new DataView(layout).getUint32(0, true)
const memory = new WebAssembly.Memory({ initial: minimum })
const { exports } = await WebAssembly.instantiate(module, { env: { memory } })
const [base, length] = exports.host_buffer().map(n => n >>> 0)
const xs = new Uint32Array(memory.buffer, base, length / 4)
xs[0] = 42
console.log(exports.memory === memory, xs.byteLength, exports.first(base, xs.length))
JS
)
```

Expect `true 4194304 42`. The `lyren.memory` custom section holds the
minimum size in 64 KiB pages as one little-endian unsigned 32-bit integer.
It includes the guest storage and the host buffer rounded up to whole
pages. The engine rejects an undersized or shared memory when linking.

To fill the buffer before instantiation when you know the requested byte
count, use `(minimum - Math.ceil(bytes / 65536)) * 65536` as the offset.
Leave earlier bytes zeroed and exclusive to this instance.

Extra pages beyond the minimum belong to the host. After `memory.grow`
between calls, create fresh views over `memory.buffer`. The guest heap
and the range reported by `host_buffer()` stay unchanged.

## Ownership and representation

- Call `host_buffer()` once on the instance. It returns the byte offset
  and the exact byte length of the host region as two unsigned 32-bit
  words. JS receives signed Wasm integers, so use `>>> 0` for each.
  The offset can be zero. Earlier bytes belong to Lyren.
- The host region starts on a 64 KiB page boundary.
  Only the allocation rounds up to whole pages. Leave any trailing padding
  unused. The default buffer occupies the last 1 MiB of the minimum size.
- For a `slice u32`, pass the **byte offset** and **element count** as
  two arguments. Use four-byte alignment and little-endian elements.
  Keep the slice within the host buffer or extra host pages.
  For example, use `xs.subarray(1)` to get the offset and count of the
  last two elements.
  An arbitrary offset can refer to guest storage. The raw interface
  trusts the caller to supply a valid slice.
- The host owns the bytes. Lend them for the call and reuse them once it
  returns. Finish reading any result that borrows the input before
  overwriting those bytes.
- The last file's `{pub}` functions are the entry points. A private
  `main` stays private and never runs at instantiation. The names `memory`
  and `host_buffer` are reserved for the two host exports. Pure arithmetic
  needs no function imports.
  Inspect `WebAssembly.Module.imports(module)` before using effects such
  as logging.

## TypeScript

The generated `CoreExports` type describes the flattened Wasm signatures.
Use the declarations from the same source as the module.

```ts
import type { CoreExports } from './typed.d.ts'

export function step(instance: WebAssembly.Instance, x: number) {
  const core = instance.exports as CoreExports
  const [base, size] = core.host_buffer()
  const bytes = new Uint8Array(core.memory.buffer, base >>> 0, size >>> 0)
  const [ticks, next] = core.advance(x, 0.5)
  return { ticks, next, bytes }
}
```

A Wasm `i64` uses `bigint`. An `i32`, `f32` or `f64` uses `number`.
Use `>>> 0` to read an unsigned 32-bit result. Multiple results form
a tuple and a function with no result returns `void`.

The target uses the [Coda library subset](../../coda/README.md#supported-fragment).
If a build reports N38, check the indicated declaration and the supported
types before using any previous output. After boot, run the [tests](../../../tests/compiler/wasm/core/library.test.mjs)
with Node.js 24 and TypeScript 6 on PATH.

```bash
node --test tests/compiler/wasm/core/*.test.mjs
```

## Compiler path

The CLI sends `B` and the checked unit to [`next_coda`](../../coda/README.md).
With an explicit size, `B+` and a little-endian u32 byte count precede the unit.
[The library writer](../../coda/core_library.lyr) emits the declarations,
a zero byte and the Wire v2 module. The `host_buffer` function goes through
the same signature and export tables as user functions.
[The Wire writer](../../coda/wire2_write.lyr)
adds the host pages after fixing the guest's heap and frame bounds.
The default build optimizes the module and passes it to the
[Wasm compiler](../../../coda/graph/README.md#compile-a-module), installed
as `compile_core`. With `--import-memory` the CLI sends `M` and the original
module. This path skips the fixed-size optimization passes, so the Wasm
file can be larger.
