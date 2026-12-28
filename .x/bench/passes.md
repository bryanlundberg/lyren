# Passes, one change at a time

[Benchmarks](README.md) · [Older measurements](optimizer.md)

Each section has what one change to a pass or a lowerer brings to whole programs.

## Tests of tests · 2026-12-28

On an Apple silicon Mac, built by `lyr build --dialect full` with the tools of one boot and two
optimizers: the one of `50381946c4`, and the same with the row of
[`shorter`](../../coda/graph/shorter.md) for `t = 1`, where t is itself a comparison. The
millions of instructions are the least of 5 runs of [Are We Fast Yet](awfy/README.md):

| Program | Before | After |
| --- | ---: | ---: |
| `mandelbrot` | 168.4 | 160.4 |
| `cd` | 1,409.7 | 1,389.8 |

The other ten differ by at most 0.15 percent, and all print the same as before.

## Comparisons turned round · 2026-12-28

`shorter` also looks through `t xor 1`, which [next_coda](../../lyren/coda/README.md) writes for
`x ≤ y`. It does not take these programs with the text that they print, so here `main` gives the
number. An Apple silicon Mac, one lowerer, the least of 5 runs, in millions of instructions:

| Program | Before | After |
| --- | ---: | ---: |
| `sieve` | 1,288.8 | 1,188.6 |

`bounce` and `nbody` have no such comparison in a loop and stay the same.

## Literal addresses on AArch64 · 2026-12-28

An instruction for AArch64 holds an address up to 4,095 times the width of its access. The lowerer
used that below 4,096 bytes only and put every other literal into a register. Since #4654 it takes [all that
fit](../../coda/arch/aarch64/README.md#memory-and-streams). These are modules of
[next_coda](../../lyren/coda/README.md), where `main` gives the number in place of the text. An
Apple silicon Mac, the same optimized modules, the least of 3 runs, in millions of instructions:

| Program | Before | After |
| --- | ---: | ---: |
| `sieve` | 1,189.1 | 1,032.5 |
| `bounce` | 499.2 | 484.7 |
| `nbody` | 565.5 | 549.5 |

The programs of [Are We Fast Yet](awfy/README.md) that the generator for S0 makes have few such
addresses and differ by at most 0.8 percent.

## Bits of floats on x86-64 · 2026-12-28

The lowerer of `cc3ddd057` and the same with
[words that are the bits of a float](../../coda/arch/x64/README.md#words-that-are-the-bits-of-a-float)
in `xmm` registers, on the same optimized modules of [Are We Fast Yet](awfy/README.md). These are
counts in the program, since no processor of this kind was at hand to measure time:

| Program | Moves between the two kinds of register | All instructions | Bytes |
| --- | ---: | ---: | ---: |
| `nbody` | 78 → 55 | 6,000 → 5,983 | 26,696 → 26,640 |

`cd` keeps its 239 moves and `mandelbrot` its 3. The other programs that were looked at, `json`,
`havlak`, `bounce`, `storage` and `list`, have none. AArch64 had
[gained 6 percent](../../coda/arch/aarch64/README.md#measuring-carried-floats) on its `nbody`.
