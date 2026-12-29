# Dependences between streams

For the ordering of loads and stores see [loops in lanes](../../../../coda/graph/vectors.md#loops-in-lanes).
The [input](modules/common_steps.coda) reads x, writes y and then
writes x. The [copy](modules/common_steps_less.coda) has to consider
distances 1..15 in both directions. Equal starts are safe.

## Common strides

In `apart` the starts are `32 + 38*i` and `48 + 38*j` with i and j
independently in 0..3. The gap is 16 plus a multiple of 38. Its
nearest values on either side of zero are −22 and 16. In `near`
subtract one from the second start to reach 15. Keep just the
forward test. Exchange the streams in `back`.

- In `equal`, zero is possible but all nonzero distances are at
  least 38. In `fall` count down by 38. In `cross` start at −28 and
  cross zero. In `twice` double the second stride.
- In `uneven` the strides 38 and 57 have greatest common divisor 19.
  At i = 2 and j = 1 the gap is −3. The least positive gap is 16.
- In `small` the strides 38 and 61 give gaps 3 and −12 at (2, 1)
  and (4, 2). Both tests must stay.
- In `over` each width is 3 × (2^30 − 4). Their sum exceeds
  a word. At i = j = 0 the gap is 4. Adding the widths modulo 2^32
  would miss that distance. In `full` a single width exceeds a word.
  At i = 4 and j = 0 the first start wraps to 36 and the gap is 12.

Compare [edits](bounds.txt), [scalar calls](remaining_actions.txt)
and [vector calls](vectors.txt). In the earlier [address steps](loops.md#address-steps)
the gap in `mixed` is 24 plus a multiple of 38. It reaches −14.
The edit to 48 changes 24 to 16 and removes the last test.

## Finite strides

In `finite` the gap is `64 + 353*j - 198*i`. The strides have no
common divisor above one. With both indices in 0..7 the nearest
gaps are 21 at (2, 1) and −22 at (4, 2). In `longer` let i reach
15. Now (11, 6) gives a gap of 4. The forward test must stay.
Reducing the upper bound of j to 3 removes it again.

[distances.lyr](distances.lyr) compares both orders with direct
enumeration for 24,576 pairs of four-term progressions. In the
first 8,192 one stride is one to four times the other. The rest
combine 16 independently chosen strides on each side with 64 offsets.
The largest strides give arcs that leave only a few words uncovered.

## Equal starts

The [input](modules/equal_steps.coda) needs both orders in all nine
functions. Where equality is impossible the [result](modules/equal_steps_less.coda)
can use one unsigned comparison for both orders. If every pair
overlaps across rounds, leave the loop scalar.

- In `apart` the gap is 4 plus a multiple of 19. It reaches 4 and
  −15 but never zero. In `equal` the starts coincide at (0, 0).
- In `tight` the only gaps are −3, 2 and 7. A vector copy could
  never run. In `touch` the gaps are −5, 0 and 5. Keep the copy
  and the equality test.
- With one input in 0..3 the gap in `shared` is `5*i - 7`, always
  in −7..8 and never zero. In `alias` it is `5*i - 5`, zero at 1.
  In `far` the gap is `19*i - 4`. Use the copy at 2 and 3.
- In `wrap` and `hit` the scale of the gap is 5 − 2^31. At even
  indices only the 5 contributes. From −7 no index in 0..7 lands
  at zero. From −10 the first such index is 2.

Compare [edits](bounds.txt), [original calls](remaining_actions.txt)
and [vector calls](vectors.txt). In [distances.lyr](distances.lyr)
also check equality by walking the 24,576 pairs above and 36,864
single progressions with scales near fractions of a word.

## Nested masks

In [these loops](modules/nested_masks.coda) the starts are `8*q + 16`
and `13*q + 11`. Their difference is `5*(q - 1)`. In `apart` the base
`(x & 28) | 1` is 1 modulo 4. In `flip` XOR has the same effect.
The gap is zero or at least 20. Neither [copy](modules/nested_masks_less.coda)
needs a guard. In `near` the mask 30 admits 3 at x = 2. A gap of 10
can carry bytes across rounds. Keep the forward test. Compare the
[scalar](remaining_actions.txt) and [vector](vectors.txt) calls at 12 rounds.

The [same query](../../../../coda/graph/expression_bits.lyr) proves
alignment in [field_masks](modules/field_masks.coda). In `carry`, adding
one to a word ending in 11 clears both low bits even at wrap. In `pair`
both operands of OR clear them. In `mixed` the second operand can set
bit one. In `depth` the AND lies beyond the three levels inspected.
Compare the [folded form](modules/field_masks_less.coda), [edits](bounds.txt)
and [calls](arithmetic.txt).

## Literal fields

For a word x and a literal k, both orders of OR add `k - (x & k)` to x.
XOR adds `k - 2 * (x & k)` modulo 2^32. Intersect the
[known bits](../../../../coda/graph/expression_bits.lyr) of x with k.
If the two masks agree, the offset is constant. For XOR compare their
doubles. They can agree even when bit 31 varies, since doubling drops
that bit. Every lower bit that varies still distinguishes the masks.
Only use facts from the definition, independent of paths.

In [literal_fields](modules/literal_fields.coda), `toggle` clears bit 4
and sets bit 2. The offset is −12. In `mixed` bit 2 is clear and bit 31
can vary. The offset is still 2^31 + 4. In `high` OR with the top bit
can add zero instead. In `whole` a byte at `8*i` leaves room for a word at
`(8*i) | 4`. In `past` the word at `(8*i) | 5` can cross the end of memory.
Compare the [result](modules/literal_fields_less.coda) and [calls](access_actions.txt).

In [literal_streams](modules/literal_streams.coda) the loop copies a word
from the first stream to the second, then writes it back to the first.

- In `apart` the starts differ by 16. In `clear` XOR clears a set bit and
  gives −16. Both [copies](modules/literal_streams_less.coda) save the test.
- In `near` the gap is always four. Only the scalar loop can run.
- In `toggle` the gap is 24 or 8, and in `vary` it is 20 or 4. Keep the test.
  With twelve turns, the word eight bytes after the second start is zero
  for either larger gap. For the smaller gaps the first word reaches it.

Compare the [edits](remaining.txt), [scalar calls](access_actions.txt)
and [vector calls](vector_loops.txt).

## Scaled tags

The [affine walk](../../../../coda/graph/affine.lyr) carries a scale m.
A word d vanishes under m modulo 2^32 exactly when every bit set in d
does. For nonzero m with t trailing zero bits, d must be a multiple
of 2^(32−t). For zero m every word vanishes.

For AND with k, subtract the intersection with the complement of k.
For OR add k and subtract the intersection with k. For XOR add k and
subtract that intersection twice. In each intersection take d to be
the upper mask less the lower mask. If `m*d` vanishes (`2*m*d` for XOR),
only the lower mask contributes to the offset. In `cleared`, the two
high bits drop out and clearing the two fixed low bits subtracts 12.

Keep the shared base while combining products at different scales.
In `common` they differ by one copy of `x | -8`. Dropping the tag in
only the even product would obscure that relation. The same holds
for `x & 7` in [large](modules/path_differences.coda). Try one more
definition when comparing equal scales or indexing memory facts.

In [scaled_tags](modules/scaled_tags.coda), `load` checks a byte address
made from the low 30 bits of a word times four. The read uses the whole
word times four. The addresses agree, including at wraps, so the unused
read can go. In `other` only 29 bits remain. For 536870912 the check sees
zero while the read sees 2147483648 and traps. In `flip` toggling bit 30
before doubling adds 2^31 either way. In `lower` toggling bit 29 adds
or subtracts 2^30. Compare the [result](modules/scaled_tags_less.coda),
[edits](remaining.txt) and [calls](access_actions.txt).

## Scaled starts

The loops in [scaled_streams](modules/scaled_streams.coda) use word
indices with two tag bits above the low eleven bits. The byte address
is four times the index. Compute the scale after reading the incoming
jump and before narrowing the index to its progression. As in
[scaled tags](#scaled-tags), bits 30 and 31 disappear.

- In `apart`, clearing the tag before scaling changes nothing. The
  second stream adds 16 bytes. In `set`, bit 2 of the index starts
  clear. Setting it along with bit 30 gives the same distance.
- In `equal` the starts agree despite flipping both high bits. A lane
  reads and writes only its own word. All three loops need no test.
- In `near`, the second stream starts four bytes later. The write
  supplies the next read, so the loop stays scalar.
- In `toggle`, bit 1 still matters. The gap is 24 or 8. In `vary`,
  clearing bit 2 leaves a gap of 20 or 4. Keep both paths. After
  twelve turns only the smaller gaps propagate the first word to
  the third word of the second stream.

Compare the [copies](modules/scaled_streams_less.coda), [edits](remaining.txt),
[scalar calls](access_actions.txt) and [vector calls](vector_loops.txt).

## Expression trips

[Expression trips](modules/expression_trips.coda) uses the same
[entry progression](../../../../coda/graph/affine.lyr) to bound the number
of rounds and to check the distance between two memory streams.

In `seven`, shifting the low byte right by five leaves at most seven
rounds. In `eight`, adding one can reach the threshold for a vector
copy. A byte and a halfword read give upper bounds of 255 and 65535.
Subtract the starting counters of 248 and 65528 to get at most seven
rounds again. A smaller upper end skips the loop. In `checked` dividing
the low byte by 32 leaves too few rounds for a copy without checks.
Dividing by 31 can reach eight.

In `apart` the common input is `(x & 56) >> 1`. It ranges from 0 to 28
in steps of four. The streams start at eight and thirteen times this
input plus sixteen. Their gap is zero or a multiple of twenty. No gap
from one through fifteen is possible. In `near` the mask is 60, so
the step is two. At x = 4 the gap is ten bytes. A store can then feed
a later read in the same group. Keep the scalar path for that gap.
Apply the input step only once when forming the difference.

Compare the [copies](modules/expression_trips_less.coda), [edits](forwarding.txt),
[scalar calls](loop_actions.txt), [vector calls](vector_loops.txt) and
[instruction counts](steps.txt).
