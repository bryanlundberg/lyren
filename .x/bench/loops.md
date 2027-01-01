# Loops, one question at a time

[Benchmarks](README.md) · [Passes](passes.md)

## Questions about Are We Fast Yet · 2027-01-01

Three loops of the [benchmarks](awfy/README.md) had work in their machine code that looked as
if it could go. Each was tried in the form that leaves it out. An M2 Max ran the two forms in
turns while other builds kept it busy, so the least of the runs counts more than the median.
The optimizer and the lowerer are those of `995a58321a` and the pass
[`apart`](../../coda/graph/apart.md). Nothing here ran on x86-64, where the questions came up.

| Question | Form | Millions of instructions | Millions of cycles, least and median |
| --- | --- | ---: | ---: |
| [`queens`](awfy/queens.lyr): do the eight unrolled rows of `try_row` pay? ([#10081](https://github.com/lyren-lang/lyren/issues/10081)) | Unrolled, as built | 97 | 24.9, 27.4 |
| | A loop, without `unroll` in the list of passes | 150 | 40.1, 43.9 |
| [`nbody`](awfy/nbody.lyr): what do the loop of the pairs and its two products by 56 cost? ([#10080](https://github.com/lyren-lang/lyren/issues/10080)) | The loop, as built | 215 | 44.8, 52.9 |
| | All ten pairs written out, with literal addresses | 182 | 43.4, 51.5 |
| [`mandelbrot`](awfy/mandelbrot.lyr): what do copies between registers cost in `escape`? ([#10079](https://github.com/lyren-lang/lyren/issues/10079)) | As built, without a copy | 117 | 126.2, 134.8 |
| | `c++ -O3 -ffp-contract=off` | 116 | 127.1, 137.0 |

- **Queens.** The loop has 908 bytes less in its object file and takes 1.6 times the cycles.
  The unrolled rows stay. Both forms print `Queens 1000`.
- **NBody.** Written out, the pairs need no counter, no comparison and no product for an
  address. That is more than a carried address could save. It takes 15 % of the instructions
  away and 3 % of the cycles, less than the runs differ among themselves, and adds 1.9 KB of
  code. The division and the square root of each pair decide. So neither form became a pass.
- **Mandelbrot.** An instruction for AArch64 names its result apart from its inputs, so the
  loop has no copy there. With SSE2 each of the three is needed: `zr`, `below` and `zr²` are
  read again behind the operation that would overwrite them. A turn takes 15 cycles for 14
  instructions, since each operation waits for the one before. In a form with three
  `fmov d, d` in that chain the M2 takes 165 million cycles instead of 131, so a copy is not
  free there. Recent x86-64 processors rename it away, which was not measured.
