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
gives. For an input of a loop see [below](#rounds-of-a-loop).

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

## Rounds of a loop

The pass goes through the blocks in one direction, and an edge back to a loop comes
from a block that it has not seen yet. So it guesses, see [turns.lyr](turns.lyr):

```text
i = 2; while i < 100 { ... i = i + 1 }

first    i is 2          the way back gives 3, so the upper bound breaks
second   i is 2 or more  the way back gives 3 to 100, and nothing breaks
```

An input has the bounds that the edges into the loop give it. If a way back leaves one of
them, that one becomes 0 or 4294967295, and the pass starts again. Once no bound breaks,
all of them hold in each round, since they held in the one before. Then the pass goes
through the function once more and uses them. Before that it changes nothing. So here
`i - 1` cannot wrap, and the check that it is below 100 goes away.

A step that a run brings along can lead anywhere, and then both bounds break. After four
times without an end an input of a loop can be any number. The same holds in a module of
38,000 units of work or more, since all passes of a request have to fit one budget.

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
and looks at the switches of up to eight blocks above. It does not learn from a
`check` in this way, nor from `x + 3 < n` that x is below n, since that sum can wrap.
