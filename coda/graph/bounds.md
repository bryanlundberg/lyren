# Bounds of numbers

[Coda graphs](README.md#optimize-a-module)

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
gives. The pass goes through the blocks once. A missing edge usually leaves
an input unknown. [Scalar evolution](#scalar-evolution) handles a single jump
back to the header.

| Found | Then |
| --- | --- |
| An operation has only one possible result | The literal takes its place |
| An operation gives one of its inputs, such as `x & 15` or `x % 16` for x below 10 | The input takes its place |
| A sum of x cannot wrap | `x + n < x`, the test for that, is 0 |
| The word of a `check` is not 0 | The check goes |
| A number of a switch is left out | Its edge does not count. If one edge is left, the switch takes it |

So a check goes away behind an equal or a stronger one. A division stays as
long as its divisor can be 0. For `wrap (x & mask)`, the low 32 bits of a
constant mask bound the result. The pass limits its work per block, so
it can miss a decision in a function with many tests.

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
  free bit is at position s, this difference is divisible by 2^s. A sum keeps
  at least the shorter fixed suffix of its operands. For a literal product,
  multiply the difference by that literal. A zero difference modulo 2^32
  after scaling fixes the entire word. [The laws](../rules/README.md#proved)
  cover the arithmetic once the input congruences hold.
- **Two variable factors.** Let x fit `(a, b)` and y fit `(c, d)`. Write
  `x*y - a*c = (x-a)*y + a*(y-c)`. Every possible y is a sum of bits
  from d, and every x-a is a sum of bits from b-a. The first term is
  therefore a multiple of the lowest set bit of `(b-a)*d`. The same
  argument with a contained in b gives `b*(d-c)` for the second term.
  Take the common power of two as in a sum. If a product of masks
  wraps to zero, its term vanishes modulo 2^32. Using only the required
  bits of the factors would lose the product of their free bits.

The mask operations are pure. [ranges](ranges.lyr) keeps bits at a [join](#bits-at-a-join)
or a loop input. For [repeated operands](../../tests/compiler/coda/graph/modules/repeated_bits.coda)
it treats `x + x` as a shift and `x * x` as a square. Equal masks on distinct
values give neither fact. The Wasm [address calculation](spans.lyr) uses intervals.

For [alignment](#aligned-addresses), [fold](fold.lyr) asks at `(p /u 4) * 4`.
Its [query](expression_bits.lyr) follows three levels of i32 arithmetic, masks,
XOR and shifts. See [word parts](../../tests/compiler/coda/graph/forward.md#word-parts).
Comparisons give 0 or 1. A byte or halfword load clears high bits. Equal operands
share a mask even at the depth limit. When `may % 4 = 0`, p is word aligned.

[Product bits](../../tests/compiler/coda/graph/modules/product_bits.coda)
uses two even factors in `round`. With just one even factor in `partial`,
the product can still be 2 modulo 4. In `lookup` one factor is a
multiple of four. The low byte of the product is at most 252, so the
index check against 253 can go. A limit of 252 must keep it.

To add a rule, check the masks against concrete results in
[suite 52](../../tests/compiler/coda/graph/README.md#passes). Give the consumer
a case where a bit decides the answer and one where it still varies. Facts
learned on a branch hold only on that branch and where it dominates.

## Carries

Consider adding two words with masks `(a, b)` and `(c, d)`. Any bit
free in either input is free in the independent sum. Flipping just that
input bit cannot change the carry into it. On every other bit the two
input bits are fixed, so only the incoming carry can vary.

The carry into bit i is one if the two parts below i add up to at least
2^i. Among words allowed by the masks, a and c minimize those parts
and b and d maximize them. For each fixed pair of input bits, keep
the result bit exactly when `a + c` and `b + d` agree there. This
argument uses the lower bits of each operand and survives a word wrap.

In [carry_bits](../../tests/compiler/coda/graph/modules/carry_bits.coda)
the seed in `loop` ends in 000 or 001. Adding a multiple of 8 leaves
bits 1 and 2 clear on every visit, even across zero. In `ends` the
two operands can each be 0 or 1. Both extreme sums are even, yet the
two mixed sums are odd. The check must stay.

## Borrows

For subtraction a free input bit can flip the output just as for
[addition](#carries). At every other position i, a borrow comes in
exactly when the part of the left word below i is smaller than that
of the right word. With masks `(a, b)` and `(c, d)` compare the bits of
`a - d` and `b - c`. These choices maximize and minimize the borrow
at every position, including when the whole subtraction wraps.

In [borrow_bits](../../tests/compiler/coda/graph/modules/borrow_bits.coda)
the index before subtraction ends in 010 or 011. Subtracting 1 always
leaves bit 2 clear. In `borrow` the input ends in 000 or 001, so the
same subtraction can give 111 and the check must stay.

An [affine difference](#scalar-evolution) can also fix bits that the
independent masks leave free. In `coupled` the word x ends in 000 or
001. The masks for x and `3 - x` force bit 2 of their difference to
one. Its affine form `2*x - 3` fixes bit 0 as well. Combine the two
facts to fold the projection onto bits 0 and 2 to 5.

## Aligned addresses

For a positive k and a multiple p of k, `(p /u k) * k` is p. The
[proof](../rules/fold.lyr) takes p after any earlier wrap.
Before the [scale rule](#scaled-indices), look for a quotient multiplied
by k on either side, shifted left by a known count or added to itself
(k = 2). It must come from unsigned division or a logical right shift.
At the use, require the same fixed k and a zero [remainder mask](#bit-slices).
This test covers powers of two. For other divisors `may` itself can divide
evenly while the value does not. For example, `x & -16` can be 16 even
though its possible mask 4294967280 is a multiple of 12.

In [doubled_parts](../../tests/compiler/coda/graph/modules/doubled_parts.coda),
`aligned` restores an even address. In the other direction, `loop` recovers
i from `((i + i) | 1) ≫u 1` because i fits in 31 bits. In `wrapped` the
high bit can be lost. At stride two a [tag](#fields-of-a-record) can use one bit.

In [aligned_indices](../../tests/compiler/coda/graph/modules/aligned_indices.coda),
both incoming addresses in `joined` are multiples of four. The step of
16 in `loop` keeps each address aligned even across zero. In `path`
only one arm fixes the divisor at 8. Replace the product there and
leave the earlier division in place. The other arm can still see a
different divisor, and zero must still trap before the switch.

### Matching shifts

An unsigned right shift divides by 2^n. A left shift multiplies by
2^n with word wrap. For each i32 shift, n is the count modulo 32.
Use the same [count bits](bit_facts.lyr) for both the shift result
and its factor. Keep an unknown factor distinct from a shift by zero,
whose factor is one. Division by zero must still trap.

In [aligned_shifts](../../tests/compiler/coda/graph/modules/aligned_shifts.coda)
the right shift by 35 in `joined` divides by 8. Both incoming words
are multiples of 8, so the left shift by 3 restores each word.
In `counts` the two shift counts can have different high bits, but both
end in 00101. In `variable` the right shift can instead be by 2 or 3.
For an input of 8 the final result can be 16 or 8. Keep both shifts.

### Recovering an index

In the other direction, `(i * k) /u k` gives i when k is positive
and the unsigned product fits. This includes strides such as 12.
Interpret each shift with a known effective count as its power of two.
For a variable stride the multiplication must use the divisor itself.
Two inputs with the same range can still differ on the same execution.

At the division, take the greatest possible index and stride. Check
the product of these bounds with [the same test](bounds.lyr) that
computes a product interval. Multiplying first and inspecting the
result would miss overflow. For example, twice 2147483648 wraps to zero.
The [proof](../rules/fold.lyr) needs the bound before the wrap.

In [scaled_indices](../../tests/compiler/coda/graph/modules/scaled_indices.coda),
`path` computes the product before the guard. Only the arm below
1431655766 can divide out the factor 3. The last safe product is
4294967295. The next one wraps to 2 and gives 0 on division. In
`loop` recovering the index exposes the loop guard again, so the
second check goes away. In `possible` the stride can be zero. Keep
the division even though the product always fits.

To time the loop with a variable stride, keep just `loop`, add a second
i32 parameter and take its low byte with bit zero set, as in `stride`.
Mask the first argument with 8388607. Replace the multiplication by
four and the shift by a multiplication and an unsigned division by the
stride. Run with 8388607 turns. For every second argument the result
must be the low word of 8388607 × 8388606 / 2.

### Fields of a record

For `i * k + r` the unsigned quotient by k is i and the remainder
is r if r is below k and the whole address fits. The
[proof](../rules/fold.lyr) gives both results in one `cuts` value.
Use the same [stride test](#recovering-an-index) for both operations.
For a right shift take the effective factor as the stride. Try either
order of one addition, even if both sides are products.

Compare the largest field offset with the smallest stride. Then check
the product of the largest index and stride and subtract that product
from 4294967295. The largest field offset must fit in the space left.
This avoids wrapping in the check itself.

In [record_parts](../../tests/compiler/coda/graph/modules/record_parts.coda),
`stride` has offsets 0 to 15 and strides 16 to 31, so the two original
values can replace both operations. In `past` the offset can be 12,
the start of the next record. In `limit` the product 1431655765 × 3
fits but adding one wraps. Keep both operations in each case.

For a timing run, use the [same loop](#recovering-an-index) with bit
seven of the stride set instead of bit zero. Add the low seven bits
of a third parameter to the product. Check the quotient as before,
then accumulate both the quotient and remainder. This adds 8388607
copies of the field offset to the expected sum.

### Packed fields

If p is a multiple of 2^s and r is below 2^s, the low s bits of
`p + r`, `p | r` and `p xor r` are r. The high bits of r and the low
bits of p are zero, so neither input can carry into the other. The
[rules](../rules/fold.lyr) use the equality of a low mask and a
remainder by the next power of two.

Look for an unsigned remainder by a known k, or either operand of
AND equal to k - 1. Compare the upper bound on r with k. Require
the [remainder mask](#bit-slices) of p by k to be zero. That test
also requires a power of two. Use [bit selection](#separated-bits)
for other masks. Keep the general
[record test](#fields-of-a-record) for other strides.

In [packed_fields](../../tests/compiler/coda/graph/modules/packed_fields.coda)
the high part of `toggled` can wrap during a shift. Its low four bits
are still zero. In `partial` only two bits are clear. Adding 4 and 5
then keeping the low three bits gives 1. In `spare` bit 2 is missing
from the mask, so a low field of 7 gives 3.

To time the guard in `loop`, export it alone and widen both low masks
to 8388607 and the high mask to -8388608. Give it 8388607 turns and
vary the second argument. Check the low word of 8388607 × 8388606 / 2.
Compare both module size and time. Fewer Wasm instructions do not
guarantee a faster loop after a second compiler lowers it.

### Separated bits

For any other mask m, let a and b be the possible bits of the two
operands. If `a & m = a` and `b & m = 0`, masking their sum, OR or
XOR with m recovers the first operand. Try both orders. No bit of
one can also be set in the other, so no bit can carry.

In [masked_parts](../../tests/compiler/coda/graph/modules/masked_parts.coda)
`base` clears an address tag, and `scattered` separates alternating
bits. In `missing` one selected bit is absent, and in `extra` one bit
of the other operand passes. To time `loop`, widen its trip mask to
8388607. For n turns the low word of the sum is that of 4 × n × (n - 1).

### Packed indices

The upper part of `(i × k) | r` or `(i × k) xor r` is i if k is
a power of two, r is below k and i × k fits in a word. Then every
possible set bit of r lies below every possible set bit of the
product. Both operations agree with addition and the
[record test](#fields-of-a-record) applies in either order.

An unsigned right shift supplies k through its low five count bits.
An unsigned division must have a single known power of two as its
divisor. For example, `(1 × 3) xor 1` is 2 and its quotient by 3 is
zero. A common variable stride of 2 or 3 is insufficient as well.

In [packed_indices](../../tests/compiler/coda/graph/modules/packed_indices.coda)
`toggled` uses an unknown count whose low five bits always give 2.
In `wrapped`, shifting 2^28 left four places loses the whole index.
The field can still be recovered, but the index cannot.

To time `loop` alone, widen its trip mask to 8388607 and vary the tag.
For 8388607 turns the sum must have the same low word as in the
[low field loop](#packed-fields).

## Scaled indices

Multiplying by a power of two shifts both masks left. A bit shifted
out of the word disappears. Every other bit keeps its status, even
above a free bit. For a negative power-of-two stride, subtract the
shifted word from zero using the [borrow test](#borrows).

For a nonzero i32 multiplier k, take its lowest set bit u. When
`k - u` or `k + u` is another power of two, combine two shifts with
the [sum](#carries) or difference rule. Treat the two copies of the
index as independent. This includes every actual pair, but can admit
extra ones. Other multipliers still use the fixed suffix of the product.
All these calculations take place in the analysis. The pass emits
no extra shifts. Multiplication by one reuses the original value and
its row in the table.

In [stride_bits](../../tests/compiler/coda/graph/modules/stride_bits.coda)
an index ending in 000 or 001 becomes 0 or 4 modulo 32 after scaling
by four. The check against 5 can go. A stride of 12 combines shifts
by two and three. For indices ending in 0000 or 0001 that leaves bits
4 and 5 clear. In `overlap`, an index of 3 instead gives 36 and trips
the check against 32.

In `translated` the incoming path restricts x to the 32 words starting
at 2^31 + 256. Multiplication by 8 discards the high bit. The result
lies between 2048 and 2296, so subtracting 2048 gives at most 248.
The last input can still fail the strict check against 248. Widening
the incoming interval by one also makes 256 possible.

## Bit slices

For an i32 shift by a fixed count, each output bit is zero or a copy of
one input bit. A signed right shift can copy the sign into several places.
Apply the [word operation](number.lyr) to `must` and `may` separately.
The first gives every required bit, the second every possible bit.
For the count only the low five bits matter. If none of those bits is
free, the shift is fixed even if its operand varies.

Unsigned division and remainder by a power of two copy the high and low
parts of the dividend. Require the whole divisor to be fixed and nonzero.
A signed quotient rounds toward zero and a nonzero signed remainder has
the sign of its dividend, so neither follows this rule.

When only the leading bits are known, the high or low part also has
only a fixed prefix. Tighten the interval without allocating a mask row.
A left shift by a nonzero effective count can add fixed low zeros, so
retain its mask too. A shift by a multiple of 32 leaves the prefix intact.

In [bit_slices](../../tests/compiler/coda/graph/modules/bit_slices.coda)
`index` clears bit 5 before shifting right by 35. Bit 2 of the result
is clear, so the low three bits index just four bytes. In `count` the
shift amount can be any word ending in 00011. In `zero` the divisor can
be 8 or 0. The remainder by 8 would be 1 but the divisor can still trap.

## Products of affine forms

Align both [affine forms](affine.lyr) to find a common SSA base even for
[tagged products](../../tests/compiler/coda/graph/runs.md#tagged-products).
Write that base as `r + d*k` from its fixed low bits. For example
`4*x + 3` becomes `(4*r + 3) + 4*d*k`. A free low bit gives r = 0 and d = 1.

For the resulting factors `p + m*k` and `q + n*k`, the first product is
`p*q`. The difference to the next is `m*q + n*p + m*n`, and each difference
grows by `2*m*n`. Take the greatest power of two that divides both the
initial difference and its step. All products agree modulo that power,
as [`low_quadratic`](../rules/fold.lyr) proves by induction. Reducing the
coefficients modulo 2^32 preserves every such suffix up to 32 bits.
Keep the longer of this suffix and the one from the independent masks.

In [affine_products](../../tests/compiler/coda/graph/modules/affine_products.coda)
`index` uses `i * (i + 1) & 3`. Both differences are 2, so the index is
even. A bound of 3 suffices and a bound of 2 can still fail. In `distinct`
the second factor is `j + 1`. With different bases only the independent
masks apply. In `wrap` the two shifts scale the even product by 2^31,
leaving zero in the word.

## Squares

When both operands of an i32 product resolve to the same value, write
it as `r + d*k`, where d is the lowest free bit and r is the fixed
suffix below it. The squares start at `r*r`. Their first difference
is `2*r*d + d*d` and each later difference grows by `2*d*d`.
Use the common power of two of those two numbers for the residue.
[`low_square`](../rules/fold.lyr) specializes the affine product proof.
For example every odd square is 1 modulo 8. The squares of 3 and 5
also agree modulo 16, but the next square, 49, breaks that agreement.

If r is zero, k can be even or odd. Its square modulo four is 0 or 1.
Scaling by `d*d` leaves all lower bits clear and the next bit above
`d*d` clear too. Subtract twice that unit from the mask `0 - d*d`.
For d at least 65536 the result is the constant zero after wrapping.

In [square_bits](../../tests/compiler/coda/graph/modules/square_bits.coda)
the low two bits in `index` select one of two bytes. In `joined` either
2 or 6 reaches the block, so the low five bits of its square give 4.
Two different odd operands can still give 3 modulo 8 in `different`.

## Bits at a join

[value_facts.lyr](value_facts.lyr) keeps masks for i32 definitions during one
walk of one function. Each incoming edge contributes its masks, or an exact
word if the branch fixes it. Intersect the required bits and unite the
possible bits. For example both `16*x + 5` and `1` end in binary `01`, even
though the interval from 1 to 5 includes 2. If a second edge gives 2, the
last two bits are both free.

A tag in `stand.spare` names one of 4,095 rows in `stand.grafted`. Clear the
tags and row count at the next function. A zero tag uses the current
interval, also when the table fills. Only the first edge may start a row.
A later edge must never hide an earlier unknown input. After the join, the
row describes the definition. A branch can narrow the interval on the
[undo stack](notes.lyr) and inform a new definition, never overwrite this row.

Before a binary operation on i32 values or an edge to a block, round
each operand's path interval inward to words allowed by its row.
For example, after checking that `i = x & 1025` is below 1024, the only
possible values of `i` are 0 and 1. A two-element lookup can skip its
index check. A lookup at `i + 1` in three elements can too. The guard
and the load still matter.

Use those same intervals for the bounds of the result and for deciding
what can replace the operation. A divisor of `(x & 1024) | 1` below
1024 must be 1. A divisor of `x & 1025` below 1024 could still be 0,
so keep the division. The rules for wrap still apply. Subtracting 1
from `i` can give either 0 or the greatest unsigned word.

To find the first allowed word at or above the lower bound, drop the
low bit. If the bound is odd and a one there is forbidden, the prefix
must increase. Find the first allowed prefix at or above that threshold.
If it grows, take the smallest allowed low bit. Otherwise keep a one
from the bound or take the required bit. Repeat for the upper bound
by complementing the word and exchanging the complemented masks.
Keep the original bounds if the interval and masks disagree. These
temporary bounds never change the row or the notes of a sibling path.

Use the same facts when a switch tests the word. First ask whether the
interval or an exclusion along the path rules out the case. Then compare
the masks with the literal pair `(k, k)`. For example, `x & 5` is between
0 and 5 but cannot be 2 or 3. A required bit can exclude a case too.

For an interval of up to 32 numbers, enumerate the possible keys to
find a single live edge. For a longer interval, look for the first
possible case. With none, take the default. With a match, count the
keys as below. If there can be at most one, take the matching edge,
including its arguments. For example, `x & 1024` below 1024 must be
zero. Keep the check that established the bound.

Cap the count at one more than the number of remaining labels, including
the match. Earlier labels were impossible. Reuse the count at the join,
where a reachable case can share its target with an impossible one and
pass different arguments.

When several edges remain, count the distinct named keys that pass
both tests. Leave the default out of the join if they cover all the
numbers in the interval that fit the masks. For example, 0, 1, 1024
and 1025 cover `x & 1025`. Replacing 1025 by 512 leaves a hole. But
after a check that the key is below 1025, the first three suffice.

Without a mask row the interval gives the count. Otherwise
[`capacity`](bit_facts.lyr) starts with the one empty suffix and
prepends one bit at a time. Track the total number of suffixes allowed
by the masks, how many fall below the suffix of the lower bound and
how many exceed that of the upper bound. For example, if the next bit
of the lower bound is one, every suffix with a new zero falls below
it. With a new one, only those already below it do. Count only the
extensions that the masks allow.

Stop when the bounds share the remaining prefix. The two outside sets
are then disjoint. Subtract both from the total. A conflicting prefix
or a separate path exclusion can only reduce the number of possible
keys. Compute the count minus one modulo 2^32. A full word and an
empty set both give the safe upper bound `0xffffffff`. Cap that at
the case count before adding one.

## Scalar evolution

[affine.lyr](affine.lyr) writes an i32 as `scale * base + offset` modulo 2^32.
Follow up to eight sums, differences, products, left shifts or
[bitwise offsets](../../tests/compiler/coda/graph/dependences.md#literal-fields)
with a literal. For [x + x](../../tests/compiler/coda/graph/modules/twice_index.coda)
double the scale and follow x once. [even](even.lyr) uses the steps and
[abreast](vectors.md#loops-in-lanes) the addresses. In [differences](../../tests/compiler/coda/graph/loops.md#path-differences),
even unequal scales can give [fixed gaps](../../tests/compiler/coda/graph/forward.md#fixed-gaps).
For [unsigned order](../../tests/compiler/coda/graph/loops.md#unsigned-order)
compare the two words at each end and on both sides of each wrap.
A difference modulo 2^32 alone cannot tell which word is smaller.

[evolution.lyr](evolution.lyr) needs a non-entry header with only the back jump
unseen. With the input as base and scale one, turn k gives `seed + k * step`.
A zero step preserves the seed. A nonzero step preserves all fixed bits below its
lowest set bit, even above a free bit of the seed. See [carries](#carries).

The second half of `stand.grafted` has 4,095 slots. A header takes one
slot per input for the least seed and the nonzero step. When the first
varying seed arrives, take another slot per pair of inputs for the widths
of the seed intervals. Reuse the latch field for this slice after reading
the guard. If the widths do not fit, omit the varying seeds. Fixed seeds
still work. Even an input with no slot keeps its low bits.

Each header has its own turn variable `k`. Substituting for an input in
`m * input + p` gives `(m * step) * k + (m * seed + p)`. Equal coefficients
of the same turn cancel even when the trip count is unknown or a sum wraps.
For varying seeds compare the remaining terms on the single jump into
the loop. [Affine forms](affine.lyr) and [lane analysis](vectors.md#loops-in-lanes)
share this substitution. For instance, seeds `x` and `4*x + 3` with steps
1 and 4 keep a difference of 3 after scaling the first input by 4. Two
independent seeds with identical bounds need not have the same value.

The difference may still have fixed low bits. For a gap `d + k*s`
every turn has the residue of `d` modulo the greatest power of two
dividing `s`. A zero rate gives a constant. Without such a recurrence,
use the [same rule as for streams](vectors.md#loops-in-lanes) on the two
affine expressions. Thus `19*x + 7 - 3*x` always ends in four bits
representing 7, and `8*x + 1 - (12*y + 3)` always ends in binary `10`.

The [masks of the operands](value_facts.lyr) can fix other bits, for
instance after a join. Take the suffix from the affine residue and the
higher bits from the [borrow test](#borrows). Intersect the resulting
bounds with the turn interval, but save only the masks for later bit
operations. The endpoints of an arbitrary interval need not be valid masks.

A nonzero residue rules out equality, even with no trip count. A bit
required in one operand and forbidden in the other does too. Test both
directions by intersecting one `must` with the other `may`. A missing
required bit proves that the operands differ even when lower bits vary.
Either proof can remove an unreachable exit. The loop can still trap or
run forever. A difference alone cannot establish unsigned order.

If the difference is a multiple of `unit` and cannot be zero, its least
possible unsigned value is at least `unit`. Use the lowest set bit of
`may` for that power of two. In `apart` the mask is 11 and 1 is possible.
Negating 11 would give a false lower bound. Keep the masks unchanged.
Both 4 and 8 are positive multiples of 4, but only one has bit 2 set.

For trip counts a switch on an i32 comparison has one case, 0 or 1.
A [body edge](../../tests/compiler/coda/graph/forward.md#nested-loop-domains)
must dominate the sole jump back. Keep separate body and exit intervals.
An unsigned limit must be literal or available before the header.
Distinguish a varying header input from a literal zero.

Round seeds on entry and the outer limit on the path to the header.
A limit of `x & 1027` below 1024 allows at most three turns from 0
with step 1. Above 3 it allows at most three from 1027 with step −1.
If a common base has k fixed low bits, [walk](value_facts.lyr) from
its rounded minimum in steps of 2^k. Substitute this progression in
both forms for the [gap and unsigned order](affine_gaps.lyr) on that
path. See [stepped inputs](../../tests/compiler/coda/graph/loops.md#stepped-inputs).

When false enters the body, swap the unsigned operands and include the
endpoint. When `limit <u i` is false, `i` may equal the upper limit.
After choosing the direction, increase the upper limit and any known gap
by one for an inclusive test. A limit that could already be the greatest
word rules out a finite count. The test could stay true across wrap.

For a countdown, map each word `x` to `most - x` and exchange endpoints.
This turns `limit <u i` into `most - i <u most - limit`. Negate the step
and take the gap from limit to seed. Underflow becomes overflow. Only
the turn count uses this reflection.

Below a given limit the last body index is `seed + n * step` for
`n = (limit - 1 - seed) / step` rounded down. For one seed, check the
exit addition at the greatest limit. For several seeds, allow `step - 1`
extra units. If each gap is r modulo a power of two g dividing the step,
the [overshoot](../../tests/compiler/coda/graph/loops.md#exit-residues)
is −r modulo g and below the step. Allow `step - g + ((-r) mod g)`.

The largest seed and smallest limit give the fewest turns, possibly zero.
The smallest seed and largest limit give the most. For counts in `[L, H]`
with `H > 0` the header sees turns `0..H`, the body `0..H-1` and the exit
`L..H`. The edge facts have the same lifetime as the other facts of a switch.

On a single incoming jump, subtract the seed's affine form from the
invariant limit's form. A fixed gap `d` takes `ceil(d / step)` turns or
zero if `seed + d` wraps. Check that the distance travelled fits from
zero and that either the greatest seed plus this distance or the greatest
limit plus the overshoot fits. A gap of 12 with step 4 needs no overshoot.
A gap of 11 needs one spare unit or the counter could wrap and run again.

For a [varying gap](../../tests/compiler/coda/graph/loops.md#entry-turns)
prove the exit fits at the greatest limit with this allowance. Clip the
difference arc to greatest limit minus least seed. The arc alone allows
skips if it covers zero or any residue from least limit minus greatest
seed through −1 when that difference is negative. Intersect with the
[positive part](../../tests/compiler/coda/graph/loops.md#minimum-trip-counts)
at entry. Round up in units of the step and intersect with the independent
counts. For an always empty loop use [0, 1] as an upper zero means no proof.

For each saved input shift the seed interval to the first relevant turn
modulo 2^32. If it splits at zero, keep the full range. Otherwise check
how many steps fit from its greatest value going up or its least value
going down, by division before multiplying. Only then
use the two endpoints as unsigned bounds. For example, `i` starts at zero
and advances by one up to a limit in `[0, 15]`. A second input starting at
3 and advancing by 4 is at most 59 in the body but can reach 63 on exit.
This removes the check for an index below 60. The load still has the
memory's own bounds.

### Stopping at equality

When the body runs on true of `≠` or false of `=`, find the first turn
`n` where `step * n = limit - seed` modulo 2^32. The difference must be
exact. Use either two constants or a fixed distance on entry. A wrap can
take the counter to the target even when it crosses the target earlier.

Both sides can move. Split each affine operand into its form on entry and
its change per turn. A literal or a base that strictly dominates the header
has rate zero. A header input must have a known increment on the back edge.
Scale that increment by the coefficient of the input. A computation in the
header whose base cannot be traced gives no rate.

For `left = right` use the initial distance `right - left` and the rate
`left_step - right_step`. For example, compare `2*i + 5` with `j`, starting
with `i = x` and `j = 2*x + 20`. When the increments are 4 and 3 the
initial distance is 15 and it shrinks by 5 per turn. The values first
meet on turn three for every `x`. This argument does not establish how
the two values compare in unsigned order.

For each factor of two in the nonzero step, halve the step, the distance
and the modulus. An odd distance at any such division makes the target
unreachable. The remaining odd step has an inverse modulo the reduced
power of two. [bounds.lyr](bounds.lyr) doubles the number of correct bits
five times from one bit. Multiply by the reduced distance and take the
least residue in the reduced period. This gives the first visit even if
other solutions fit in a word. For instance, subtracting 2^30 from zero
reaches 2^30 after three turns, then again every four turns.

Try cancelling common terms before using a path constant for either side.
If that fails, a guard can fix the base or the whole expression. For
example, `4 * (x & 1024)` below 1024 must be zero. Only use facts on a
whole expression available before the header. Inside the header, check
the step before using an input's seed and give no unvisited instruction
an initial value from its bounds.

Use a positive count for both ends of the exit interval. A zero distance,
a zero step or an unreachable target supplies no positive count. The
separate residue proof can rule out an exit. Keep any earlier trap.

### Relative indices

Subtracting two expressions on the same turn gives another progression.
Its initial value is the difference on entry and its step is the difference
of the scaled steps. A literal or a value defined strictly above the header
can also act as the fixed end of a difference. A missing record for a
header input gives no such guarantee.

Use the same turn interval as for the individual indices. Evaluate the
difference on the first relevant turn modulo 2^32, then check the steps
from there to the last turn for wrap. This also covers a single exit
turn after the inputs have wrapped. Intersect the result with the bounds
of the subtraction. A range that excludes zero rules out equality, even
when the difference varies. It still says nothing about unsigned order.

For example, if `i` advances by one and `j` by six, `j - 4*i` advances by
two. From an initial difference of three, four turns give 3 through 9 in
the body and 11 on exit. Only the body may drop a check for less than 10.

## Items of a window

[window.lyr](window.lyr) proves unsigned order for comparisons and
[division and remainder](../../tests/compiler/coda/graph/runs.md#guarded-parts).
Given `n ≥ c`, [`x < n - c`](../../tests/compiler/coda/graph/runs.md#shortened-length)
proves `x + d < n` for d up to c. With `≤` only d below c is safe. Given `x < n`,
[`c < n - x`](../../tests/compiler/coda/graph/runs.md#remaining-length) also covers 0 to c.

In the other direction, `x + 3 < n` proves `x < n` if x is at most 2^32 − 4,
or if the sum is at least 3. Either bound excludes wrap. Without both,
`x = 2^32 - 3` and `n = 1` give a [counterexample](../../tests/compiler/coda/graph/runs.md#earlier-items).

Compare both pairs of [affine forms](#scalar-evolution) with a walk of at most
four operations per side. Try switches in up to 32 blocks, then the last two
[checked comparisons](../../tests/compiler/coda/graph/runs.md#checked-orders)
on this path.

## A word between two others

The walk remembers one possible middle word m. Both uses must resolve to
the same value. Either comparison can come first. An unsigned test known
false gives the reverse order with ties. Thus `a < m ≤ n` and `a ≤ m < n`
both imply `a < n`. Two ties give no such guarantee. See
[mixed orders](../../tests/compiler/coda/graph/runs.md#mixed-orders).

Each strict comparison contributes one to the minimum gap. Only two strict
ones prove `a + 1 < n`, since `a + 1 ≤ m < n` then rules out wrap. With
`a = 4`, `m = 5` and `n = 6`, the next sum reaches the limit. Earlier sums
can wrap. For instance, `i + 1 < m < n` implies `i + 2 < n`, but i itself
could be the greatest word. See [between](../../tests/compiler/coda/graph/modules/between.coda).
