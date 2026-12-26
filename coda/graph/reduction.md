# Integer reductions in Wire v1

The [optimizer](README.md#optimize-a-module) recomputes the conditions from
the checked graph. The verifier checks every new body. The [pass cases](../../tests/compiler/coda/graph/README.md#passes)
exercise both the matches and changes to the input that break them.

## Quotient and remainder

[Share](share.lyr) looks up the quotient in the same table as other common
expressions. It needs the same two operands in the same order, width and
signedness, with the division dominating the remainder. Any run reaching
the remainder has already divided successfully. The quotient and remainder
satisfy x = qy + r modulo 2 to the word width, including the signed minimum
divided by -1. The two wrapping operations in x - qy therefore give r.
An unsigned remainder by a known power of two keeps its cheap mask.

## Triangular sum

[Hoist](hoist.lyr) checks for two complete shapes in [reduction.lyr](reduction.lyr).
The usual order runs [jumps](loop.lyr) first. It checks for the same triangular
sum before replacing a self tail call with a jump, while the original three
blocks are still visible. The function returns s at zero and otherwise
tail calls itself with (n - 1, s + n) on 32-bit words. The unsigned counter
strictly decreases to zero. There is no other action, charge or possible
trap. The answer is s + n(n + 1)/2 modulo 2³². For n = 2k the factors after
halving are 2k + 1 and k. For n = 2k + 1 they are 2k + 1 and k + 1. Thus

    s + (n | 1) * ((n >> 1) + (n & 1))

also works for n = 2³² - 1, where forming n + 1 first would wrap.

## Four bytes per turn

The second shape enters a loop at i = 0 and adds one byte while i < len.
Each turn checks p = start + i against a constant cap before the load at
base + p. The loop has no store, call or charge. In the new loop, i never
exceeds len. Advancing by four only when len - i is at least four preserves
this invariant. The original loop handles the remaining zero to three bytes.

For a group, p < cap - 3 implies that all four relative offsets fit without
wrapping. Otherwise at least one check fails before any further observable
action, even if the last offset would wrap. The matcher requires cap ≥ 4
and base + cap ≤ 2³². One unaligned load of four bytes therefore checks the
same memory interval. Masking alternate bytes with 0x00ff00ff and adding
the two pairs cannot carry between halfwords. Adding the halfwords and
the initial sum gives the same wrapping word. At the next header both
executions have the same index, sum and memory.

## Request size

[The driver](optimize_main.lyr) reserves each group at full price. Only
`some` and `all` recover part of that estimate. Count one unit per cell and
sixteen per block, excluding functions of 64 or more blocks. After the
first group, recover up to eight per unit from the base price for functions
of at most 4,096 work units. For a function of at most 4,096 cells, a pass
finding no change can recover up to twelve per unit for the skipped rewrite
and check, at most half the pass rate and half the group price. A refused
rewrite earns nothing. The balance never increases. Neither the machine
budget nor the first pass's admission test changes.
