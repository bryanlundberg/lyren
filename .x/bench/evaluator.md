# What a run of the evaluator keeps · 2026-12-27

Until now the [reference evaluator](../../lyren/interpret/) asked anew at every use what a
name, a pattern or a call stands for, and walked a value to see whether something in it
moves or drops. It now [keeps these answers](../../lyren/interpret/README.md#what-a-run-keeps).

Four x86-64 cores under Linux with nothing else on them. The run filter alone, 11 runs of
either in turn, median in milliseconds. Both filters were built here with a limit of 200
million steps, so that these programs end by themselves or at another limit, where the
usual limit of 2 million steps would stop some:

| Program | Before | After | |
| --- | ---: | ---: | ---: |
| [map/walks](../../tests/next/map/walks.lyr) | 1,013.9 | 203.3 | 5.0 |
| [map/many](../../tests/next/map/many.lyr) | 19.5 | 5.0 | 3.9 |
| [hash_maps/walks](../../tests/next/hash_maps/walks.lyr) | 236.8 | 144.8 | 1.6 |
| [budget](../../tests/next/budget.lyr) | 202.2 | 125.0 | 1.6 |
| [heaps/walks](../../tests/next/heaps/walks.lyr) | 183.9 | 124.2 | 1.5 |
| [hash_maps/laws](../../tests/next/hash_maps/laws.lyr) | 180.8 | 124.3 | 1.5 |
| [heaps/laws](../../tests/next/heaps/laws.lyr) | 220.7 | 156.8 | 1.4 |
| [deques/walks](../../tests/next/deques/walks.lyr) | 210.6 | 149.4 | 1.4 |
| [encoding/json/numbers](../../tests/next/encoding/json/numbers.lyr) | 31.5 | 25.8 | 1.2 |
| [hello](../../tests/next/hello.lyr) | 0.6 | 0.5 | |

`lyr exec` also reads, checks and prints. 21 runs of either in turn, with the usual limits:

| Program | Before | After |
| --- | ---: | ---: |
| map/many | 35.1 | 20.7 |
| budget | 162.8 | 103.8 |
| text/patterns | 23.2 | 16.1 |
| heaps/walks | 225.0, ends at the limit on steps | 192.2, gives its value |
| encoding/json/numbers | 102.6 | 94.6 |
| hello | 3.2 | 3.0 |

Programs that run for a few milliseconds gain nothing, and neither do `--coverage` and
`--mutate` of the small suites in [tests/coverage](../../tests/coverage/).

## Steps and fuel

A step is counted where a walk or a lookup takes long. Those that now read an answer take
none, so a run may end later at its limit than it did. The native fuel of a step fell too.
At the limit on steps, `call_budget` of the [execution
suite](../../tests/compiler/execution/README.md) had 3% of the fuel left and has 22%,
`trace_budget` had 1% and has 17%. A run out of fuel gives no result at all.

## Comparison

The filters before and after ran 3,657 requests that the suites of this repository send.
They also ran the 10,663 `.lyr` files that the parse filter reads and the 8,289 programs in
[lyren/.x/tests](../../lyren/.x/tests/), without asking the checker. They gave the same
outcome, value, events and drops except where

- a run came to the limit on steps before and now gets further, with the same events up to
  there,
- the filter before ran out of fuel without a result, which each of these 16 runs now has. Four
  of them are the new cases of the execution suite.

Two of the files end without a result before and after.

A build of the filter that also walks the value each time it reads a kept answer found no
answer that differs. With a store that does not start a new round, or a drop
that is not counted, it does.

## Fewer questions for each evaluation · 2026-12-28

A [profile by function](../profile/README.md) of the run filter was flat. What it did show
were questions whose answer the caller had already, or that most values need not ask:

- `evaluate` read the mark of a name, and `evaluate_name` read it once more and compared it
  with each scalar. A name without a mark now skips both.
- `operands` asked three times whether the evaluator runs one scalar.
- A number, a text or a truth value went through a comparison with every kind of value
  before it turned out to own nothing, to drop nothing or to need a plain copy.
- A call of a member of `vec` and a division searched the frame for a local with the
  name of the word, although the form of the call says that there is none.
- A match looked at all its arms for a guard each time.

Instructions of `next_run` in millions as x86-64 code, counted by callgrind of valgrind 3.19.
`60dfddf86` stands alone and with these changes on top. The input is what `lyr exec` sends,
and for the two budgets of the [execution suite](../../tests/compiler/execution/README.md)
their tree with request `L`:

| Program | Input, SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [heaps/walks](../../tests/next/heaps/walks.lyr) | `8d5b48363af8` | 1,147.9 → 967.8 | −15.7 % |
| [hash_maps/walks](../../tests/next/hash_maps/walks.lyr) | `aa0c31dc3d6b` | 1,200.5 → 1,023.3 | −14.8 % |
| [trace_budget](../../tests/compiler/execution/cases/trace_budget.lyr) | `8c4a3bb1d1d6` | 1,287.6 → 1,142.3 | −11.3 % |
| [call_budget](../../tests/compiler/execution/cases/call_budget.lyr) | `9eefc7af6419` | 1,140.9 → 1,019.2 | −10.7 % |
| [budget](../../tests/next/budget.lyr) | `d6e7fbb68ff6` | 889.7 → 801.4 | −9.9 % |
| [map/walks](../../tests/next/map/walks.lyr) | `aeb94de78792` | 1,166.7 → 1,054.7 | −9.6 % |
| A program that reads JSON | `fdee818b84b5` | 46.9 → 42.6 | −9.1 % |
| [hello](../../tests/next/hello.lyr) | `3196ab76aa88` | 0.0498 → 0.0481 | −3.5 % |

The host was busy, so there are no times.

A run takes the same steps as before. The trace starts with the registers, which hold their
number, so equal bytes show that too.

Both filters gave the same bytes and status for each of the 12,386 `.lyr` files here that the
parse filter reads: with request `T`, with and without the answers of the checker, with
request `K`, and once more with a limit of 400 steps, which stopped 400 of the runs. The
few runs that end without a result do so before and after.
