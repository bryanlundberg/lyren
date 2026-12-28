# What a check of a unit takes · 2026-12-27

Four x86-64 cores under Linux with nothing else on them. The tools before are those of
`ddf7112f6`. Both sets came from the same boot script, ran in turn and gave the same bytes.

`lsp_check` reads the tree of a file with all that it imports and writes the checked image.
41 runs of either, median in milliseconds, and the instructions in millions:

| Program | Before | After | | Instructions | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| [encoding/json/numbers](../../tests/next/encoding/json/numbers.lyr) | 16.20 | 11.69 | 1.39 | 129.0 | 76.1 |
| [hash_maps/groups](../../tests/next/hash_maps/groups.lyr) | 9.02 | 6.36 | 1.42 | 68.8 | 41.4 |
| [map/few](../../tests/next/map/few.lyr) | 6.17 | 4.51 | 1.37 | 44.7 | 27.4 |
| [hello](../../tests/next/hello.lyr) | 0.71 | 0.64 | 1.11 | 0.31 | 0.15 |

`lsp_settle`, which writes the verdict, takes 3.90 ms in place of 4.35 for the first
program and 2.18 in place of 2.35 for the second, with a sixth fewer instructions. The
others stay.

`lyr exec` also reads the files, runs the program and prints. 21 runs of either in turn, each
in a checkout of its own, since it keeps files that belong to its tools:

| Program | Before | After | |
| --- | ---: | ---: | ---: |
| map/few | 13.2 | 11.5 | 1.14 |
| hash_maps/groups | 21.7 | 19.0 | 1.14 |
| map/many | 16.6 | 15.1 | 1.10 |
| encoding/json/numbers | 79.2 | 72.2 | 1.10 |
| [heaps/walks](../../tests/next/heaps/walks.lyr) | 180.1 | 175.3 | 1.03 |
| hello | 2.9 | 2.9 | 1.00 |

`heaps/walks` spends its time in the evaluator. `lyr build` of three programs takes 52.5 ms
in place of 56.2, 23.4 in place of 24.3 and 24.1 in place of 25.6.

## Where it comes from

Two changes come together. Each alone gives, for `encoding/json/numbers`:

| `lsp_check` with | Median | Instructions | Bytes |
| --- | ---: | ---: | ---: |
| Neither | 16.2 | 129.0 | 1,218,339 |
| The new sources of the checker | 14.2 | 108.4 | 1,224,128 |
| The new passes | 13.5 | 101.1 | 1,191,052 |
| Both | 11.7 | 76.1 | 1,077,008 |

**The passes left the largest tools out.** `lsp_check`, `next_generate` and `next_coda` were
too much for some passes, and a boot leaves out [what does not
fit](../../lyren/build/native_darwin.md#a-pass-that-is-too-much). For `lsp_check` that were
all four runs of `thread`, both of `inputs`, `checks` and `frames`. A pass on single
functions now [goes on in the next
request](../../coda/graph/groups.md#a-pass-in-several-requests), so `frames` alone is left
out of it. `given` has room for the inputs of these tools, and knows the address of the checker's
memory in each function. An earlier try found that this
[brings nothing](optimizer.md#numbers-that-every-call-gives--2026-12-26). The passes that use
such a number were among those left out.

| Tool | Instructions | After | Bytes | After |
| --- | ---: | ---: | ---: | ---: |
| `next_generate`, a program with a map | 48.0 | 34.5 | 1,419,778 | 1,214,231 |
| `next_coda`, the same | 31.6 | 25.6 | 1,122,548 | 968,640 |
| `next_groups`, the same | 8.3 | 7.9 | 162,506 | 165,298 |

Their times get 1.19, 1.04 and 1.05 times shorter.

**One number was not known.** `lsp_check` and `lsp_settle` took memory of one of several
sizes, since requests about indices need more. A function that gets one of them knows
neither, and then each access asks for the end of the memory. Both take the largest size
now. On an earlier commit that made 1,055,191 bytes and 79.0 million instructions of
1,159,196 and 88.8. The passes gave up such numbers, too, once
[a function got too large](../../coda/graph/embed.md).

A size that stands behind a long chain of definitions gets lost as well. `inline` takes away
one of them in each run, and five more made 83.5 million of 75.4. So the offsets behind the
arena of the checker [count from one place](../../lyren/elaborate/index_trace.lyr).

**The checker asks less often.** The walks and the [verdicts](../../lyren/elaborate/README.md)
stay the same:

- A walk marked types in a table for 32,768 of them, and every 255 walks all of it was
  cleared. Now only the part that had types since the last time is.
- Most units have no type with a duty, no open numeral in a statement and no failure so far.
  One word tells each of these, where a walk over a type or a list of them did before.
- Each step asked for a verdict, the limit on steps and the stack. A verdict now also puts
  the count of steps past its limit, so one comparison does for two.
- The joins of effects return early where one side is empty or both are the same.

## Comparison

Both sets of tools read the 28,076 tree images that the suites and the files of this
repository gave, and those of the 524 files below [tests/next](../../tests/next), for the requests of `lsp_check`, `lsp_settle`, `next_groups`,
`next_coda`, `next_module` and `lsp_names`. No answer differs.

## A unit without the rest of the library

Most of a unit is the library. `map/few` has 0.7 KiB of its own and 29 KiB of four modules,
and the check of these alone took 95 percent of the time. The answers for them could stay in
a store, but a program names a small part of a module. So now
[the driver leaves out](../../lyren/build/next.md#modules-and-files) what the unit does not
name, which it did before for units of more than 96 KiB. No store has to know when it is out
of date.

The driver before is that of `d5a8c8f06`. The filters are the same bytes in both sets.
101 runs of `lyr exec` in turn, 31 for the last two, median in milliseconds, and the
instructions of `lsp_check` in millions:

| Program | Before | After | | `lsp_check` | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| [heaps/errands](../../tests/next/heaps/errands.lyr) | 11.9 | 6.1 | 1.95 | 25.3 | 4.4 |
| map/few | 11.5 | 8.3 | 1.39 | 28.4 | 14.7 |
| map/many | 15.0 | 12.1 | 1.23 | | |
| hash_maps/groups | 18.2 | 14.8 | 1.23 | 42.1 | 27.3 |
| [text/patterns](../../tests/next/text/patterns.lyr) | 14.3 | 14.1 | 1.02 | | |
| hello | 2.9 | 2.9 | 1.00 | | |
| encoding/json/numbers | 74.9 | 58.4 | 1.28 | 53.1 | 53.1 |
| heaps/walks | 169.6 | 162.4 | 1.04 | | |

The unit of `encoding/json/numbers` was long already. There only the driver is faster: it
takes 48.4 million instructions in place of 297.6. It looks for the words with
[a table of bytes](../../lyren/cli/named.lyr) now and reads each declaration once, where it
read the unit again for each round of names. For `map/few` the driver takes 11.9 million in
place of 7.2, and `lsp_check` alone saves 13.7. `lyr build` of three
programs takes 47.7 ms in place of 49.9, 22.1 in place of 22.1 and 20.6 in place of 23.1,
and writes the same executables.

**What a store could still save.** What is left of the library takes 2.1 of the 2.5 ms of
`lsp_check` for `map/few` and 4.1 of 4.6 for `hash_maps/groups`. A store of the state behind
the library would save less than that, since the state has to be read again, and each program
names other declarations.

`lyr check` gives the same answers for the 802 programs that this repository has in the full
dialect, but for [units/given](../../tests/next/units/given.lyr), which the driver before
refused: it lost a name that an import changes. So does `lyr exec`, but for 20 programs that
stop at the limit on steps. They stop at a later place, since a unit with fewer definitions
takes fewer steps.

## One verdict for a run or a build · 2026-12-28

`lyr exec` and `lyr build` asked `lsp_settle` twice at the same time: request `W` for the
verdict and request `E` for the solution that the evaluator and the generators read. Both
make the same checks, and `E` writes only for a unit that passes them. So
[the driver](../../lyren/cli/next.lyr) now asks `E` alone and takes its answer for the
verdict. If there is none, `W` runs behind it and says what is wrong. Each change that
`lyr test --mutate` tries in a suite of the full dialect goes the same way.

An Apple M5 Max with macOS 27.2, the driver before is that of `64349513a`, and the filters
are the same bytes in both sets. Instructions of all filters that a command starts, in
millions as `/usr/bin/time -l` counts them, of which 12 start each process:

| Command | Runs of `lsp_settle` | After | Instructions | After | |
| --- | ---: | ---: | ---: | ---: | ---: |
| `lyr exec` of encoding/json/numbers | 2 | 1 | 578.2 | 511.7 | −11.5 % |
| `lyr exec` of map/few | 2 | 1 | 262.6 | 243.3 | −7.3 % |
| `lyr build` of [the flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) | 2 | 1 | 1,003.9 | 942.9 | −6.1 % |
| `lyr test --mutate` of [coverage/full/changes](../../tests/coverage/full/changes.lyr) | 122 | 61 | | | |

The two runs were side by side, so this frees a processor and brings little on the clock.
The machine was busy, so there are no times. A unit that fails a check of `lsp_settle` pays
for it, since the second run now waits for the first one. `lyr check` of a unit without
`comptime` and the editor ask for the verdict alone, as before.
