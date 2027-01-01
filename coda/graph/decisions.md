# Why a pass left something as it is

A [report](README.md) counts what a pass has changed. For a hot loop the question is often
the other one: did the pass see it, and what was in the way? An optimizer made from
[decisions.files](decisions.files) says that for two kinds of passes: `hoist`, which moves
instructions out of loops, and `embed`, `absorb` and `spare`, which write a function in place
of its calls. Its list, the list of [origins](origins.md) and an empty line behind each stand
in front of the answer. That is the one of the usual optimizer, byte for byte.

```bash
.x/join.sh coda/graph/decisions.files > why.lyr   # compile it with the wide C0, as optimize
printf 'write hoist embed\n' | cat - module.cw | ./why
```

For [decided.coda](../../tests/compiler/coda/graph/modules/decided.coda) the list has

```text
hoist 1 @loops 1.0 loop 1 done from @loops 1.0
hoist 1 @loops 1.1 loop 1 stays legality varies from @loops 1.1
hoist 1 @loops 1.2 loop 1 stays legality memory from @loops 1.2
embed 2 @main 0.1 @turning stays shape turns from @main 0.1
embed 2 @main 0.2 @middle stays cost copies from @main 0.2
sum loops stays legality varies 4
sum calls stays cost copies 7
lines 17
```

A line has these parts:

| Part | Meaning |
| --- | --- |
| `hoist 1` | The pass, and its place in the request. The same pass with another number is another round |
| `@loops 1.0` | The function, and the block and the index of the instruction in the code that the pass had, as in the lists of origins |
| `loop 1` or `@turning` | The first block of the loop, or the function that the call names. `loop` without a number stands for a loop that stays as a whole |
| `done` or `stays` | What became of it |
| `legality varies` | The kind of the reason, and the reason |
| `from @main 0.1` | The places of the instruction in the module of the request, see [origins.md](origins.md) |

The instructions of a loop come once for each loop around them that the pass tries. Literals
have no line, as they only move with what reads them, and neither has a call of an import.

| Kind | Reason | What was in the way |
| --- | --- | --- |
| `legality` | `acts` | It writes, traps or calls |
| | `memory` | It reads, and nothing proves that each turn finds the same there |
| | `varies` | An input of it changes in the loop |
| `cost` | `tested` | It is a comparison right in front of the test that reads it |
| | `caller` | A call stays in the loop, so each value that lives across it needs a place |
| | `heavy` | The function does much more than a call |
| | `copies` | Copies at all calls would bring too much code |
| | `cold` | It only pays in a loop, and this call is in none |
| `limit` | `full` | Twelve values have moved out of this loop |
| | `blocks` | The function has too many blocks |
| | `budget` | The module may not grow any more in this pass |
| | `crowded` | The caller would get too many blocks |
| `shape` | `entry` | No single block leads into the loop by a jump |
| | `turns` | The function has a loop or calls itself |
| | `feature` | The function needs a feature of the processor that its caller does not ask for |

The sums count all candidates of a request, and a request has at most 20,000 lines. With more
the last line is `lines 20000 of 31250`. A request that stops early, as `some` and `all` may,
has a list for what it did, and the next one goes on with its own.

## From a hot loop to a decision

`tak` of [list.lyr](../../.x/bench/awfy/list.lyr) is where that benchmark spends its time.
With `all`, its list has on 2027-01-01

```text
embed 16 @tak 2.4 @shorter stays shape turns from @tak 2.4
hoist 90 @tak 2.0 loop stays shape entry from @tak 2.1
hoist 90 @tak 4.0 loop stays shape entry from @shorter 5.end @tak 2.4
```

So `embed` did not take `shorter`, as it has a loop. A later pass brought that loop into
`tak`, which the two places of the last line say. `hoist` then saw both loops, but
several ways lead into each, so it moved nothing out of them.

To get there from a source, the [lists of ranges](../../lyren/coda/origins.md) of `next_coda`
say which places of a module a line of the source became, and `from` has those places.

## What it costs

The passes tell [decisions.lyr](decisions.lyr) what they decide. That module does nothing, so
the usual optimizer has no work, no functions and no data for it.
[decisions.kept.lyr](decisions.kept.lyr) has the same names and asks behind the last round of
a loop, and behind the choice of calls, what the pass had asked before. It writes each line at
once and keeps one byte for each function and the sums.

For Havlak of [AWFY](../../.x/bench/awfy/README.md), a module of 27,692 bytes, `all` takes 437
million instructions and 3.1 MiB in the usual optimizer, and 546 million and 3.6 MiB in this
one, on macOS arm64. The [suite](../../tests/compiler/coda/graph/remembered.md) compares the
answers of both for every module of the graph suites.
