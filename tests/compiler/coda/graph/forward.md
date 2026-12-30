# When a stored word can replace a byte load

The `byte_forward` rows of [suite 52](README.md#passes) extend
[#4072](https://github.com/ubugeeei-prod/lyren/issues/4072) to [loads](../../../../coda/graph/loads.lyr).
After storing `x & mask` with `store8`, a [load from the same address](../../../../coda/.x/spec/semantics.md)
returns only the low byte. Returning the whole word gives a different
answer as soon as any higher bit survives the mask.

The [full Lyren model](masks/masks.lyr) drops the low byte of the mask
and finds the lowest set bit that remains. The input with just this bit
set loses it on the reload. Any smaller unsigned input can set only lower
bits, and the mask clears all of those above the byte. If no bit remains,
forwarding is safe for every input. The last column of [passes.txt](passes.txt)
records this first input or `safe`. The [driver](forward.lyr) checks the
observed words with a separate bit-by-bit calculation.

| Mask | Expected answer | Input to replay | Reloaded byte | Whole word |
| --- | --- | --- | --- | --- |
| 0 | `safe` | 1023 | 0 | 0 |
| 255 | `safe` | 1023 | 255 | 255 |
| 256, 511 | 256 | 256 | 0 | 256 |
| 512 | 512 | 512 | 0 | 512 |
| 1024 | 1024 | 1024 | 0 | 1024 |
| 2147483903 | 2147483648 | 2147483648 | 0 | 2147483648 |

The suite checks the exact output of `loads` and runs three modules
in Wire v2. At the last byte of a page it runs the original,
the optimized module and the proposed replacement on the first differing
input and its predecessor. For safe masks it uses 1023. All three must
still trap one byte past the page because the store remains.

## Disjoint fields

In [disjoint_loads](modules/disjoint_loads.coda), `next` writes at x and
then at x+4. A reload at x can take the first value. With x+3 in
`partial`, one byte may have changed. In `chain`, keep the first two
fields through the third write. In `merge`, two different states reach
the reload. Pass 12 or 3 into the block according to the edge taken.

In `literal`, moving the word to address 3 covers the byte stored there.
The pass removes the byte store and keeps the byte load to read the low
byte of the new word. The report counts one change in either case, but
removing the store saves three cells and forwarding the load saves two.

[Loads](../../../../coda/graph/loads.lyr) bounds the difference between
the addresses, including through tags as in `scaled`. For a fact about
w bytes at x, a four-byte store at y can overlap only if `y - x` lies
in `[-3, w - 1]` modulo 2^32. [Residues](#separate-slots) can rule out
overlap even when the difference varies. Both accesses keep their traps.

Cache both bounds for the pair of SSA values. In `width`, the same
bounds let a byte survive but leave a word exposed. Check the full key
on each hit and clear all 32 slots at the start of a function. A miss
recomputes both bounds. The 256 bytes follow the unread stores in the
scratch space of this pass.

The [board suite](../board/README.md) also reads the action tables.
Its target has no start data. Seed nonzero bytes with plain stores
at fixed addresses before reading from a parameter.

See the [result](modules/disjoint_loads_less.coda), [calls](loop_actions.txt),
[edits](remaining.txt) and [instruction counts](steps.txt). A repeat
can replace a load by a local read. Saving that local can add one
instruction before a trapping store.

## Memory versions

[These examples](modules/memory_versions.coda) test two ways to recover
a known value when a single memory state does not suffice. Compare
the [result](modules/memory_versions_less.coda) with the
[requests](forwarding.txt) and [runs](field_actions.txt).

- For `paths`, look up the address actually passed on each edge. For
  `common`, the address is the same but the stored values differ. Each
  predecessor supplies the appropriate word as an extra block argument.
  Both original stores still run, so an invalid address traps on the
  selected path. In `ambiguous` one predecessor would need to supply
  two different words. Keep the load.
- In `series` and `distant`, the first word has fallen out of the last
  four facts. A [definition](../../../../coda/graph/memory_versions.lyr)
  records the new state, the incoming state and the byte range of a
  plain store. To reuse a dominating fact of equal width and address,
  walk back to its state. Every intervening range must be disjoint.
  `overlap`, `potential` and `blocked` keep the load because a byte
  overlaps, the offsets may coincide or a fill breaks the chain.
  `versions_stop` replaces the fill with a fence just for the pass.
  Suite 80 also narrows the original module and refuses fences.

The table holds 32 recent definitions. An overwritten slot cannot answer
for the old state because the query compares its full number. Plain stores and
[bounded sets of writable ranges](#call-grants) can link states. Unknown writes, synchronization, mixed states and
loop entries have no link. Stop after eight links. In `versions_eight`
four early stores carry the fact eagerly and the remaining eight require
the walk. One more store in `versions_nine` leaves the load in place.

Suite 52 counts [Wasm instructions](remaining_steps.txt). On `series`,
the unoptimized code takes 21, the old passes took 20 and the new ones
take 16. The trapping path takes 12 throughout. In the existing
[`many` case](modules/bits_carried.coda), the same pass list went from
328 to 304 [steps](steps.txt) while the Wasm module grew from 1783 to
1791 bytes. The eight extra substitutions of long literals save loads
at a small code size cost.

## Call grants

[This module](modules/call_grants.coda) supplies direct imports with
[`!args` reach](../../../../coda/graph/imports.md#what-a-pass-may-assume).
Compare the [result](modules/call_grants_less.coda) of `write loads` and
[the edits](forwarding.txt). Every call remains, including the read of
the word in `readonly`. A scalar address is not a grant. In `away`,
`touch` receives the address of the stored word as a number, but only
the following four bytes as a writable range. Reuse the value in the
first word even when the second address wraps. A range trap on either
side still stops the call.

One byte of overlap in either direction prevents forwarding. Keep
loads across an unresolved alias, an unbounded write, a defined
function or a synchronization point. A module with a
thread or any broader import may have an outstanding writer. Check
the entire import list, including imports other than the one called.

[Grant sets](modules/grant_sets.coda) place a stored word between two
possible writes. The first ends just before it and the second starts
just after it. In `bounded`, the upper bound of `x & 3` proves the
second grant ends by byte 12. A wider mask or moving the first grant
one byte earlier invalidates the proof. Keep the call even for an empty
range. Neither 2³⁰ times four nor the high half of a 64-bit argument
may be mistaken for a zero byte count.

To replay with a host, compile the original module and the result to
Wasm. Bind `observe` to a four-byte read, `touch` to a four-byte write
at its second argument, `both` to two writes, `many` to one write per
word and `count` to a constant. Compare the trace of calls, the return
word and all 65,536 bytes of the exported memory. After a trap start
a new instance. For the old and new `loads` the compiled library went
from 751 to 736 bytes. With `all` it went from 772 to 754.

## Store widths

For a plain store of s bytes at y, compare the first cached bound
with w and the second with s-1. If either falls short, the earlier
fact cannot pass this store. A store that writes an unknown number
of bytes still ends the old state. So do opaque calls, copies, fills and
atomic operations.

In [store_widths](modules/store_widths.coda), `change` first writes
one byte at x-1, then two at the same address. Only the first store
leaves the word at x intact. In `reverse` the same pair of addresses
appears in the opposite order of widths. Check both widths on each
use of the cached bounds. In `chain`, the last store can add
a fact about its own byte without losing the first byte.

Compare the [result](modules/store_widths_less.coda), [calls](loop_actions.txt)
and [instruction counts](steps.txt). A [vector store](modules/vector_stores.coda)
at x-16 ends just before the word at x. At x-15 it overwrites the first byte.
Check its [result](modules/vector_stores_less.coda) and [calls](vector_loops.txt)
with the interpreter. The instruction counter does not run vectors.
The [edits](forwarding.txt) move each width across the boundary.

## Covered stores

[Loads](../../../../coda/graph/loads.lyr) keeps the last four plain stores
to literal ranges inside memory. Each block starts empty. A possible read,
call or synchronization forgets them all. In a module with threads this
optimization stays off.

A store of w bytes at x covers a previous store of n bytes at y if
n ≤ w and the unsigned difference y − x is at most w − n. If y < x,
the wrapped difference is at least w because x ≤ 2³² − w. Both stores
must fit even when the memory takes all 65,536 pages. A trap must still
precede the next charge.

In [covered_stores](modules/covered_stores.coda), one eight-byte store
replaces four writes including the last byte of the page. Moving either
end of a halfword outside a word leaves an observable byte. In `low`,
run the overlap edit of `literal` above. The word 0x01020304 gives 4,
and 256 gives zero. Returning the old byte or the whole word fails. Compare
[the result](modules/covered_stores_less.coda), [calls](slot_actions.txt),
[the low byte](field_actions.txt),
[edits](forwarding.txt) and [instruction counts](steps.txt).
[Covered vectors](modules/covered_vectors.coda) checks a store in the
upper half of a vector and the reverse order. See
[the result](modules/covered_vectors_less.coda) and [calls](vector_loops.txt).

## Five widths

A plain access covers 1, 2, 4, 8 or 16 bytes. Record that count with
the value. Two loads must agree on the count even if they both give
an i32. In [full_loads](modules/full_loads.coda), `width` stores four
bytes before reading eight. The store can succeed and the load can
still trap. In `repeat` only the first load of eight bytes can trap.
Move the store back a byte in `partial` and the high byte can change.

A store of two bytes can pass on a value masked by 65535, a halfword
just loaded or a literal below 65536. A byte store cannot in general
pass on a halfword. Compare `half` with `narrow`. The [result](modules/full_loads_less.coda)
keeps the first access even when nobody reads it, as in
[flat_loads](modules/flat_loads.coda) and its [result](modules/flat_loads_less.coda).
Check the [calls](loop_actions.txt) and [steps](steps.txt). In `masked`
Wasm can omit a mask used only by a store. Returning the masked word
takes one extra instruction and saves a memory read.

In [vector_loads](modules/vector_loads.coda), `all_widths` reads all
five widths at one address. Look back five entries to find the
original word. In `beside`, the fourth lane survives a store at
x+16. At x+15 the last byte of the vector may change. See the
[result](modules/vector_loads_less.coda), [calls](vector_loops.txt)
and [edits](forwarding.txt).

## Equal fields

On a miss in the address list, try the latest fact on the dominator
path. Its memory state and width must match. Ask [affine](../../../../coda/graph/affine.lyr)
for a constant difference of zero modulo 2^32. An unknown difference
cannot prove equality. The [cache for disjoint stores](#separate-slots)
rounds down both distances. A gap of zero and a gap that can be
either zero or 2^31 both give (0, 65535), so ask for the exact gap.

In [equal_fields](modules/equal_fields.coda), clearing the top two
bits of x before multiplying by four gives the same address as 4x.
In `low`, clearing bit zero as well changes the address for odd x.
In `dominates` both paths retain the fact. In `split` a byte store
on just one path prevents reuse. See the [result](modules/equal_fields_less.coda),
[edits](forwarding.txt), [calls](loop_actions.txt) and [steps](steps.txt).

In [tagged_bytes](modules/tagged_bytes.coda), `halves` reuses the high
word after a pair of stores. Computing it from the i64 instead of
reloading it takes one more Wasm instruction in the full sequence.

## Stored bits

A byte store drops bits 8 and up. A halfword store drops bits 16 and
up. Ask [expression_bits](../../../../coda/graph/expression_bits.lyr)
for the bits that may be set in the input. Only when all of them fit
can a load at the same width return the original value. This proof
says nothing about whether the store will trap.

In [stored_bits](modules/stored_bits.coda), shifting an i32 right by
24 with zero fill leaves one byte. A shift by 23 can leave nine bits
and a signed shift can copy a one into every high bit. In `plus`,
adding 128 to a seven-bit value gives at most 255. In `carry`, adding
129 can give 256. Compare `pack` with `spill` and `flag` with `high`
for shifts of a byte and of an i64 comparison result.

The [address query](../../../../coda/graph/affine.lyr) uses the same
bits. A byte x has bit 8 clear, so x OR 256 equals x + 256 in `field`.
Bit 7 can vary in `overlap`. Try 128 in the [calls](loop_actions.txt).
The first load stays in both. See the [result](modules/stored_bits_less.coda)
and [edits](forwarding.txt).

In `again` the stored value is already needed later. In `top` Wasm
must keep it in a local to replace the reload. This takes an extra
instruction before an out-of-bounds trap. See the [counts](steps.txt).

## Word parts

The [expression query](../../../../coda/graph/expression_bits.lyr) and
`ranges` use the same [bit operations](../../../../coda/graph/bit_facts.lyr).
The query sees definitions alone. The three-level limit still bounds it
to seven definitions, including in a graph with repeated operands.

In [word_parts](modules/word_parts.coda), the following expressions
keep all their bits through a byte store.

- `top` divides an unsigned word by 2^24. The largest quotient is 255.
  With 2^24 - 1 in `extra` the quotient can be 256.
- `triple` scales six bits by three. Adding the shifted and unshifted
  copies gives at most 189. In `fifth` the product can reach 315.
- `minus` subtracts a byte from 255. Subtracting it from 254 can borrow
  past the high bit. In `cancel` both operands name the same value.
  Two different values with equal masks can differ in every bit.

For unsigned division and remainder the whole divisor must be a known
power of two to select bits this way. In `variable` the two possible
divisors have the same low five bits. With an input of 511, returning
the remainder directly would give 511 instead of 255. In `zero` the
division can trap before the store. In `field` the remainder modulo
256 leaves bit 8 clear, so the two addresses agree. Try 256 as the
input to `overlap`, which takes the remainder modulo 257.

See the [result](modules/word_parts_less.coda), [calls](loop_actions.txt),
[edits](forwarding.txt) and [steps](steps.txt). In `rest` the halfword
store can drop an unused remainder modulo 65536. Keeping that value to
avoid the reload takes one more Wasm instruction.

### Odd scales

In the [edits](remaining.txt) to [tagged_peaks](modules/tagged_peaks.coda),
let B = 2^28 and q be the unsigned quotient by B. Then 0 ≤ q ≤ 15,
so flipping bit 28 gives B + q. The upper end in `flip` is 7q + 6.

- At scale 7 the lower end is 7(B + q) − 8B = 7q − B modulo 2^32.
  It always exceeds the upper end as an unsigned word. Skip the
  vector copy even though the modular difference is large.
- At scale B + 1 the lower end is (q − 7)B + q modulo 2^32, since
  B² vanishes. At q = 7 the loop runs from 7 up to 55, giving 48
  iterations. Keep the vector copy.

## Field residues

The [affine query](../../../../coda/graph/affine.lyr) writes a base with
fixed low bits as `r + step*j`. Compare both addresses using the same j.
For a difference of two forms on one base, subtract their scales before
applying the step. With distinct bases their indices stay independent.

In [residue_checks](modules/residue_checks.coda) clearing the low three
bits, then shifting right by one gives a multiple b of four. This also
holds with a signed shift by 33, since the count is taken modulo 32.
In `twice`, let a be `5*b` modulo 2^32. If a is below 64 it is at most
60. Then `10*b + 7` is at most 127, even if the first product wrapped.
In `past`, input 24 gives b = 12 and adding eight reaches 128.
In `third`, unsigned division by three takes 184 to 61. In `odd`,
312 modulo 255 gives 57. Neither operation preserves the needed bits.

In [residue_reads](modules/residue_reads.coda), a byte store succeeds at
a multiple of four. With a page boundary at 65536 the last such start
is 65532. A read three bytes later is safe. Four bytes later it can trap.
In `half`, setting bit 2 before unsigned division by two makes the start
two modulo four. One more byte is safe, but a halfword there might cross
the end. The original store can still trap, so retain it.

Compare the [checks](modules/residue_checks_less.coda) and
[reads](modules/residue_reads_less.coda) with the [edits](forwarding.txt),
[calls](slot_actions.txt) and [counts](steps.txt).

## Separate slots

For a fact of width w at x and a store of size s at y, byte overlap
requires `y - x` in `[1 - s, w - 1]` modulo 2^32. Bound that difference
with [affine residues](../../../../coda/graph/affine.lyr). If its least
word is at least w and its greatest at most `2^32 - s`, no such byte
exists. This includes s = 1. The store can still trap.

[Loads](../../../../coda/graph/loads.lyr) caches two lower bounds for
each address pair. Keep the low endpoint and the complement of the high
endpoint, each capped at 65535 to fit the existing space. The widths
can change on the next use of the same pair. Test them on every hit.

In [separate_slots](modules/separate_slots.coda), the difference between
`8*x` and `8*y + 4` is always four modulo eight. In `several`, subtract
the two scales first. The gap between `4*x` and `12*x + 4` has the same
residue. Using different indices instead permits overlap. In `wider`,
a gap of five modulo eight can mean three bytes back. Writing one byte
is safe for the earlier word. Writing four can change its first byte.
In `prior`, one store preserves a byte but can change the whole word.

In [tagged_bytes](modules/tagged_bytes.coda), `apart` can use the low
word directly. The second load, four bytes later, can read either the
high word or the original data. Keeping the low word in a local costs
extra Wasm instructions even on the first store's trapping path.

Compare the [result](modules/separate_slots_less.coda), [edits](forwarding.txt),
[calls](slot_actions.txt) and [counts](steps.txt).

## Fixed gaps

Subtract the [affine forms](../../../../coda/graph/affine.lyr) first.
If one term remains, write the difference as
`m * (r + step*i) + d`. When `m * step` vanishes modulo 2^32 the gap
is always `m*r + d`. Two independent inputs with the same fixed low
bits cannot share i. Keep their two coefficients separate.

In [fixed_gaps](modules/fixed_gaps.coda), let k = 2^29.

- In `equal` and `back`, x is a multiple of eight, so (k + 1)x = x.
  In `maybe`, x = 4 gives an in-bounds store followed by a load at
  2^31 + 4. In `pair`, distinct inputs can address different words.
- In `tag`, x is three modulo eight. Subtracting 3k after the product
  recovers x. Subtracting one less in `late` reads a byte further on.
  In `slot`, shifting a multiple of sixteen right by one leaves a
  multiple of eight. In `lose`, shifting eight gives four.
- In `zero`, kx always vanishes. In `high`, input four sets bit 31.
- In `window`, the first comparison gives x < y. Since y fits in a
  halfword, x + 3 < y + 3. In `short`, x = 8 and y = 9 leave no room
  for x + 4. In `wrap`, y = 2^32 − 1 makes y + 3 wrap to two.
  A fixed gap alone cannot justify either comparison.

Compare the [result](modules/fixed_gaps_less.coda), [edits](forwarding.txt),
[calls](slot_actions.txt) and [counts](remaining_steps.txt).

## Nested loop domains

In [nested_domains](modules/nested_domains.coda), the body edge of
each header must dominate its only jump back. Check that the target
dominates the jump and that its only other incoming edge, if present,
is a jump back dominated by that target. The first visit therefore
uses the tested edge. Apply the outer body's bounds on entry to an
inner header, before reusing its row for the inner recurrence. Restore
them on leaving the dominated blocks. No fixed number of axes is needed.

In `volume`, `(6*i + j)*7 + k` reaches 209 at (4, 5, 6). A limit of
210 is safe and 209 traps. In `triangle`, the row base grows by 15 and
the column by two up to the row index. Row 14 reaches 224. In `bypass`
a second way into the body skips the guard. A nonzero input reaches
the failing check at five.

## Rectangular sums

In [box_sums](modules/box_sums.coda), each axis of `box` is at most 15.
The last index is 3374. Lowering the check by one must preserve its trap.
Changing the row stride keeps the check provable but requires a different
sum. In [nested_domains](modules/nested_domains.coda) only `volume`
collapses. The inner loop of `triangle` steps by two and uses an inclusive bound.

For a rectangle of size m by n, `patch` subtracts
`(i + 2)(j - 1) + i` from its seed at each point. With T(k) = k(k - 1)/2
the total subtracted is `(T(m) + 2m)(T(n) - n) + nT(m)`. An empty axis
leaves the seed unchanged. In `grid`, compare T(mn) at volumes 65536
and 65537. The second product overflows before division by two.
Use the [exact output](modules/box_sums_closed.coda) for large unsigned
inputs. The [edits](forwarding.txt) exercise the [proof conditions](../../../../coda/graph/reduction.md#rectangular-nests).
Compare the [values](field_actions.txt) and [instruction counts](remaining_steps.txt).

In [box_powers](modules/box_powers.coda), `fifth` sums the fifth power
of the dense index. Substituting one component for the last factor
invalidates independence. The sum in `mixed` subtracts
`i⁴j³ - j⁵ + (i - j)²` from its seed at each point. For lengths m and n
and power sums S from zero to the length exclusive, subtract

    S₄(m) S₃(n) - m S₅(n) + n S₂(m) - 2 S₁(m) S₁(n) + m S₂(n)

For m = 4 and n = 5 this gives 4670. Check the large inputs against the
[closed form](modules/box_powers_closed.coda). An independent check uses
the forward differences of xᵈ at zero. Multiply each difference of order
r by the binomial coefficient C(n, r + 1), then add in unbounded arithmetic
before reducing to a word. The two sixth-power edits exercise both
an ordinary and a dense axis. The `powers_budget`
edit makes a fourth power of a difference and exhausts the distribution
budget even though the individual degrees fit.

In [rising_sums](modules/rising_sums.coda), a single interval adds
the even powers and subtracts the odd powers from degree six through
ten. Compare the [closed forms](modules/rising_sums_closed.coda) with
the forward differences above. Check the original at lengths zero
or one and at 101. Use the reduced forms for large unsigned lengths.
The eleventh-power edit exceeds the space for one exponent. A check,
a carried factor, a signed comparison or a step of two from zero
also keeps the loop. Starting at one skips a zero term. See the
[formulas](../../../../coda/graph/reduction.md#dense-indices-and-shared-factors).

## Runtime starts

For affine sums over several axes, check the [reflection bound](../../../../coda/graph/reduction.md#reflected-indices)
before halving a product. Compare `near`, `far` and `wide` in [the runs](field_actions.txt).

In [variable_sums](modules/variable_sums.coda) the first arguments
give the starts, then the bounds, then the seed. Compare the
[closed forms](modules/variable_sums_closed.coda) with the original
for small intervals. Use finite differences at the lower endpoint
for long intervals, including those crossing the sign bit.

* `length` adds one per visit. `line` adds seed·i + 3, `gap` and
  `stride` add i − i² with steps one and seven. `tenth` sums i¹⁰.
  For `third` take differences of (a + 3j)⁴. The upper bound can
  reach 2³² − 3. Increasing it by one admits a wrapping increment.
* `row` adds i·b + j with inner bound b. In `axes` multiply the outer
  square sum by the middle trip count and the inner sum. Check
  an empty inner axis even with a nonempty outer interval.
* `fixed` adds the start at most once. `ordered` forces the start
  below or at the bound. `same` tests a value against itself.
  `idle` returns the seed after a terminating index-only loop.

The [edits](forwarding.txt) also check that neither an enclosing index
nor a carried sum can supply an independent start. See the
[proof](../../../../coda/graph/reduction.md#runtime-starts).

## Offset sums

Compare [offset_sums](modules/offset_sums.coda) with its
[closed forms](modules/offset_sums_closed.coda) at the lower endpoint,
below it and above it. Treat both endpoints as unsigned. Preserve the
seed exactly once even when an inner interval is empty.

* `odd` adds the first floor(n/2) odd integers, whose sum is
  floor(n/2)². `ticks` counts the integers from one up to n exclusive.
* For `gap`, sum i − i² from seven. For `biased`, sum seed·i + 3 from
  three. `prefix` omits the fourth powers of zero through four.
  `forced` sets the low three bits of n, so its prefix always fits.
* `fifth` adds fifth powers starting at five with step three. Take forward
  differences of (5 + 3j)⁵ at zero. Multiply the difference of order r
  by C(m,r+1) for m visits and sum for r from zero to five.
* `row` adds i·b + j with b the inner bound. Rows start at two and
  columns at three. In `axes`, multiply the outer square sum by the
  middle trip count and the inner index sum.
* `near` visits at most −5 and −3 as unsigned words. `fixed` adds
  four once when its bound exceeds four. `empty` never enters the
  body. The direct back edge of `idle` reaches the largest word.

The [edits](forwarding.txt) change parity, make a latch fall short,
introduce a check or use an enclosing bound. Check the
[termination conditions](../../../../coda/graph/reduction.md#strided-intervals)
before running any large example.

## Strided sums

In [strided_sums](modules/strided_sums.coda), compare the original
loops with the [closed forms](modules/strided_sums_closed.coda).
For a masked unsigned bound n and step d, use m = ceil(n/d)
and add dᵏ times the sum of the first m powers starting at zero.
Use the [termination and rounding conditions](../../../../coda/graph/reduction.md#strided-intervals).

* `even` clears the low bit and adds every other index. The sum is
  m(m − 1). Removing the mask permits a bound the index cannot reach.
* `third` adds the squares of multiples of three. At the largest
  word the index reaches the bound exactly, but n + 2 would wrap.
* `shift` adds 2i + 1 at multiples of seven. Its contribution is
  7m(m − 1) + m. `cloud` adds tenth powers at multiples of five.
* `row` visits every second row and every third column. With p and q
  visits and inner bound b, the increment is bqp(p − 1) + 3pq(q − 1)/2.
  The flattened indices leave gaps. In `axes`, multiply the outer
  square sum by the middle trip count and the inner index sum.
* `huge` adds one exactly when the input's high bit is set.
  `fixed` adds three once for a nonzero masked bound.
  `once` and `threaded` preserve the seed. Lowering a constant
  back edge below the largest bound can make it repeat forever.

## Factored sums

In [factored_sums](modules/factored_sums.coda), compare the original
loops with the [single-interval reductions](modules/factored_sums_closed.coda).
Use lengths 0 or 1 and 101 for both forms. For large unsigned n, compute
T = n(n − 1)/2 and Q = n(n − 1)(2n − 1)/6 in unbounded integers. Add
the following amounts to the seed before reducing to a word.

| Function | Amount | Reason |
| --- | --- | --- |
| `fall` | T − Q | Subtracting the difference restores the accumulator. |
| `square` | n² | Consecutive squares telescope. |
| `cube` | n³ | Consecutive cubes telescope. |
| `mixed` | −2³¹Q + (2³¹ − 2 + u)T + 7n | The third input u stays dynamic. |
| `odd` | −Q − 2T − 3n | The linear and quadratic coefficients differ in parity. |
| `powers` | T² | The two tenth powers cancel. |
| `wrapped` | 3Q + (2³¹ − 1)T | The outer subtraction reverses both signs. |
| `seed` | 0 | (i + 1)(i − 1) − i² + 1 vanishes. |

The [edits](forwarding.txt) keep loops with a carried product, a changed
accumulator coefficient, a signed comparison, a larger step or a check.
For the parity argument see [the derivation](../../../../coda/graph/reduction.md#coefficients-on-a-single-interval).

## Strictly nested sums

In [chain_sums](modules/chain_sums.coda), `pairs` adds i² + j for
0 ≤ j < i < n. This has the shape i times the inner bound plus j, but
the variable row lengths leave gaps. The `box_limit` edit of `patch`
also has a strict inner bound. Summing (i + 2)(j − 1) + i over this
triangle gives −2C(n,2) + 4C(n,3) + 3C(n,4) before subtraction
from the seed. Keep the running sum out of every bound and every term.
An inner bound can skip a level in the
[binomial calculation](../../../../coda/graph/reduction.md#strictly-nested-bounds).

For 0 ≤ k < j < i < n, `power` subtracts i j² k². Its five factors and
three sums reach degree eight. The `chain_ninth` edit adds one factor,
so keep the loops. In `quads` each four-element subset contributes one
copy of the seed, in addition to the initial seed.

Check the [exact result](modules/chain_sums_closed.coda) at full-width
bounds by enumerating subsets for n from zero to eight. For each r,
multiply the r-th forward difference at zero by C(n,r), using unbounded
integers. Add the terms before reducing to a word. The [step counts](remaining_steps.txt)
include two sizes of the same three-level loop.

In [forest_sums](modules/forest_sums.coda), both j and k run below i
in `forked`. The term subtracted for each i is i times the square of
the sum of squares below i. In `slab` the independent axis j runs below
m, and k still runs below i. The `chain_mixed`, `chain_partial` and
`chain_skip` edits now exercise independent axes and shared bounds.

The five axes of `groups` form two independent trees, each of degree
eight including its sums. For i < m sum i² l³ with l and the unused
axis both below i. For j < n sum j² k⁴ with k below j. Multiply these
two sums before adding m. Use the same forward differences as above
for each tree separately to check the [wide results](modules/forest_sums_closed.coda).
Attaching another child to either saturated tree must keep the loops.

## Inclusive sums

In [inclusive_sums](modules/inclusive_sums.coda), `rise` counts pairs
with 0 ≤ j ≤ i < n. The increment in its bound has the literal first.
Add C(n+1,2) to the seed. For n = 2³² − 1 this adds 2³¹ modulo 2³².
In `layers` subtract C(n+2,3) for 0 ≤ k ≤ j ≤ i < n. Both inner exits
carry the next index and the sum straight to the enclosing header.
Changing either argument or skipping the parent must keep the loops.

In `twigs` both j and k run through i, contributing (i+1)² per row.
Add n(n+1)(2n+1)/6 to the seed. Even n = 1 needs the product of the
two constant terms. Evaluate these formulas before reducing to a word.
Compare the [closed forms](modules/inclusive_sums_closed.coda),
[edits](forwarding.txt), [calls](field_actions.txt) and
[instruction counts](remaining_steps.txt).

## Reassociated updates

In [additive_sums](modules/additive_sums.coda), `reflect` updates s to
i − (j − s) over a rectangle with sides n and m. It returns
m + m C(n,2) − n C(m,2). In `balance`, (s + s) − (s − j) adds j at
each pair 0 ≤ j < i < n, so the result is m + C(n,3). The edits that
change the coefficient of s to zero, a negative value or more than
one must keep the loops. Also keep products that contain s.

For `cubes`, both j and k run through i. The sum of j + k + 1 over
that square is (i+1)³. Add C(n+1,2)² to m and reduce to a word.
The `additive_direct` edit changes the order of additions. Compare
the [closed forms](modules/additive_sums_closed.coda) with the
[edits](forwarding.txt), [calls](field_actions.txt) and
[instruction counts](remaining_steps.txt).

## Shared sums

In [shared_sums](modules/shared_sums.coda), let i run below n and let
m be the initial sum. Compare the [closed forms](modules/shared_sums_closed.coda)
with the following identities in unbounded arithmetic, then keep the
low word.

- `skew` adds (j − k)³ for j, k < i. Exchanging j and k cancels
  each pair and the diagonal is zero. Only m remains. Changing the
  upper bound of k to j breaks this symmetry.
- `sloped` subtracts (i − j)(i + j) − m·j for j < i. The runtime
  factor m multiplies C(n,3). The result is
  m + (m − n)·C(n,3) − (n − 1)n(2n − 1)/6.
- `weighted` updates s to 2j − (k − s) for j ≤ i and k < i.
  Each i adds i(i + 1)²/2. The result is
  m + 2C(n,2) + 5C(n,3) + 3C(n,4).

Keep loops with a check, a product using the carried value or a
negative coefficient of the accumulator. See the
[reduction rules](../../../../coda/graph/reduction.md#strictly-nested-bounds).

## Idle nests

In [idle_nests](modules/idle_nests.coda), `single` returns its second
argument. In `stair` the inner loop exits straight to the outer header
with the same i + 1 used as its bound. Keep the preheader product 3n.
In `siblings` both inner loops run below i and exit through separate
latches. The result is the literal −7. In `vanish` the product
(j − j)(i + j) is zero. Folding it and removing invariant block
inputs leaves only the indices. Check the [same output](modules/idle_nests_closed.coda)
after isolated hoist and the full Wasm and AArch64 pipelines.

The edits in [forwarding](forwarding.txt) keep a live exit index,
non-unit steps, a stuck parent, checks and charges. In particular,
stepping by two can skip the largest unsigned bound forever. Use
the [termination proof](../../../../coda/graph/reduction.md#idle-counted-loops)
before testing large inputs on the reduced code.

## Calls through parameters

In [propagated_stores](modules/propagated_stores.coda), `relay` calls
`choose` with permuted arguments. Both possible writes in `apart` miss
the four bytes at p. One starts at p+4 and the other ends at p−1.
Moving either one byte closer keeps the load. The call itself can still
trap. In [propagated_grants](modules/propagated_grants.coda) the host
may write at most 3 × 4 bytes before the load at 12. Changing the
scale to five invalidates the proof, including on [replay](remembered.md).

The child in [process](modules/process.coda) can change the last byte
of a shared page before the parent returns from waiting. Its creation
requires `!memory` even though the call takes no address. Keep the
parent's load across the read-only call to `bytes`. See
[`copy_shared_last`](../linux/imports.txt).

[An owned slot](../ownership/modules/loaned_cell.coda) lends four
initialized bytes for reading. The pointer crosses a call and a tail
call. After lowering, the read in the callee stays and `loads` replaces
the caller's reload with its stored value. The caller still frees the
slot. See the [execution checks](../ownership/README.md).
