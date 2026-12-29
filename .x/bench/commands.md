# Commands for WebAssembly

[Benchmarks](README.md) · [The profiles `wasip1` and `wasip2`](../../lyren/build/wasm.md)

How large and how fast a command of Lyren is, beside those that MoonBit and
[Wado](https://github.com/wado-lang/wado) make of the same programs. Each one prints what the
program for x86-64 prints. All numbers are of 2026-12-29.

## Size

In bytes, neither packed nor stripped by another tool. MoonBit has two targets. `wasm` is a
command of WASI Preview 1 too. `wasm-gc` leaves the heap to the engine and asks the host for a
function that prints one character, which only a page or a script can give.

| Program | `wasip1` | `wasip2` | MoonBit `wasm` | MoonBit `wasm-gc` | Wado `-Os` |
| --- | ---: | ---: | ---: | ---: | ---: |
| [hello](../../tests/next/commands/hello.lyr) | 198 | 780 | 3,172 | 368 | 3,426 |
| [pi](../../tests/next/commands/pi.lyr) | 4,678 | 5,420 | 12,607 | 11,188 | 7,541 |
| [gunzip](../../tests/next/commands/gunzip.lyr) | 8,878 | 9,943 | | | 30,233 |
| [`bounce`](awfy/README.md) | 2,269 | | 6,905 | 4,756 | |
| `cd` | 17,177 | | 32,723 | 27,719 | |
| `havlak` | 13,229 | | 16,931 | 15,669 | |
| `json` | 8,233 | | 13,721 | 10,885 | |
| `list` | 2,127 | | 7,021 | 4,480 | |
| `mandelbrot` | 1,747 | | 6,488 | 4,780 | |
| `nbody` | 3,127 | | 9,092 | 13,236 | |
| `permute` | 1,724 | | 6,642 | 4,364 | |
| `queens` | 2,008 | | 6,998 | 4,521 | |
| `sieve` | 1,982 | | 6,231 | 4,127 | |
| `storage` | 2,529 | | 6,693 | 4,292 | |
| `towers` | 2,671 | | 7,182 | 4,858 | |

- `pi` shows a number of 64 bits in as few digits as possible. The tables of powers for that are
  most of the module.
- The first three programs are those of the
  [size comparison](https://github.com/wado-lang/wado/tree/main/wasm-size) of Wado. Its page gives
  26,106 for gunzip, and the compiler of its commit `460d997c` made 30,233 here.
- `json` of Lyren reads its 25,820 bytes from the standard input. MoonBit has them in the
  source, and its number is that of the program without them.
- MoonBit was `moon` 0.1.20261218 with `--release --strip`. Each program runs its benchmark as
  often as [here](awfy/README.md) and prints a line.

## Time

Milliseconds in Node 22.24, the lowest of five runs, for the benchmarks alone:

| Program | `wasip1` | MoonBit `wasm` | MoonBit `wasm-gc` |
| --- | ---: | ---: | ---: |
| `bounce` | 24 | 66 | 23 |
| `cd` | 44 | 293 | 57 |
| `havlak` | 71 | 438 | 100 |
| `list` | 34 | 473 | 22 |
| `mandelbrot` | 36 | 45 | 45 |
| `nbody` | 22 | 29 | 13 |
| `permute` | 37 | 134 | 24 |
| `queens` | 16 | 93 | 20 |
| `sieve` | 24 | 136 | 31 |
| `storage` | 142 | 385 | 79 |
| `towers` | 20 | 151 | 24 |

V8 compiles a function well only after many calls, and it does not change one that already
runs. So a function with a loop [stays a
function](../../coda/graph/webassembly.md#a-loop-that-stays-a-function) if a loop of a program calls
it. With `--no-liftoff` V8 compiles all well from the start, and no time changes by more than
5 ms.

gunzip in Wasmtime 52, with each module compiled before, from the start of the process to its
end:

| Input | `wasip1` | `wasip2` | Wado | `gzip -dc` |
| --- | ---: | ---: | ---: | ---: |
| 13 bytes | 3.2 | 3.4 | 3.8 | 0.9 |
| 516 KB of JSON | 5.0 | 5.0 | 7.1 | 2.3 |
| A program of 7 MB | 70.6 | 72.6 | 83.6 | 49.1 |

## Run it

```sh
mkdir commands && cp -R tests/next/commands commands/app && cd commands
cp app/workspace.lyr .config.lyr && cp app/package.lyr app/.config.lyr
lyr build //app:gunzip --profile one
gzip -c app/gunzip.lyr | wasmtime run .work/one/app/gunzip.wasm | cmp - app/gunzip.lyr
```

[command_tests.lyr](../command_tests.lyr) does this in CI with a copy of the folder, and it fails
if one of the first three programs goes over a bound a little above the table. For the others
take the sources of [awfy](awfy/README.md), whose page also has the ports for MoonBit.
