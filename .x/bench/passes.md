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
