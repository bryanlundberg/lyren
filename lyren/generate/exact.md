# Other widths and exact numbers

## Integers of any width up to 128 bits

An integer is as many words as its bits need, the lowest first, and its highest word is
cut to the rest after each operation, as a `u8` is. So a `u24` is one word and an `i33`
two. A signed one keeps copies of its sign above its bits. The functions that a program
writes for `u128` serve these widths too, as `sum_i33`.

The numerals of a type below eight bits can cover it, so a match on a `u1` with arms for
0 and 1 needs no other one.

## Exact numbers

A `nat` is 160 bits and an `int` 160 with its sign, inline and without storage, which
holds every number of a fixed width here. Nothing wraps: `+`, `-` and `*` count the bits
that their result can have, from

- the digits of a numeral,
- the width of `x` under `nat x` or `int x`,
- the operands of an operator inside.

Any other operand may fill its words. A result that may need more is unsupported
`expression`. So `nat 18446744073709551615 + nat 1` runs, and so does `nat x * nat x` of
a `u64`, while `n + n` of an input does not. That one needs
[storage](../.x/spec/15-numeric.md#exact-numbers-at-run-time), which this generator does
not request yet, although the [checker](../elaborate/exact.md) admits it.

A numeral that 160 bits do not hold is unsupported, too.

## Not yet

- `div` and its siblings of a type of 33 to 127 bits other than 64.
- Integers of more than 128 bits, unsupported `name`.
- Sums of exact numbers behind a name, as `y + 1` after `let y := nat x;`.
- A cell of a `nat` or an `int`, as of a `u128`.
