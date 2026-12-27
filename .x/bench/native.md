# Generated programs beside C++ and Rust

What a change to native code brings for the [programs of Are We Fast Yet](awfy/README.md)
and how far they still are from the original. All run on the same Apple silicon Mac, unless a
section says otherwise. That in C++ is built with `clang++ -O3`. Changes of the passes alone stand in
[optimizer.md](optimizer.md).

## Floating numbers in hardware · 2026-12-27

A generated program called a function on bits for each operation on an `f32` or an `f64`.
The lifter now [knows these functions](../../coda/lift/README.md#floating-numbers) and
writes one instruction for each sum, difference, product, quotient and comparison. The
least of 3 runs, in user milliseconds and in millions of instructions:

| Program | Before | After | C++ |
| --- | ---: | ---: | ---: |
| `mandelbrot` | 475 ms, 12,308 | 142 ms, 734 | 17 ms, 145 |
| `nbody` | 3,259 ms, 79,792 | 988 ms, 20,934 | 8 ms, 118 |
| `cd` | 580 ms, 16,878 | 194 ms, 6,545 | 19 ms, 452 |

The rest of `nbody` is `math.sqrt`, a hundred operations of the library in place of one
instruction, and numbers that go through memory and through integer registers.

The results are the same bits. 200,000 drawn rows of two `f32` and two `f64`, with NaNs,
infinities, subnormal numbers and results near the ends of the range, gave the same for all
fourteen operations in native code, in the functions on bits and in a model with exact
fractions.

## One NaN by the processor · 2026-12-27

On aarch64 a comparison of each result with itself and a choice followed every operation,
to give a NaN the bits of the format. A [bit of its mode](../../coda/arch/aarch64/README.md#floats)
now does that, so three instructions remain of eight. The least of 5 runs, in millions of
instructions and of cycles:

| Program | Before | After | C++ |
| --- | ---: | ---: | ---: |
| `mandelbrot` | 734, 613 | 467, 587 | 145, 75 |
| `nbody` | 20,937, 4,255 | 19,490, 4,104 | 118, 36 |
| `cd` | 6,545, 844 | 6,379, 832 | 452, 82 |

Few cycles go with them, since the processor did both beside the next operation. What an
operation waits for are the moves between the integer registers and the others.

## Floats in registers and whole words · 2026-12-27

This one is x86-64: an Intel Core Ultra 7 155H under WSL2, where every process ran on the same
processor. The compiler before is the one of `4e4ed129e`. The least of 15 runs in turn and in
brackets the median, in milliseconds with the start of the process. The third column has the
new compiler with the sources from before, and the fourth the new sources, too:

| Program | Before | The compiler | And the sources |
| --- | ---: | ---: | ---: |
| `json` | 547.5 (594.6) | 40.7 (47.5) | 40.4 (45.3) |
| `cd` | 303.8 (338.1) | 125.7 (135.7) | 117.4 (137.6) |
| `havlak` | 189.6 (210.0) | 123.4 (132.1) | 123.4 (133.3) |
| `bounce` | 158.0 (177.0) | 31.7 (41.1) | 29.8 (35.3) |
| `list` | 92.1 (108.5) | 86.0 (110.3) | 93.7 (107.2) |
| `mandelbrot` | 124.0 (139.5) | 52.7 (64.4) | 49.4 (63.0) |
| `nbody` | 1,046.0 (1,144.0) | 24.5 (28.5) | 23.5 (28.1) |
| `permute` | 57.0 (67.0) | 62.0 (72.8) | 48.4 (56.5) |
| `queens` | 59.9 (68.5) | 56.3 (66.6) | 39.7 (48.5) |
| `sieve` | 92.9 (120.3) | 96.5 (121.3) | 74.3 (93.8) |
| `storage` | 371.7 (411.5) | 323.8 (347.1) | 325.5 (354.6) |
| `towers` | 138.7 (152.9) | 54.9 (65.4) | 48.8 (53.8) |

The sources of `json`, `cd`, `havlak`, `list`, `mandelbrot`, `nbody` and `storage` are the same, so
their last two columns show how much a measurement differs. With the sources from before,
`permute` and `sieve` gain nothing.

- **The input.** The lifter refused `host_read`, so `json` went on without Coda. It is a
  [call of the system](../../coda/lift/README.md#processes) in a module now.
- **The square root** is [one instruction](../../coda/lift/README.md#floating-numbers).
- **Floats** lived in registers for them from one operation to the next. A first form of that
  made these times. The [registers of both processors](../../coda/machine/README.md) took its
  place, see [below](#words-with-the-bits-of-a-float--2026-12-28).
- **Whole words.** A program knows words of 32 bits, so an `f64` went through the memory in
  two halves. [`pairs`](../../coda/graph/README.md#optimize-a-module) makes one access of two.
- **Loads.** [`loads`](../../coda/graph/checks.md) goes on behind a store that cannot be at the same
  place, since the difference of the two addresses is known.
- **Loans.** A loan of an [element](../../lyren/generate/owners.md) took a cell for each of its words and
  copied them back. Now the words stay where they are.

What was tried and left out: the values that live across a call were computed again or loaded
once behind it, in place of a slot for their whole life. All twelve programs took the same
time as before to within what two runs differ.

## Checks that an access makes · 2026-12-27

The same machine and the same way to measure, 15 runs in turn. Before is the state of the
section above. The compiler alone has the sources from before:

| Program | Before | The compiler | And the sources |
| --- | ---: | ---: | ---: |
| `json` | 40.7 (47.0) | 30.5 (37.0) | |
| `cd` | 122.1 (135.3) | 106.1 (121.9) | |
| `havlak` | 115.1 (133.3) | 104.5 (128.6) | |
| `bounce` | 33.4 (42.3) | 32.7 (41.5) | |
| `list` | 95.5 (111.8) | 73.4 (104.8) | |
| `mandelbrot` | 48.2 (55.6) | 38.7 (45.8) | |
| `nbody` | 25.1 (32.2) | 25.1 (31.0) | |
| `permute` | 52.3 (59.8) | 35.7 (39.6) | |
| `queens` | 41.3 (49.4) | 26.5 (30.5) | 20.3 (24.1) |
| `sieve` | 81.3 (87.3) | 60.4 (69.5) | 40.7 (48.5) |
| `storage` | 322.7 (359.0) | 294.1 (333.0) | 247.9 (283.3) |
| `towers` | 47.4 (53.2) | 34.9 (41.9) | |

`nbody` and `bounce` gain nothing.

- **Checks.** The memory of a program lies [at the end](../../coda/lift/README.md#the-end-of-the-memory)
  of that of its module, so the processor makes [most checks](../../coda/arch/x64/README.md#checks-that-an-access-makes)
  of an address by itself.
- **Loops** with a short head [decide at their end](../../coda/arch/x64/README.md#loops).
- **Functions that call each other** stay [apart](../../lyren/generate/lowering.md). As one S0
  function they took their inputs from other places in each call.
- **Room for calls.** Only a function whose depth is unknown
  [asks for it](../../lyren/generate/program.md).

What was tried and left out: one more round of `gather` at the end of the passes. It writes
`push` of `nbody` in place of its two calls and halves the instructions of that loop, and
the time stayed the same, as that of the seven other programs that were measured. Without the
tests for a NaN the loop took about 3 ms less, but the bits of a NaN are part of the language.

`list` follows two addresses for each item, since a box is a slot that names another slot.

## Words with the bits of a float · 2026-12-28

The same machine, 15 runs in turn, the least and in brackets the median. Coda got registers for
floats and vectors on both processors, which took the place of the first form above. The
first row is `4e4ed129e`, and each row below it has the change of the ones above, too:

| State | `mandelbrot` | `nbody` |
| --- | ---: | ---: |
| Before all of it | 106.6 (124.9) | 1,000.2 (1,063.4) |
| The changes above with the new registers | 113.4 (122.5) | 59.6 (70.5) |
| `fold` takes `bits` and `from_bits` of each other away again | 52.7 (59.9) | 30.1 (33.1) |
| Words with the bits of a float are in float registers | 47.1 (49.9) | 22.9 (26.2) |
| A block gets a float in place of its bits | 38.3 (46.9) | 24.8 (27.9) |

The last row is also the newest state of the compiler. `nbody` gains nothing by it, as its
medians lie within what two runs differ.

- **Words.** An access has words and no floats, so a number went from one kind of register to
  the other at each load and store. Now [the word is there from the start](../../coda/arch/x64/README.md#words-with-the-bits-of-a-float).
  On x86-64 alone so far.
- **Inputs.** A program keeps its floats as words over the edges of a loop. If all uses
  want the float, [the input is one](../../coda/graph/shorter.md#floats-that-a-block-gets).

All of it together, with the sources from before for the first column:

| Program | `4e4ed129e` | Now |
| --- | ---: | ---: |
| `json` | 501.3 (571.6) | 32.6 (38.3) |
| `cd` | 298.9 (321.8) | 96.6 (105.6) |
| `havlak` | 187.2 (209.5) | 102.7 (121.6) |
| `bounce` | 160.8 (176.0) | 29.7 (39.0) |
| `list` | 79.4 (97.1) | 69.4 (82.2) |
| `mandelbrot` | 113.7 (124.7) | 39.8 (45.6) |
| `nbody` | 1,045.5 (1,065.7) | 23.0 (28.5) |
| `permute` | 59.0 (65.7) | 37.2 (43.9) |
| `queens` | 53.7 (64.6) | 16.5 (19.0) |
| `sieve` | 100.3 (108.8) | 40.5 (44.8) |
| `storage` | 350.3 (388.9) | 245.5 (271.7) |
| `towers` | 134.9 (149.4) | 40.5 (44.8) |
