# Adjacent counted loops

The [fuse pass](fusion.lyr) finds one pair per function. Run it again
to join more pairs. It accepts countdowns to zero and unsigned ascending
loops with the same initial value, test and unit step. Each loop has one
entry, one header and a single straight-line body. Its first input is the
counter. A jump between them may repeat the initial literal.

The second loop can read its own carried values and inputs available
before the first loop. It cannot take the final state of the first one
as a seed or read it from the body. A shared counter is equal by induction,
including on the zero-trip edge. Put the other inputs of the second
header behind those of the first, append the second body to the first
and take the second exit with both sets of final values. Limit the
original headers to 16 inputs in total.

Both bodies can use total integer operations. Exclude charges, calls,
checks, division, other effects and threaded modules. For an ascending
loop each ordinary word access may also address four times the current
index. A constant exclusive limit in words must fit the declared pages.
The byte intervals of distinct indices are then disjoint, and the
producer still precedes its consumer within an iteration. An unaligned
or shifted access or a potentially trapping load keeps both loops.

## Replay

With the tools from [Try it](../README.md#try-it) and the same shell,
assemble [siblings](../../tests/compiler/coda/graph/modules/siblings.coda).
Compare the resulting graph to [the single loops](../../tests/compiler/coda/graph/modules/siblings_less.coda).

```bash
"$P/coda_asm" < tests/compiler/coda/graph/modules/siblings.coda > "$D/pair.cw"
{ echo 'report fuse'; cat "$D/pair.cw"; } | "$P/optimize"
{ echo 'write fuse'; cat "$D/pair.cw"; } | "$P/optimize" > "$D/one.cw"
"$P/verify" < "$D/one.cw"
{ echo '2000 words 3 2'; cat "$D/one.cw"; } | "$P/evaluate"
```

Expect two changes, 188 to 135 cells, and 2210 from adding 3 through
66 to the seed 2. After sharing addresses and forwarding the store,
[suite 52](../../tests/compiler/coda/graph/remaining_steps.txt) counts
1,353 guest instructions instead of 2,064. For 128 turns of the two
reductions, fusion alone brings 2,830 down to 1,928. The later
[paired reduction](reduction.md#two-accumulators-and-products) leaves 25. These are Wasm engine
steps, independent of the time taken by the host.
