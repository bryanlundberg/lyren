# Loop bounds in suite 52

These [pass tests](README.md#passes) check the
[scalar evolution](../../../../coda/graph/bounds.md#scalar-evolution)
of loop inputs. Compare the rewrites in [bounds.txt](bounds.txt) and
the `lane_gap` rewrites in [passes.txt](passes.txt) with the results and
traps in [actions.txt](actions.txt) and the Wasm instruction counts in
[steps.txt](steps.txt).

[Progressions](modules/progressions.coda) joins equal and differing low bits.
`stride 0` reads the four items at indices 1, 4, 7 and 10, adds 4 each time
and returns 12 and 25. The optimized code must keep the load. A second seed
in `side` or a wrapping step in `wrap` can reach a failing check. In
`wrap`, starting at −3 and adding 4 always leaves the low bits `01`.
The loop cannot reach −1 and traps at 1. Change the seed to −5 and the
first step reaches −1, so the loop exits. In
[lanes](modules/lane_gap.coda) copying four words ahead is safe in groups
of four. Copying one word ahead must carry the previous store into the next
load. Both give 9 at byte 48 after twelve rounds.

[Coupled steps](modules/coupled_steps.coda) checks the body and exit of
loops with a varying limit. In `climb` the second input is always four
times the first plus three. A limit of 15 reaches byte 59 and exits at
63. In `down` the second counter forces at least eight steps down from
31, so the exit is below 16. A changing limit and a wrapping input must
still trap, and different rates leave a difference that varies.
In [stretched](stretched.lyr) `i4095` fills the recurrence table over
32 loops. Both differences in the last loop are zero. With one more
input, the first difference must still fold.

[Seed ranges](modules/seed_ranges.coda) starts `slice` in `[0, 3]` and
steps by 3 up to a limit in `[9, 16]`. Two to six turns put the companion
at most at 25 in the body and at least at 13 on exit. In `back` the exit
lies in `[1, 8]`. In `middle` the two extreme seeds reach the limit exactly
but an intermediate seed wraps. Keep its trap and the underflow in `under`.
In `related` the second index stays four times the first plus three, even
across wrap. Check the difference with independent inputs in `offset` and
two possible jumps from one switch in `choice`. The last two varying inputs
in `j4052` share a seed and step. Their 42 width slots just fit. In `j4053`
there is no room for all widths, so neither difference should fold.

[Remaining rounds](modules/remaining.coda) and [its countdown](modules/remaining_after.coda)
stop on the same visit. Check that [ahead and abreast](remaining.txt)
still recognise the loop. [Run both forms](remaining_actions.txt) with
an early exit, a shared zero, a trap and nested loops. In `observed`,
adding 0 + 1 + 2 + 3 reduces to adding six. The `remaining_index`
edit uses exclusive OR, which still needs the ascending index.
See [the rule](../../../../coda/graph/reduction.md#a-counter-that-only-stops-the-loop).

[Step distances](modules/step_distances.coda) compares a changing index
with a limit derived from the same input. In `window` the gap is 11 and
the step is 4, so three turns read bytes 4 through 15. In `tail` the gap
is 12. Starting at -13 as an unsigned word reaches the greatest word in
three turns. Starting at -12 wraps the limit to zero and skips the body.
With a gap of 11, `slip -12` wraps on its third step and traps on the
fourth visit. Keep the trap in `moving`, where the limit changes on every
turn, and the different counts from the two entries in `choice`.

[Relative indices](modules/relative_indices.coda) checks the distance from
the start and to the end of a slice. In `bytes` each load needs four of
the twelve bytes. In `rates` the difference grows by two and reaches 11 on
exit even when the two inputs wrap. In `past` a check that always holds in
the body can still trap on exit. Keep the checks against a doubling input
in `drift` and an independent input in `mixed`. In `cross` the differences
are 3, 1 and -1, so the third unsigned check must trap.

[Descending counters](modules/descending.coda) steps down by three from
`[23, 26]` toward `[5, 8]`. Five to seven turns leave the byte index at
least at 20 on exit and at most at 24 in the body. In `slice` a start
below 12 skips the body. With a gap of 11, `borrow 11` crosses zero and
must trap. In `middle` the extreme seeds 6 and 9 land on zero but seed 7
does not. The changing limit in `shift` must leave the exit check intact.

[Inclusive guards](modules/inclusive.coda) take the body on a false
comparison in both directions. The step of four lands on the endpoint
after two turns in `through` and `back`, so both need a third turn.
In `strict` the case for one enters the body. In `last` only the exit
can fail its check. Both `top -1` and `bottom 0` must keep running past
wrap and trap. Replacing the inclusive endpoint by its successor would
lose the trap there.

[Equality exits](modules/landings.coda) take four turns for a gap of 24
and step 6. Changing the gap to 23 makes it unreachable. In `around`,
three steps sum to 2^32 + 5. In `cycle`, three negative steps reach the
target in a period of four. In `rewind` all exit values fall in 1..4
after wrap. In `split` only some seeds wrap, so the exit can still trap.
Keep the checks for independent inputs, a moving limit and the opposite
guard. [bounds.lyr](bounds.lyr) compares the count with repeated addition
for all 65,536 pairs of steps and distances confined to the top byte.
Walk one cycle per step and record the first visit to each nonzero
distance. Both an immediate exit and an unreachable exit give zero.

[Moving targets](modules/meetings.coda) start 24 apart in `toward` and
move by 4 and -2. Four turns read the bytes at offsets 0, 4, 8 and 12.
In `twice` the left side of the equation `2*i + 5 = j` advances by 8.
The other side advances by 3. Raising its step to 4 makes the distance
of 15 impossible to close. In `closing` two constant seeds meet at 13.

Keep the traps for an unreachable target in `apart`, a doubling input
in `flee` and a masked value in `masked`. In `choice` the same predecessor
supplies a distance of 4 or 8. Only the second case traps. In `ordered`,
the changing upper limit must still allow the fifth check to fail.

In `miss` and `apart` the gap starts at 6 and changes by 4 per turn.
It cannot reach zero. The optimized loops have no exit edge, but the
check still traps when the counter reaches 3.

[Masked limits](modules/masked_trips.coda) put both endpoints to use.
`ascending` reads at most three words at offsets 0, 4 and 8. On exit
the offset can reach 12. Test both checks by shortening their bounds.
`descending` can take zero to three turns too. In `until` the target
is 4. In `shifted` the product must be zero, reached from -4 across
wrap. In `shared` the counter starts four before that same product.
Retain the common base when computing their difference. In `wider` the
target can also be 6, so the fifth body visit must still trap.

[Word distances](modules/word_distances.coda) checks the low bits of
differences. In `stripes` the residue 2 modulo 4 excludes both zero and
the greatest word. In `same` subtracting the scales leaves 16. Reducing
19 to 11 makes the fourth bit vary. In `borrow` either incoming value
ends in binary `001`. Subtracting a word ending in `100` gives `101`.
The other edge in `fork` allows a zero difference.

In `moving` one input advances by 13 and the other by 5. The difference
stays at 5 modulo 8 through wrap and on exit, even though the trip count
is unknown. A gap of 8 instead lets them meet after one turn in `catch`.
Keep the checks for unsigned order in `ordered` and distinct inputs in
`independent`.

## Short copies

Compare [short_copies](modules/short_copies.coda) with
[the result](modules/short_copies_less.coda) of `ahead abreast`.
The [pass requests](remaining.txt) move each count across its
[threshold](../../../../coda/graph/checks.md#short-loops).
Check the original in [remaining_actions.txt](remaining_actions.txt)
and the rewritten loops in [vectors.txt](vectors.txt).

In `seven` the first index and the limit share a base. At -8 the
loop stores seven words. At -7 the limit wraps to zero and it stores
none. Neither needs a vector copy. The same bound holds in `down`.
Keep vectorization in `eight`, in `reversed` where wrapping can give
a long loop and in `fork` where the switch supplies two starts.
In `early` the extra exit can save at most three comparisons. Four
are enough in `keep`. A check alone needs eight rounds, so `checked`
keeps its check and can still trap on the seventh round.

## Bounded ends

[bounded_copies](modules/bounded_copies.coda) and
[the result](modules/bounded_copies_less.coda) cover
[entry intervals](../../../../coda/graph/checks.md#short-loops).
In `both` even the least start is eight and the greatest limit is
fifteen. In `count` the three high bits give the number of rounds.
The [edits](remaining.txt) move the limit across the threshold for
a copy, including a negative scale and a shift by more than 31.

Keep a vector copy for `larger`, which reaches eight, and for
`crossing`, where subtracting one from a masked zero wraps.
Check the last stored word or the result of the early exit in
[remaining_actions.txt](remaining_actions.txt) and [vectors.txt](vectors.txt).
The last check in `test` fails for a limit of 18 and passes for 19.

## Cyclic gaps

Compare [cyclic_gaps](modules/cyclic_gaps.coda) with
[the result](modules/cyclic_gaps_less.coda) of `ahead abreast`.
See the [pass requests](remaining.txt), [actions](remaining_actions.txt)
and [vector runs](vectors.txt).

- In `seven` the [clipped difference](../../../../coda/graph/checks.md#short-loops)
  leaves at most seven rounds. In the earlier `relative_split` edit
  the four possible counts are 2, 1, 0 and 0. Drop both vector copies.
- In `small` the counter limit is twice a word in -4..-1 plus eight.
  The range is 0..6. Adding seven instead lets the limit wrap to
  the greatest word in `split`. Keep its vector copy.
- The gap in `before` runs from -127 to zero. It misses 1..15,
  including at equal starts. For `both` test only the reverse order.
  In the `cyclic_wide` edit the gap is `(9 - 2^30)*x`. Only multiples
  of four can come close. The first positive gap is 36 at x = 4.
  In `crossing` one more byte brings both directions into play.
  In `wrapped` the second stream starts in -7..0 and can trap.
- [distances.lyr](distances.lyr) reverses either or both arcs of
  each interval pair. It also checks the affine image and the clipped
  interval against every word on short arcs.

## Relative gaps

Compare [relative_gaps](modules/relative_gaps.coda) with
[the result](modules/relative_gaps_less.coda) of `ahead abreast`.
See [the edits](remaining.txt), [original actions](remaining_actions.txt)
and [vector runs](vectors.txt).

- In `separate` the addresses are `8*x` and `9*x + 16` for x in 0..127.
  They stay at least sixteen bytes apart. In `later` the gap can
  be as small as four bytes. Keep one guard for the forward order and
  in `prior` one for the reverse. At an offset of -1 the gap can cross
  zero. Keep both directions.
- For stream i in `shared` the start is `(24 + i)*x + 16*i + i*i`.
  Consecutive streams are at least seventeen bytes apart. No pair
  needs a test. Run 1,024 turns at x = 0 and 127. The returned first
  word must be 1 at both ends.
- For x in 0..3, `shorter` has x + 4 rounds and `down` has 7 - x.
  Neither reaches eight. Keep a copy for x + 5 in `longer`. At most
  three rounds reach the early exit test of `stop`.

## Bounded addresses

Compare [bounded_lanes](modules/bounded_lanes.coda) before and
[after](modules/bounded_lanes_less.coda) `abreast`. See the
[pass requests](remaining.txt), [actions](remaining_actions.txt)
and [vector runs](vectors.txt). For every pair of sampled intervals
[distances.lyr](distances.lyr) shifts one interval by each distance
from 1 to 17 and checks intersection on the circle.

- In `apart` the least gap is 16. Moving the second stream back one
  byte needs a test. In `touch` the greatest gap is zero.
- In `forward` the gap can be 0..14. Even with both orders only
  the forward test remains. In `reverse` keep the other direction.
  In `wrap` the first address can approach 2^32 from below and the
  second from above zero. The gap is always in 1..15, so keep only
  the scalar loop. Starting at −22 admits 15 through 29 and needs a
  test. Starting at −23 admits 16 through 30 and needs none.
- For `unknown` with inputs 19 and 0, the addresses are 18 and 23.
  The byte 9 moves five bytes per overlapping copy and reaches byte
  58. The load at 55 reads 9 in its high byte.
- In `bands` the eleven streams start in separate 128-byte intervals
  spaced 4,096 bytes apart. None of the 55 pairs needs a test. Run
  1,024 turns with inputs i for i from 0 through 10. The word 160
  bytes after the first start must be 1. With four turns it stays zero.

## Masked addresses

Compare [masked_lanes](modules/masked_lanes.coda) and the
[rewritten loops](modules/masked_lanes_less.coda). Check both the scalar
rows in [flat.txt](flat.txt) and the vector rows in [vectors.txt](vectors.txt).

In `aligned` both addresses have four clear low bits. In `shared`
only two are clear but the difference of the scales is four. In
`tagged` the starts are 16 bytes apart modulo 32 even though both
low fields are 31. All three loops can drop the overlap test. In
`near` the unsafe gap of four bytes must still copy 9 along the array.
In `difference` the result is four times a word ending in binary
`11`, so its low four bits give 12.

In `many` alignment rules out all 55 hazards. Giving the fifth
address only two clear bits restores ten tests. For timing, export
just `many` and compare before and after `ranges dead abreast`.
Pass 1024 turns and eleven addresses `4097*i` for i from 0 through
10. The result must be 1. With addresses i instead, all eleven stores
write the same location each round and the result must be 11. Check
short runs separately. Four turns take the scalar path.

## Shared tests

[Lane tests](modules/lane_tests.coda) checks the run-time guards that
[abreast](../../../../coda/graph/vectors.md#loops-in-lanes) puts in front
of a loop. In `copies` the two corresponding pairs have the same distance.
Moving one destination by four bytes needs another test. In `orders` the
last store puts both directions at risk for the second pair. With inputs
`16 4 0` keeping just the first direction gives 5 instead of 4.
In `clash` distances 16,384 apart have the same hash.
Dropping the second test gives 3
instead of 1 for `16 16384 4`.

Run the same requests on the [original](flat.txt) and
[vectorized](vectors.txt) modules. The usual sequence in
[through_passes](requests.lyr) leaves vectorization to a separate pass.

In `forty` the last pair has the same gap as an earlier pair,
`(194 - 185) * x = (185 - 176) * x`. The table is already full.
Changing the earlier multiplier 117 to 118 gives 41 distinct tests.
Keep that loop scalar, as well as `independent` with 55 distinct tests.

In [directions](modules/directions.coda) the first two stores of
`facing` need a test of `y - x`. The last two need `x - y`. Check
both orders in [one test](modules/directions_less.coda). Keeping just
the first would give 6 instead of 5 for `16 4 0`. Moving the fourth
address by four bytes needs a separate test.

The 16 streams of `zigzag` give 41 different signed gaps to test.
Pairing opposites leaves 20 tests of both orders and one of a single
order. A multiplier of 94 in place of 24 leaves enough extra tests
to exceed the limit on code growth. Only `facing` then changes.

## Equal starts

In [in_place](modules/in_place.coda) the two inputs of `together`
start at the same address. The second load sees the first store.
The last word of 17 rounds is 4, including the scalar tail.
[The vector loop](modules/in_place_less.coda) needs no distance test.
In `update` and `wide` the addresses come from separate arguments.
Use the vector loop at equal starts but keep the scalar loop for
distances of one word in either direction.

With zeroed memory, `update 17 0 0` writes 7 over 1 before it reads
the word back and adds 2. Moving the second address forward by four
bytes carries each increment into the next round, so the last result
is 19. Moving the first address forward instead lets the last round
overwrite the result of the previous one with 1.

## Path differences

In [guarded](modules/path_differences.coda), compute `9*x + 16` and `8*x`
before testing `x < 8`. On the true edge the difference lies in 16 through
23. The [rewrite](modules/path_differences_less.coda) keeps the other
test. There, 8 traps and −1 returns −1. Increasing the limit to 9 or
lowering the second limit to 23 in [bounds.txt](bounds.txt) requires
both tests.

Joining 0 and 7 gives the same bound. So does subtracting products with
scales 0x80000000 and 0x7fffffff and adding 16. With scales 8 and 9
in `negative`, the result is `7 - (x & 7)`. In `split`, subtracting from
6 can reach 0xffffffff. In `independent`, equal intervals still allow
different inputs. Check both answers in [arithmetic.txt](arithmetic.txt).

In `loop` the seed increases by 16 plus its bottom three bits. After
three rounds these bits are zero. Compare [instruction counts](steps.txt)
for zero, seven and eight rounds. To time the removed test, export only
`loop`, run the usual passes and call it with 8,388,607 and varying seeds.

## Recovered bases

In the loop above, [share](../../../../coda/graph/shorter.md#recovering-a-base)
turns `(9*x + 16) - 8*x` into `x + 16`. This leaves the same test for
`ranges` to remove. The two products and the subtraction disappear.
Check the same seven and eight rounds in [steps.txt](steps.txt).

In [recovered_bases](modules/recovered_bases.coda), `root` asks twice
for the same difference with offset zero. The [result](modules/recovered_bases_less.coda)
uses the original input twice. The scales in `back` are −1 and −2.
In `part`, keep the division and its trap. In `live` both operands
have other readers. The [edits](bounds.txt) remove either extra read
and test both signs of 4095 and 4096. In `wide`, the scales differ by
2^32 + 1, so the high half changes from 1 to 4 when the low half is 3.
Check the two halves in [arithmetic.txt](arithmetic.txt).

## Entry turns

In [rise](modules/entry_turns.coda), `x` is between 0 and 7. From
`8*x` to `9*x + 4` the distance is 4 through 11. Stepping by 3 takes
two through four turns. The last load is at most at byte 12 and the
exit index is at least 8. In `fall` the inclusive distance is `12 - x`.
Stepping down by 2 takes three through six turns. The
[rewrite](modules/entry_turns_less.coda) drops both checks in each
function. Tightening either by one in [bounds.txt](bounds.txt) keeps it.

The positive part of `3 - x` in `split` ends at 3. In `closed`, the
comparison includes the endpoint and the bound is 4. In `wrapped`, the
modular gap is 9 through 16, but at zero the seed is −8 and the limit
is 1. The exit check must still trap. In `overflow 7`, stepping from
−8 to −1 by 2 wraps and enters the body a fifth time. In `other` the
two variables can differ. See [calls](remaining_actions.txt) and
[instruction counts](steps.txt).

[distances.lyr](distances.lyr) checks the four corners of each pair
of sampled intervals with steps 1 through 17. Use a short arc containing
the actual gap. Check the overshoot and turn count by quotient and
remainder, including zero when the loop skips its body.

## Unavoidable dependences

In [tight](modules/blocked_pairs.coda) the starts are `8*x` and `10*x + 1`
with x between 0 and 7. Their gap is always in 1..15. Even though the
individual intervals overlap, the vector test always fails. Moving the
second start by one in either direction admits 0 or 16. Keep both
copies in `alias` and `edge`.

In `odd`, both orders matter. The gap `2*x - 7` crosses zero but is
always odd. Adding one makes equality possible in `equal`. In `reverse`
the gap is in −15..−1. In `bands`, two independent inputs give 0..7 and
8..15. Moving the second interval up by one admits 16 in `loose`.
Compare [the four remaining copies](modules/blocked_pairs_less.coda)
and [the edits](remaining.txt). Run the [original](remaining_actions.txt)
and [rewritten](vectors.txt) functions with the same overlapping words.

[distances.lyr](distances.lyr) checks both shifted windows for four
orientations of 3,025 pairs of sample intervals. In each of the 24,200
cases, walk the two arcs until a difference lies outside the window
or every pair of words has been checked.

## Strided gaps

In [apart](modules/spaced_gaps.coda) the starts are `8*x + 16` and
`41*x` with x in 0..7. The gap `33*x - 16` jumps from −16 to 17.
Neither direction needs a test in the [rewrite](modules/spaced_gaps_less.coda).
Replacing 41 by 39 admits 15 in `near`. Keep only the forward test.
Exchange the addresses in `back` and `close`. In `same`, consecutive
gaps are 0 and 17. In `fixed`, the first start is always 16.

In `wide` the gap is `(2^30 + 3)*x`. Its width overflows. At x = 4
the gap is 12, so three copies carry the initial word 36 bytes forward.
No gap in −15..−1 occurs, so the [test](modules/spaced_gaps_less.coda)
only needs the forward direction. With just the low two bits of x
in [this edit](remaining.txt), the width fits and the only small gap
is zero. Check the [original](remaining_actions.txt) and [rewritten](vectors.txt)
functions, including the trap at x = 1.

Suite 52 runs [distances.lyr](distances.lyr) twice to give each group
its own step budget. Empty input checks pairs of intervals from
[the same endpoints](samples.lyr) as [bounds.lyr](bounds.lyr).
The byte `a` checks affine extrema, exit steps, [wrapped gaps](#wrapped-gaps)
and [independent strides](#independent-strides).
Empty input also checks 282,880 progressions starting at −64 through 63
with magnitudes 0 through 64 in both directions and 1 through 17 steps.
Compare the test for 1..15 with direct enumeration, including the start.

## Trip peaks

Run `ahead abreast` on [trip_peaks](modules/trip_peaks.coda). The
[result](modules/trip_peaks_less.coda) keeps five of the ten copies.
Compare [the edits](remaining.txt), [original calls](remaining_actions.txt)
and [rewritten calls](vectors.txt).

In `fall` the start is `-7*x` and the limit is `7 - 8*x` for x in
0..15. At most seven rounds run. In `rise` only x = 0 enters, from
zero to seven. A limit of eight in `edge` justifies a copy. With an
early exit, three rounds in `early` are too few but four in `late`
suffice. In `high`, shifting the base interval −16..−1 to start at
zero gives the same two expressions as in `rise`.

In `middle`, from `2*x - 8` to `x + 4`, neither endpoint enters.
At x = 4 the first expression wraps to zero and eight rounds run.
In `before`, from `6 - 2*x` to `11 - x` for x in 0..7, the maximum
is eight at x = 3, just before the wrap. Reducing either limit by
one drops the copy.

In `even`, doubling the two scales gives 4 and 0 modulo 2^32.
Even inputs take at most seven rounds and odd inputs at most five.
In `twice`, the doubled steps still span more than a word. Keep
the copy. [distances.lyr](distances.lyr) compares the maximum with
repeated addition for all 10,000 combinations of two scales and two
offsets from the ten endpoints at widths 0..17, giving 180,000 cases.

## Ordered trip bounds

Run `ranges dead` on [peak_turns](modules/peak_turns.coda). Compare the
[result](modules/peak_turns_less.coda), [edits](remaining.txt),
[calls](remaining_actions.txt) and [instruction counts](steps.txt).
Each loop checks the number of visits in its body and again on exit.

In `rise`, x is in 0..15. The distance from −x to 2x + 7 modulo 2^32
is 3x + 7. Only x = 0 enters, so the greatest positive distance in
unsigned order is seven. The same bound works in reverse for `down`.
For an inclusive test, advance the limit by one in the direction of
travel before comparing the two words, as in `closed` and `below`.
With a step of three, `steps` makes at most three visits.

In `alternate`, odd inputs skip the loop. Even inputs enter with a
gap of 3x + 7, at most 49 at x = 14. In `wide` the arc of the difference
covers the whole word but the greatest positive distance is seven.
In `skip` no input enters. Keep zero as the lower count and use one as
the upper bound because zero there would discard the proof.

Two checks must still trap. With independent inputs 0 and 1 the loop
in `independent` tries to visit an eighth time. With x = 0 in `unsafe`
the counter goes from 7 to 5, 3, 1, then wraps. The positive distance
alone cannot prove the exit step fits. [distances.lyr](distances.lyr)
checks both a short arc and the whole circle against quotient and
remainder when the exit is known to fit.

## Exit residues

Run `ranges dead` on [aligned_turns](modules/aligned_turns.coda).
Compare the [result](modules/aligned_turns_less.coda), [edits](remaining.txt),
[calls](remaining_actions.txt) and [instruction counts](steps.txt).

In `rise`, take x in 0..15. The gap from x − 24 to 3x − 46 is even
whenever the body runs. Both endpoints can be odd or even. Pairing the
least seed with the greatest limit gives an odd distance, but no such
pair occurs. A step of two lands exactly on the limit even at the
greatest word. The same reasoning works down to zero in `down`. Adjust
the inclusive limits in `closed` and `below` before taking the residue.

With step four in `spare`, every positive gap is three modulo four.
The exit needs one spare unit. With step six in `six`, an even gap
allows overshoots of zero, two or four. At x = 15 the gap is eight and
the last step uses all four spare units. The low bits can come from a
mask in `masked`, from two independent even scales in `separate` or
from the odd seed and constant limit in `literal`.

At x = 15 in `unsafe`, stepping by two across a gap of seven wraps and
the fifth visit traps. In `short` a gap of six with step four needs two
spare units but only one is available. The third visit must trap.

[distances.lyr](distances.lyr) tests steps 1..64 against all residues
modulo 1, 2, 4, 8, 16, 32 and 64. For each of the 8,128 combinations,
enumerate a full cycle of remainders and check the greatest overshoot.
Place the limit where exactly that much space remains, then try one unit
less when the overshoot is positive. Also check steps 2^31 and 2^32 − 2.

## Unsigned order

Run `ranges dead` on [word_order](modules/word_order.coda). Compare
[the result](modules/word_order_less.coda), [edits](remaining.txt),
[calls](arithmetic.txt) and [instruction counts](steps.txt).

For `a <u b`, take the positive part of the ordinary difference b − a
after reducing each word. A minimum above zero proves the test true.
A maximum of zero proves it false. Between consecutive wraps the
ordinary difference is linear and its positive part is monotone.
[distances.lyr](distances.lyr) checks both extrema by repeated addition
on the 180,000 inputs used for [trip peaks](#trip-peaks). The maximum
also bounds [scalar trip counts](#ordered-trip-bounds).

In `tight`, 9x is below 8x + 8 for every x in 0..7. With 8x + 7 in
`touch` the last input gives equality. The reverse test in `never`
is always false. In `branch` both expressions predate the test on x.
Only its true arm restricts x to 0..7. In `upper`, x is in −7..−1 on
that arm. The edits also compare each expression with a literal.

In `wrap` the two words alternate between the lower and upper halves
together. In `jump` they separate at x = 2. In `middle` the comparison
of 2x − 12 with x − 8 succeeds at both ends of 0..7 but fails at 4
and 5. Keep the comparisons of independent bases and of x + 1 with
x + 2 for unrestricted x. In `loop`, each visit restricts x to 0..7,
so 8x is below 9x + 16. The trap and both products disappear.

## Minimum trip counts

Run `ranges dead` on [least_turns](modules/least_turns.coda). Check
[the result](modules/least_turns_less.coda), [edits](remaining.txt),
[calls](remaining_actions.txt) and [instruction counts](steps.txt).
After proving the [exit fits](#exit-residues), use both extrema from
[unsigned order](#unsigned-order) to tighten the [counts](#ordered-trip-bounds).

In `rise` the seed is 7x − 28 and the limit is 8x − 26 for x in 0..15.
Both wrap between x = 3 and x = 4. The gap stays positive at x + 2, so
the exit count is in 2..17 even though the seed and limit intervals
overlap. Reverse the direction in `down`, include the endpoint in
`closed` and `below`, and round up to 1..9 visits in `stride`.

In `alternate` the gap is x + 7 on both parities. In `wide` the modular
arc covers the whole word. Even inputs have a gap of 2^31 + 7 and odd
inputs a gap of seven. With a step of 2^30 there are three visits or one.

Keep the exit checks when the bases are independent or the loop can
skip its body. At x = 3 in `miss` the limit has already wrapped but
the seed has not. At odd inputs in `touch` both words are equal.
[distances.lyr](distances.lyr) supplies the exact distance at each corner
where the exit is known to fit. A short arc and the whole circle must
give the same exact count. An upper distance alone must allow that count.

## Wrapped gaps

In [apart](modules/wrapped_gaps.coda) the starts differ by
`(9 - 2^31)*x` for x in 0..7. Odd inputs land far apart. Even inputs
give 0, 18, 36 or 54. Neither order can give a gap of 1..15 bytes.
The [copy](modules/wrapped_gaps_less.coda) needs no distance test.
In `near` the coefficient is two less. At x = 2, a gap of 14
propagates the input word to offset 28. Keep that order. Exchange
the addresses in `back` and `close`. Use an even scale in `even`,
a constant start in `fixed` and inputs −8..−1 in `high`.

In `last`, the last input reaches a gap of 3 since
`7 * 613566757 = 2^32 + 3`. In `miss`, raising the scale by two
gives 17 instead. [Edits](remaining.txt) shorten the interval,
put the gap exactly at 16 and allow both orders by shifting one start.
Compare [scalar](remaining_actions.txt) and [lane](vectors.txt) results,
including out-of-bounds traps.

For each width 0..17, [distances.lyr](distances.lyr) enumerates the
two orders with 64 scales near a half, third, quarter or seventh of
the modulus and offsets −16..15. Check six whole-word inputs separately
where the period alone determines the reachable offsets.

## Independent strides

In [apart](modules/separate_steps.coda) one start is in 32..38 and
the other takes eight values starting at 16, spaced 38 bytes apart.
The second start can be 16 or 54 but nothing between them. The
minimum gap of 16 allows a [copy](modules/separate_steps_less.coda)
without a distance test. A spacing of 37 in `near` admits 53.
With the other start at 38 the gap is 15, so the copy must test
the forward direction. Exchange the streams in `back` and `close`.

In `fall` the larger range counts down from 54. In `cross` it starts
at −1 and crosses zero. In `high` the first start uses a mask that
forces the high bits. In `over` the product wraps more than once.
Input 4 gives 48, only ten bytes above 38. In `almost` both arcs
are wide enough to overflow the enlarged window. Keep both orders
in these last two functions. Check [edits](remaining.txt) on each
side of the 16-byte boundary and compare [original](remaining_actions.txt)
and [rewritten](vectors.txt) runs including traps.

[distances.lyr](distances.lyr) compares both orders against all pairs
from a dense interval of width 0..15 and four addresses starting in
−40..23 with a spacing of 1..40. A separate check makes the enlarged
window exactly 2^32 bytes wide.

## Stepped inputs

Let K be 2^30. In [short](modules/stepped_turns.coda) the input x is
masked with 60. Its values are 0, 4, …, 60, so K times x is zero
modulo 2^32. The counter starts at `(K - 1)*x` and stops at
`(K + 2)*x + 7`. At x = 0 it runs seven times. Otherwise the seed
is already above the limit. The [result](modules/stepped_turns_less.coda)
drops the check for fewer than seven earlier visits. In `loose`,
mask 62 admits x = 2, where thirteen turns would be needed. The
eighth visit must trap.

- In `down` exchange seed and limit and count down. In `high` the
  input is −61, −57, …, −1. The offsets compensate for the first
  value so the same two expressions apply.
- In `join` the two inputs are multiples of eight and those same values
  plus four. Both keep the low two bits clear. Adding two instead
  leaves only one bit clear in `either`. Keep its check.
- In `path` use the limit of 64 only on the entering arm. Above
  that limit the function returns −1.
- In `rise` the two expressions reduce to `7*x - 112` and `8*x - 110`.
  They both wrap between 12 and 16, so the difference x + 2 is
  positive on every allowed input. Check the inclusive variant in
  `closed`, and the comparison alone in `always`. In `miss` only the
  upper expression has wrapped at 12. The loop skips and the check
  after the loop traps.
- In `gap` the modular difference reduces to x + 7. The largest
  possible value is 67. [Change](remaining.txt) the strict bound
  from 68 to 67 and the comparison must stay.

Compare [calls](remaining_actions.txt) and [instruction counts](steps.txt).
[distances.lyr](distances.lyr) compares the arc and both unsigned
extrema for 8,192 progressions with steps from 2 to 256, starting
near zero or ending near the greatest word. It also checks that a
mismatched lower bound cannot justify dropping intervening words.

## Masked bases

In [apart](modules/indexed_gaps.coda), x is masked with 28. The gap
between the two starts is `5*x`. Its first positive value is 20, so
the [copy](modules/indexed_gaps_less.coda) needs no test. With mask
30 in `near`, x = 2 gives a gap of 10. The quotient in `dense` has
the same endpoints 0 and 28 as `apart` but can also be 2. Keep both
of these forward tests.

Reverse the order in `back`, use a constant start in `fixed` and
add half the modulus to the scale in `wrap`. In `high` the values
−29, −25, …, −1 give gaps `5*(x + 1)` from −140 to zero, spaced by
20. In `cross` the gap is `5*x - 32`. It reaches −12 and 8, so test
both directions.

The last four functions check the length test. As in the
[stepped inputs](#stepped-inputs), `short` takes zero or seven turns. In
`flat`, multiplying the masked base by 2^30 always gives zero.
The limit is seven. Neither loop needs a copy. Keep one for `edge`
where 2 is possible and for `eight` where the first input admits
eight turns. See the [edits](bounds.txt), [original calls](remaining_actions.txt)
and [vector calls](vectors.txt).

## Address steps

In [apart](modules/address_steps.coda), x runs from 32 to 38 by two.
The other start is `16 + 19*(b & 14)`. Its first two values are 16
and 54, both at least 16 bytes from every x. The [copy](modules/address_steps_less.coda)
needs no distance test. In `near` the scale is 18 and 52 can follow
38 by 14. In `loose` the mask is 15 and 35 can be on either side of x.

Reverse the order in `back` and the stride in `fall`. In `high`
the base starts at −15 and advances by two. In `wrap` the scale is
19 − 2^31 so the step is still 38. In `zero` it vanishes.
In `mixed` the two masks agree but their inputs are independent.
With inputs 2 and 0 the starts are 70 and 56. In `over` use 4 for b
to reach 48 after wrapping. See the [edits](bounds.txt) and compare
[scalar](remaining_actions.txt) and [vector](vectors.txt) calls.
The [common stride](dependences.md#common-strides) rules out the
forward direction in `mixed`.
