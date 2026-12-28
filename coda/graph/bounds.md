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

## Bits of a word

[bit_facts.lyr](bit_facts.lyr) describes an i32 by two masks, `(must, may)`. A
word x fits when `x & must = must` and `x & may = x`. Thus `(x, x)` says exactly x,
and `(0, 4294967295)` allows every word. A 1 in `may - must` is a free bit.

- **From an interval.** `between` retains the common leading bits of its ends.
  For 8 through 11 the masks are 8 and 11. For 7 through 8 they are 0 and 15.
  In particular, two even ends do not tell whether every number between is even.
- **Back to an interval.** The masks are unsigned bounds. After `and_bits` the
  result is also at most either operand, and after `or_bits` at least either
  operand. Keep the tighter bound. For `xor_bits` either free input bit makes
  the output bit free. The others are the xor of the two fixed bits.
- **Low bits.** A word differs from `must` by a sum of free bits. If the first
  free bit is at position s, this difference is divisible by 2^s. For a sum,
  take the smaller power of two from the two operands. For a literal product,
  multiply the difference by that literal. A zero difference modulo 2^32
  after scaling fixes the entire word. [The laws](../rules/README.md#proved)
  cover the arithmetic once the input congruences hold.

The operations on masks are pure. [ranges](ranges.lyr) converts its intervals
at each bitwise operation and keeps its usual bounds afterwards. The Wasm
[address calculation](spans.lyr) uses the same rules. [fold](fold.lyr) asks
only at `(p /u 4) * 4`. It follows at most three levels of i32 additions,
literal products and masks. An input, a different operation or the depth
limit gives no information. When `may % 4 = 0`, p is already word aligned.
This says nothing about the size or contents of memory.

To add a rule, check the masks against concrete results in
[suite 52](../../tests/compiler/coda/graph/README.md#passes). Give the consumer
a case where a bit decides the answer and one where it still varies. Facts
learned on a branch hold only on that branch and where it dominates.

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
