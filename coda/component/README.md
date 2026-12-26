# Components

[Coda](../README.md) · [Wire v1](../graph/README.md) · [WebAssembly](../graph/README.md#compile-a-module)

`//coda/component:compile_component` reads a world of
[WIT](https://component-model.bytecodealliance.org/design/wit.html) and a module of Wire v1
and writes a component of the Component Model. It needs no adapter and no other tool. The
world says what the host may call, so only that and what it reaches stays in the output.

```sh
lyr build //coda/component:compile_component --profile release
W=tests/compiler/coda/component/worlds M=tests/compiler/coda/graph/modules
cat "$W/parts.wit" "$M/shown.json" |
    .work/release/coda+component/compile_component > .work/parts.wasm
wasm-tools component wit .work/parts.wasm
wasmtime run --invoke 'chosen(1, 5)' .work/parts.wasm
```

The last command prints 10. The module has seven exports, four imports and a function that
only one of these exports calls. The component has three exports and no import.

## The world

A world stands in front of the module and names the package with its version first.

```wit
package test:sums@1.0.0;

world sums {
  import host-add: func(a: u32, b: u8) -> u32;
  export twice: func(x: u32) -> u32;
}
```

| Part | Meaning |
| --- | --- |
| `export NAME: func(...)` | The function `NAME` of the module, with `_` for each `-`. The module has to export it |
| `import NAME: func(...)` | The import `["wasm","$root","NAME"]` of the module, with the `-` |
| `import wasi:cli/stdin@0.2.N`, `import wasi:cli/stdout@0.2.N` | What `read` and `write` use |
| `export wasi:cli/run@0.2.N` | `main : () -> ()` of the module. It says that all went well unless it traps |

A type is `bool`, `char`, `f32`, `f64` or an integer from `s8` to `u64`. The module has the
type that the [Canonical ABI][abi] gives it: an `i64`, `f32`, `f64`, or an `i32` for each
other one. A result is taken modulo the width of its type, and one that is no character
traps. A function has up to 16
inputs and one result. A world has up to 512 imported and 512 exported functions, and its
names take up to 64 KiB.

Everything else of WIT is refused, so no world says more than its component does: strings,
lists, records, resources, `use`, interfaces of your own and comments that start with `/*`.

## What stays

A module as such has to keep a lot, since its host can call each export and finds each
import before the start. In a component these are the rules of [live.lyr](live.lyr):

| Part | Stays if |
| --- | --- |
| A function | An export of the world reaches it by a call or a reference |
| An import | A function that stays calls it. The world may offer more |
| The memory and all [start data](../graph/data.md) | A function that stays loads, stores, copies or fills, also by an atomic form |
| The table and the signatures of [references](../graph/references.md) | A function that stays makes or calls one |
| The [rules of a library](../graph/imports.md#in-webassembly) | A function that stays asks for room |
| `wasi:io/streams`, `wasi:io/error` | The program reads or writes |
| `wasi:cli/stdin` and the input stream | The program reads |
| `wasi:cli/stdout` and the output stream | The program writes |

So a component with functions that nobody reaches has the same bytes as one of a module
without them. The [suite](../../tests/compiler/coda/component/README.md) holds the tool to
that. The parts that stay do so as a whole: one load keeps all start data.

The verifier reads the module before anything goes, so a wrong function is an error also if
nobody calls it. What this compiler does not support is none there: `send` or an import from
Linux in a function that goes does no harm.

These are the bytes of whole programs, on 2026-12-26 with wasm-tools 1.264.0 and the
adapter of Wasmtime 52. The adapter always asks for eight interfaces.

| Program | `wasi` and adapter | `compile_wasi` and adapter | `compile_component` | Interfaces |
| --- | --- | --- | --- | --- |
| [example](../../lyren/compiler/examples/example.lyr), which writes a line | 26,450 | 18,563 | 970 | 3 |
| `Hello, sample!` of `lyr new --template s0` | 27,165 | | 1,195 | 3 |
| `//coda/graph:verify` | | 114,471 | 79,128 | 4 |

Without the names of functions, which `wasm-tools strip -a` takes away, the first row has
16,708, 10,123 and 970 bytes. The plain lowerer does not take the last program.

## Streams

The modules in [glue](glue) stand between the program and the streams of WASI 0.2. Their
text is there to read, and [glue.lyr](glue.lyr) has the bytes. The
[WASI checks](../../.x/wasi_tests.lyr) assemble the text and look for it in a component.

- `read` asks the host for up to 4,096 bytes and gives them one by one. The end is -1, and
  the host is not asked again. An error of the stream traps.
- `write` gives each byte to the host at once, so a trap loses nothing. A program that
  writes a lot is slower for it.
- The exchange has a page of its own. The program cannot reach it.

## Calls

The host keeps an instance between two calls. Each call starts with all of the `room`, and
no host goes on after a trap. The memory keeps its bytes, and the budget of `spend` is one for
all calls. `lyr build` lifts its programs without `spend`, since a host has a limit of its
own. `next_coda` never gives memory back, so an instance of its module ends at some point.

## Refusals

The tool prints one line and ends with status 1. N counts the bytes from the start of the
world.

| Line | Reason |
| --- | --- |
| `W1@N` | Another word or sign belongs there |
| `W2@N` | A name is no list of words with `-` between them, each with a small letter in front, or has more than 96 letters |
| `W3@N` | The type is none of those above |
| `W4@N` | The name or the interface is there already |
| `W5@N` | The package has no version, or the interface or its version is unknown. All interfaces have the same version |
| `W6@N` | There are too many functions, inputs or letters |
| `W7@NAME` | The module does not export the function |
| `W8@NAME` | The function has other types than in the world, or an import takes a range or a hidden length |
| `W9@NAME` | The module imports the function, and the world does not. `read` and `write` stand for the streams |
| `P...`, `G...` | The [module](../graph/README.md) is wrong. N counts from the start of the world here too |
| `unsupported ...` | As for [`compile`](../graph/README.md#compile-a-module), for what stays |

## Files

| File | Contents |
| --- | --- |
| [component_main.lyr](component_main.lyr) | The program |
| [room.lyr](room.lyr) | Where it keeps the world |
| [world.lyr](world.lyr) | The world, read from its text |
| [live.lyr](live.lyr) | What stays, and whether the world has what that asks for |
| [outer.lyr](outer.lyr) | The sections around the module |
| [wasi.lyr](wasi.lyr), [glue.lyr](glue.lyr) | The interfaces of the streams, and the small modules in front of them |
| [part.lyr](part.lyr) | One section, and the numbers of its things |

[abi]: https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md
