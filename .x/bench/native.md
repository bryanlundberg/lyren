# Generated programs beside C++ and Rust

What a change to native code brings for the [programs of Are We Fast Yet](awfy/README.md)
and how far they still are from the original. All run on the same Apple silicon Mac. That
in C++ is built with `clang++ -O3`. Changes of the passes alone stand in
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
