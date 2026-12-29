# Other widths and exact numbers

## Integers of any width up to 128 bits

An integer is as many words as its bits need, the lowest first, and its highest word is
cut to the rest after each operation, as a `u8` is. So a `u24` is one word and an `i33`
two. A signed one keeps copies of its sign above its bits. The functions that a program
writes for `u128` serve these widths too, as `sum_i33`.

`div` and its siblings take a number of 33 to 64 bits as a `u64` or an `i64` and a
longer one as a `u128` or an `i128`, since the zeros or signs above its bits make it the
same number there. The absolute value of a remainder is less than that of its divisor
and an unsigned quotient is no more than its dividend, so neither is cut. A signed
quotient is, for the least number by -1.

The numerals of a type below eight bits can cover it, so a match on a `u1` with arms for
0 and 1 needs no other one.

## Exact numbers

A `nat` is 160 bits and an `int` 160 with its sign, inline and without storage, which
holds every number of a fixed width here. Nothing wraps: `+`, `-` and `*` count the bits
that their result can have, from

- the decoded magnitude of a numeral, including one matched under `some`,
- the width of `x` under `nat x` or `int x`,
- a direct call to a single clause with one named input and a body of
  `nat e` or `int e`, if the checker supplied the fixed type of `e`,
- the operands of an operator inside,
- an immutable local whose initializer has a bound.

A short spelling such as `1e19` needs 64 bits. Its square fits, but its cube needs
190 bits. The generator reads the magnitude before applying a sign. It saves a
bound with the local after reading the initializer in the outer scope, so a new
binding of the same name cannot use the old bound by mistake. See the
[placement examples](../../tests/compiler/placement/lists/exact.txt) and
[grid capacity](../../tests/programs/grid_capacity.lyr).

[Measurement span](../../tests/programs/measurement_span.lyr) widens each
reading to an `int` before subtracting. The generator reads the conversion
mark in the callee. A [local function](../../tests/next/refusals/exact_shadowed.lyr)
with the same name does not inherit a bound from the declaration.

Any other operand may fill its words. A result that may need more is unsupported
`expression`. So `nat 18446744073709551615 + nat 1` runs, and so does `nat x * nat x` of
a `u64`, while `n + n` of an input does not. That one needs
[storage](../.x/spec/15-numeric.md#exact-numbers-at-run-time), which this generator does
not request yet, although the [checker](../elaborate/exact.md) admits it.

A numeral that 160 bits do not hold is unsupported, too.

For `f32.round` and `f64.round`, [the generator](conversions.lyr) extends fixed
integers to the same five words as `nat` and `int`. The [runtime](runtime_fused.lyr)
takes the sign and magnitude before it selects the four words to normalise.
When the fifth word of the magnitude is nonzero, the upper four hold at least
97 significant bits. The lowest word then only needs to say whether it was
zero, as the tie in [TYP.ARITH.106](../.x/tests/types/arithmetic/integer_floats.lyr)
shows.

## Not yet

- Integers of more than 128 bits, unsupported `name`.
- Bounds across mutable places and calls whose result type alone gives no range.
- A cell of a `nat` or an `int`, as of a `u128`.
