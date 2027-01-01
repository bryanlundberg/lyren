# One more round

[Coda graphs](README.md#optimize-a-module)

A pass can make something known that an earlier pass waited for. The usual order has most
passes several times for that reason. This page is about the last case that gained something:

```text
@first(n, 1024)                  first(n, p):   ... @second(n, p + 8)
                                 second(n, p):  ... @third(n, p + 8)
```

[`given`](README.md#passes-on-calls) finds that each call of `first` has 1,024 there and puts
the number into the function. Only then `fold` makes 1,032 of `p + 8`, and only then
`second` has a known input. So each round of `given fold` comes one function further. The
usual order had two of them. Programs with frames need more, since
[`frames`](frames.md) comes late and turns places in a frame into such numbers.

Behind the last `uncalled` the order now has

```text
given fold dead line   absorb uncalled line   loads fold hoist dead line
```

The first part takes the inputs and the switches on them, the second one puts functions in
place that became small, and the last one reads and moves what stands beside each other then.

## Why not all passes again

Counts on an Apple M2 Max, by `/usr/bin/time -l`, on 1 January 2027. The columns are the
order without this round, with it, and with a second run of all passes:

| Program | Without | With | All again |
| --- | ---: | ---: | ---: |
| [`cd`](../../.x/bench/awfy/cd.lyr), million instructions | 345.5 | 312.8 | 306.4 |
| [`json`](../../.x/bench/awfy/json.lyr) | 134.6 | 131.8 | 131.7 |
| [`havlak`](../../.x/bench/awfy/havlak.lyr) | 568.2 | 568.7 | 552.8 |

In 25 runs in turn, while other builds ran, `cd` took 89.3 instead of 93.8 million cycles with
the round, and `json` 28.6 instead of 29.8. Of 18 programs of
[AWFY](../../.x/bench/awfy/README.md) and the [library](../../.x/bench/std/), `tally` has 1 %
fewer instructions, and the others are within 0.6 %. What a second run of all passes finds in
`havlak` is open. A second measurement of `cd`, with two
optimizers that differ in this round alone, gave 343.1 and 312.0 million instructions, and
[`json_lines`](../../.x/bench/json_lines.lyr) had 572 with both. The loops in lanes of
[scheduling.coda](../../tests/compiler/coda/graph/modules/scheduling.coda) lose tests that
always hold.

The work of `optimize` in million instructions, and the largest memory of a request:

| Module | Without | With | Memory |
| --- | ---: | ---: | ---: |
| `nbody` | 101 | 106 | 2 MB |
| `json` | 554 | 603 | 3 MB |
| `cd` | 925 | 1,030 | 3 MB |
| `lsp_syntax` of the compiler | 4,111 | 4,371 | 5 MB |
| `coda_lower`, the largest one | 13,385 | 14,120 | 9 MB |

The memory and the number of requests are the same without it. A tool that the two orders
make runs as fast.

## Where it ends

The round is a part of the list, so it comes once and in a fixed place, also in a request
that goes on with the [rest of the list](groups.md#a-pass-in-several-requests). It knows
nothing from before: `given` counts the calls anew, and each pass looks at the code as it is.
Functions that did not change since a pass found nothing there are
[left out](idle.lyr), which bounds the work for an unchanged module.

It does not go on until nothing is left. In
[late_chain.coda](../../tests/compiler/coda/graph/modules/late_chain.coda) three functions
hand the number on, and the round gives the same module as a second run of all passes. In
[longer_chain.coda](../../tests/compiler/coda/graph/modules/longer_chain.coda) four do, and
the last one keeps its input. A chain could ask for as many rounds as it has functions. To
compute `p + 8` in `given` itself would need no round for that, and is left to do.

An earlier place for the round, in front of `unroll`, made `json` 5 % slower. Nobody looked
into the reason yet.
