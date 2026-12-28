# Passes, one change at a time

[Benchmarks](README.md) · [Older measurements](optimizer.md)

Each section has what one change to a pass or a lowerer brings to whole programs.

## Addresses of adjacent fields · 2026-12-28

In [NBody](awfy/nbody.lyr), two halves of a number have addresses `p` and
`p + 4`. Going from bytes to words and back hid that distance. For an i32
with two low bits known to be zero, [fold](../../coda/graph/fold.lyr) now
cancels the unsigned division by four and multiplication by four. The
[rule](../../coda/rules/fold.lyr) is about the address alone. A load still
needs the [same memory state](../../coda/graph/checks.md#what-a-load-knows).
The [tests](../../tests/compiler/coda/graph/modules/field_words.coda) include
a store one byte into a word, where rounding changes the address.

On an M2 Max with macOS 26.6.2, take the input of `optimize` from
`lyr build --dialect full .x/bench/awfy/nbody.lyr` at `236a9ceed`. Run
the same `wide bare lanes` request with both optimizers, lower both results
with the original `aarch64_macos` and link with `cc`. Run with
[request.json](awfy/request.json) under `/usr/bin/time -l`. After one warm
pair, 12 pairs in alternating order gave these medians including startup.
The output agreed in every pair.

| Program | Millions of instructions before and after | Time before and after | Median time change per pair |
| --- | ---: | ---: | ---: |
| NBody | 789 to 611 | 56.9 to 46.7 ms | −17.6% |
| Bounce | 526 to 399 | 52.0 to 41.9 ms | −19.4% |

NBody has 164 checks left from 190. Of 34 modules in the two benchmark
suites, 25 came out byte for byte the same. On `spans` the first 12 pairs
took 3.3% longer and another 24 took 0.6% less. On `finds` the second run
still took 0.6% longer with 0.07% more instructions. The optimizer itself
took 0.07% fewer instructions for NBody and 0.21% more for Bounce.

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

## Fields of records read again · 2026-12-28

[`loads`](../../coda/graph/checks.md#stores-beside-a-word) takes the word of an earlier access for
loads of every width, and also behind stores to other fields of the same record. Before, only
`load32` and `load8` could go, and each store ended what was known. These are modules of
[next_coda](../../lyren/coda/README.md) as in the table above, where `main` gives the number in
place of the text. An Apple silicon Mac, the median of 9 runs, in millions:

| Program | Loads in the module | Instructions | Cycles | `clang++ -O3`, instructions |
| --- | ---: | ---: | ---: | ---: |
| `nbody` | 305 → 106 | 575.6 → 337.9 | 160.5 → 61.6 | 118 |
| `bounce` | 51 → 26 | 485.2 → 368.1 | 109.0 → 77.2 | 170 |

`mandelbrot` and `sieve` have no such loads. Of 19 other programs only two heapsorts changed, by 2
percent. In `nbody` the address and the length of the `vec` are still read again behind each
store, since their place is not at the same value as the elements.
