# Storage for exact numbers

A number of `nat` or `int` whose range is known when the program is built lies inline,
and any other one may need
[storage for its digits](../.x/spec/15-numeric.md#exact-numbers-at-run-time). So the
[checker](exact.lyr) lets `+`, `-` and `*` request `alloc, fail oom` unless both operands
have a known range:

- a numeral,
- a numeral bound by a pattern through `some`, `ok`, `err`, `inl` or `inr`,
- a number of a fixed width under `nat` or `int`, as `nat x` for a `u8`,
- what these operators make of such numbers,
- a name that a `let` without `mut` or a declaration gives to one.

An order or an equality builds no number. An operator that waits for its second operand,
as `(_ + _) x`, requests on the arrow that takes it.

`let twice : nat -> nat := | n -> n + n` is an effect error at `n + n`, and the row
`/ alloc, fail oom` repairs it. [TYP.ARITH](../.x/tests/types/arithmetic/storage.lyr) has
more of both kinds.

## Not yet

- Under a row without the request a sum is unsupported `effects` where the range of an
  operand is unread, as that of the result of a call or of an input that a guard speaks
  of. A proof could still bound it, so this is no rejection.
- Where a provider in scope serves the digits, as in `with (alloc r) (n + n)`, the sum is
  unsupported `region`, and so is a call there that may request storage and gives an
  exact number. The type of a number has no region that could tell where its digits end.
  The same holds for a [`string.copy`](../.x/spec/14-data.md#literal-ownership) there and
  for a call that gives a `string`. [regions.md](regions.md) lists the other ways out.
- `comptime twice 4` is unsupported `effects`, as for any request at build time, although
  nothing is requested when the program runs.
- Text with a `nat` in a hole asks for no storage of its own, as no such text does.
