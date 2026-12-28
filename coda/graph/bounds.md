# Bounds of numbers

[Wire v1](README.md#optimize-a-module)

The pass `ranges` keeps the least and the greatest number of each value of 32
bits, read without a sign. [bounds.lyr](bounds.lyr) says what an operation can
give for the bounds of its inputs, and an edge of a switch tells more:

- On the edge of a case the switch has read that number. If it is the result
  of an operation, that says something about the inputs too, as far as five
  operations back. After `x < 10` has given 1, x is at most 9.
- On the last edge it has read none of the cases.

A `load8` gives a number from 0 to 255, and a `load16` one from 0 to 65535. Behind a
`check` its word is not 0, which says as much as a case of a switch.

This holds in the block behind the edge if no other edge leads there, and in
all blocks below that one. An input of a block can be what any of its edges
gives. The pass goes through the blocks once, so an input of a loop can be any
number.

| Found | Then |
| --- | --- |
| An operation has only one possible result | The literal takes its place |
| An operation gives one of its inputs, such as `x & 15` or `x % 16` for x below 10 | The input takes its place |
| A sum of x cannot wrap | `x + n < x`, the test for that, is 0 |
| The word of a `check` is not 0 | The check goes |
| A number of a switch is left out | Its edge does not count. If one edge is left, the switch takes it |

So a check goes away behind an equal or a stronger one. A division stays as
long as its divisor can be 0. The pass knows nothing about 64 bits. It takes a
limited number of steps for each block, so it can miss a decision in a function
with very many tests.

## Items of a window

A loop that takes four items a round asks for each of them, and `x` and `n` both
vary. [window.lyr](window.lyr) compares such a test with the switches above it:

```text
3 < n        n is at least 4, so n - 3 does not wrap
x < n - 3
x + 3 < n    1, and so are x < n, x + 1 < n and x + 2 < n
```

If `x < n - c` holds and n is at least c, then `x + d < n` holds for each d from 0
to c, and the sum does not wrap. Without the first test `n - 3` can wrap, and the
other tests stay. The pass follows up to four sums and differences with a literal
and looks at the switches of up to 32 blocks above. It does not learn from a
`check` in this way, nor from `x + 3 < n` that x is below n, since that sum can wrap.

## A word between two others

The same walk can put two strict comparisons of unsigned words together. If
`a < m` and `m < n` hold, both `a` and `a + 1` are below `n`. In fact `a + 1`
is at most `m`, so this last addition cannot wrap. With `a = 4`, `m = 5` and
`n = 6`, the next sum `a + 2` already reaches the limit.

The pass remembers one possible middle word. It can meet either comparison
first and still asks each switch whether it suffices on its own. Both uses of
`m` must resolve to the same value. Sums on the way to `a` can wrap. For
instance, `i + 1 < m` and `m < n` tell us that `i + 2 < n`, but `i` itself
could be the greatest word. See [between](../../tests/compiler/coda/graph/modules/between.coda).
