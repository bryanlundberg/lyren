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
