# Call a core Wasm library from JavaScript

Use `lyr build --wasm-core` when JavaScript drives the loop. A call returns
its result synchronously. To let Lyren wait for a JS Promise, use the
[poll target](poll.md) instead.

## Build the library

The [example](../../../tests/compiler/wasm/core/step.lyr) has three public
functions. `advance` returns a pair, `count` reads the length of a slice
and `first` reads its first element or returns zero for an empty slice.

Run the following in Bash from the repository root on Linux x86-64 or
Apple silicon with Node.js 24. Use the same shell for both blocks.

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
const { advance, count, first, memory } = new WebAssembly.Instance(module).exports
const base = memory.buffer.byteLength - 1024 * 1024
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

## Ownership and representation

- The last 1 MiB (16 Wasm pages) of `memory.buffer` belongs to the host.
  Its start depends on the module. Leave earlier bytes to Lyren for
  constants, frames and allocations. Memory has a fixed size.
- For a `slice u32`, pass the **byte offset** and **element count** as
  two arguments. Use four-byte alignment and little-endian elements.
  Keep the whole range inside the host buffer. For example, use
  `xs.subarray(1)` to get the offset and count of the last two elements.
  An arbitrary offset can refer to guest storage. The raw interface
  trusts the caller to supply a valid slice.
- The host owns the bytes. Lend them for the call and reuse them once it
  returns. Finish reading any result that borrows the input before
  overwriting those bytes.
- The last file's `{pub}` functions are the entry points. A private
  `main` stays private and never runs at instantiation. The name `memory`
  is reserved for the memory export. Pure arithmetic needs no imports.
  Inspect `WebAssembly.Module.imports(module)` before using effects such
  as logging.

## TypeScript

The generated `CoreExports` type describes the flattened Wasm signatures.
Use the declarations from the same source as the module.

```ts
import type { CoreExports } from './typed.d.ts'

export function step(instance: WebAssembly.Instance, x: number) {
  const core = instance.exports as CoreExports
  const [ticks, next] = core.advance(x, 0.5)
  return { ticks, next }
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
[The library writer](../../coda/core_library.lyr) emits the declarations,
a zero byte and the Wire v2 module. Only the module goes through optimization
and the [Wasm compiler](../../../coda/graph/README.md#compile-a-module),
installed as `compile_core`. [The Wire writer](../../coda/wire2_write.lyr)
adds the host pages after fixing the guest's heap and frame bounds. The
optimizer sees the whole memory and both allocators stay below the buffer.
