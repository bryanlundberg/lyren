# Reads and checks that ask once

A program of the full dialect checks each address before it reads or writes there. A list
or a text has several words side by side, so a program often checks the same address again,
or the one four bytes behind it, and reads a word that it already has.
[`loads`](README.md#optimize-a-module) and [`checks`](README.md#optimize-a-module) leave the
second one out. This block reads two neighbours of a list:

```text
a = lt_u p 65533; check a; x = load32 p
q = add p 4
b = lt_u q 65533; check b; y = load32 q
```

becomes

```text
a = lt_u p 65529; check a; x = load32 p
q = add p 4
y = load32 q
```

## What a load knows

A store, a `copy`, a `fill`, an opaque call or an atomic form gives memory a new numbered
state. A load can take the value of an earlier load or store if

- both have [equal addresses](../../tests/compiler/coda/graph/forward.md#equal-fields)
  and the same width,
- the earlier one dominates it,
- and the states agree or every intervening definition is provably disjoint.

A block starts with the state that all its edges bring. It starts with a new one if they
disagree, even if each way did the same store. The first block of a loop does so too, since
a round may write. Behind that block the loop knows what it has read.

The earlier access could not have succeeded outside the memory. This works for
[all five widths](../../tests/compiler/coda/graph/forward.md#five-widths).
The [discarded bits](../../tests/compiler/coda/graph/forward.md#stored-bits) must be zero.

A plain store keeps up to four recent facts about [disjoint fields](../../tests/compiler/coda/graph/forward.md#disjoint-fields).
For older facts, [memory_versions.lyr](memory_versions.lyr) follows up to eight
store or [grant](imports.md#what-a-pass-may-assume) links and checks [both widths](../../tests/compiler/coda/graph/forward.md#store-widths)
at each step. A missing link or possible overlap stops that query.

A block can turn a `load32` into an input when all incoming edges know
its word and nothing before it changes memory. Prefer a literal address,
then an input. For a block parameter, [translate the address](../../tests/compiler/coda/graph/forward.md#memory-versions)
through each edge. [Joined](joined.lyr) records one value per predecessor.
Skip loop headers with unvisited backedges and blocks with 128 inputs:

```text
block 1: store32 a x, jump 3          block 1: store32 a x, jump 3 (x)
block 2: store32 a y, jump 3          block 2: store32 a y, jump 3 (y)
block 3: v = load32 a                 block 3 (v):
```

In a module without threads, a plain store to a literal range in memory goes if a
[later store covers it](../../tests/compiler/coda/graph/forward.md#covered-stores)
in the same block before a possible read. Both stores must fit. A check or charge
can intervene since memory [after a trap](../.x/spec/semantics.md) is unobservable.
A generated function hands on all but two words of its results at fixed addresses, so its
caller gets these words without the memory once [`embed`](embed.md) has joined the two.

Each address has a list of its own accesses, and a load looks at up to five. A pass that
goes through all accesses in front of a load pays for each of them. In a module whose loads
take turns at 64 addresses that was so dear that the tool spent its budget and gave no
answer, although it had taken the [request](README.md#size-of-a-request).

## A check that is there already

A check of a value goes if a check of the same value dominates it. `ranges` finds this too,
but only as long as it has room for what it learns about a block.

Two fields can also share a check. In
[aligned_fields](../../tests/compiler/coda/graph/modules/aligned_fields.coda),
`16 * i + 18 < 64` implies `16 * i + 24 < 61` for unsigned words. Both addresses
lie in the same group of 16 bytes, at offsets 2 and 8. The first check lets through
groups 0 to 3, so the second address is at most 56. A limit of 56 would keep the
second check. The write between them stays where it was.

Keep the last comparison for each base. Require dominance. Fields can
have different scales and lie in different groups, even across a wrap.
Use [fixed low bits](../../tests/compiler/coda/graph/forward.md#field-residues) before comparing them.

### Shifted fields

Suppose the earlier check gives `m*i + p < limit`. For nonzero m let s be
the greatest power of two dividing m. As i varies over all words, the
first address takes every value congruent to p modulo s. Its least value
is `low = p % s`. If low reaches the limit, no index passes. Otherwise
the surviving addresses are low plus multiples of s up to `limit - 1`.

For the second address `m*i + q`, [translate this progression](affine_gaps.lyr)
by `q - p` modulo 2^32. Its width is less than 2^32. If the last word
is below the first, the progression wrapped once. Its greatest member
is then `2^32 - s + q % s`, the last word with that suffix before zero.
Otherwise the last word is greatest. Compare that maximum with the second
exclusive limit. This also works for an odd scale, with s = 1.

In [shifted_fields](../../tests/compiler/coda/graph/modules/shifted_fields.coda),
`next` starts at 2, 18, 34 or 50. Adding 22 gives at most 72. Only
one arm needs that field. The [result](../../tests/compiler/coda/graph/modules/shifted_fields_less.coda)
keeps the branch and drops the second check. In `upper`, subtracting
10 gives −8, 8, 24 or 40. The unsigned maximum is −8. A limit of −7
admits it while −8 does not. See [calls](../../tests/compiler/coda/graph/remaining_actions.txt)
and [instruction counts](../../tests/compiler/coda/graph/steps.txt).

Suite 52 runs [distances](../../tests/compiler/coda/graph/distances.lyr)
with input `f` to compare 65,536 implications with direct enumeration.
Every scale is a multiple of 2^28, so sixteen indices cover a full period.

### Scaled fields

Consider a second check `n*i + q < next`. Write the admitted first
addresses as `low + s*j`. Then

    (m/s)*i + floor(p/s) = j  modulo 2^32 / s.

Since m/s is odd, [invert it](bounds.lyr) to recover i modulo that
period. If s divides n, every representative gives the same second
address. With `stride = n * inverse(m/s)` it starts at
`q - stride * floor(p/s)` and advances by stride for each j.
Use [affine_run](bounds.lyr) in the shorter direction. If the width
overflows, test for a [failing residue](#repeated-wraps) directly.

If s does not divide n, let d be the greatest power of two dividing n.
Adding `2^31 / d` to i leaves the first address unchanged and toggles
the high bit of the second. A limit at most 2^31 cannot accept both
addresses. For a higher limit test the larger address by doubling
n, q and next modulo 2^32. This removes the high bit from both sides.
Repeat until s divides the new scale.

In [scaled_fields](../../tests/compiler/coda/graph/modules/scaled_fields.coda),
`4*i + 2 < 40` admits 0..9 plus any multiple of 2^30. In `split` the
limit 10 misses three of the four groups. In `aliases` the limit is
3 × 2^30 + 10, one above the greatest index. In `edge` it is one less.
Compare the [result](../../tests/compiler/coda/graph/modules/scaled_fields_less.coda)
and [calls](../../tests/compiler/coda/graph/remaining_actions.txt).
Suite 52 sends `s` to [distances](../../tests/compiler/coda/graph/distances.lyr)
to check each proof over a full period for 65,536 combinations.

### Repeated wraps

For a nonzero limit h, an address y fails exactly when its complement
`2^32 - 1 - y` is below `2^32 - h`. This is the same question that
[lane dependences](affine_gaps.lyr) ask of a finite progression.

Take reduced start a and step t modulo M. If a misses the target
prefix, only the first member after each wrap can enter it. Write
`a + count*t = k*M + r`. For t > 0 the excess over boundary j*M
at that first member is `(r + (k-j)*M) % t`. Visit the k candidates
in reverse order as a progression modulo t. Its step is M modulo t.
The period decreases as in Euclidean division. Stop at a hit, a
constant progression or no crossings.

The initial period can be 2^32. Use [two words](number.lyr) for
the final term when needed. Since a and t are below M, k is at
most count. No table or loop proportional to k is needed.

In [wrapped_fields](../../tests/compiler/coda/graph/modules/wrapped_fields.coda),
`reach` attains its maximum at 13 of the indices 0..16. In `long`
the only failure would be at the excluded index -1. Adding one
stride in `last` moves that failure to -2, the last allowed index.
Compare the [result](../../tests/compiler/coda/graph/modules/wrapped_fields_less.coda)
and [steps](../../tests/compiler/coda/graph/steps.txt). Suite 52 checks
both offsets with 256 odd strides.

### Masked fields

For a base with fixed low bits, write it as `r + step*j` using the
[same suffix](affine.lyr) as for a loop. Then `m*base + p` becomes
`(m*step)*j + (m*r + p)` modulo 2^32. Use these terms for both fields.
Keep the original value number as the key. Two inputs with identical
masks can still have different indices. When the new scale is zero,
compare the constant offset directly with its unsigned limit.

In [masked_fields](../../tests/compiler/coda/graph/modules/masked_fields.coda),
`record` takes `q = (x & -16) | 2`. If q is below 64, it is at most 50.
Then q + 6 is below 57. In `scaled`, multiplying q by 2^28 + 1 and
subtracting 2^29 recovers q because 16 × 2^28 vanishes in a word.
The [second check](../../tests/compiler/coda/graph/modules/masked_fields_less.coda)
can go there too. Compare the [instruction counts](../../tests/compiler/coda/graph/steps.txt).

Include the fixed bits in the offset before assigning groups.
In `cross`, q equals 14 modulo 16. At q = 62, q + 1 is below 64
but q + 2 is not. In `wrap`, q + 2 and q + 10 move together into
the next group, even when the first sum wraps to zero. In `blocked`,
the scaled address plus six is exactly the limit. Its check must
[still trap](../../tests/compiler/coda/graph/remaining_actions.txt).

## One check for two

`x < 65533` and `x + 4 < 65533` hold together exactly if `x < 65529`. If both checks stand in
one block, the first comparison takes that number and the second check goes. The number is the
lesser one of the first limit and of the second one without the distance. It never grows, so
whatever the first check has let pass was right before too.

The run now traps before it does what stands between the two checks. So the pass only joins
them if nobody can [tell](../.x/spec/semantics.md#joined-checks):

| Between them | Joined |
| --- | --- |
| Operations that cannot trap, `leave` and `room` | Yes |
| A [covered access](#scaled-accesses) in a module without threads | Yes |
| A memory access in a module with threads | No, since it may race |
| Any other load or store, or a division by a word that may be 0 | No, since it may trap first |
| A call, `spend`, `enter`, `read`, `write`, `send`, `stop`, `copy`, `fill` or an atomic form | No |

And the numbers have to fit:

- Both compare by `lt_u` with a literal, in 32 bits. Both addresses use the
  same index and scale after [removing fixed bits](#masked-fields).
  Both `checks` and `gather` use up to four
  steps of the [affine walk](bounds.md#scalar-evolution). An item of a list has
  the address `4 * (x + 3)`, which is `(x << 2) + 12`, also where they wrap.
- The second address is not below the first one. A check of `x + 4` in front of one of `x`
  says nothing about an `x` for which the sum wraps.
- The first limit is at most 2147483648 and the distance less than that, so the sum cannot
  wrap.
- Nobody but the first check reads its comparison, since that gives another answer now.

## Bytes that make a word

A program that hashes or decodes often reads a word one byte after the other, as
`load8 a or load8 (a + 1) shl 8 or ...`, or as two adjacent 32-bit halves
`extend_u (load32 a) + (extend_u (load32 (a + 4)) shl 32)`. [`gather`](gather.lyr) reads it
with one `load16`, `load32` or `load64`, lowest byte first, at any alignment.
Join bytes or halves with `or`, `add` or `xor` in any order, using `shl` or multiplication
by a power of two. A larger complete word takes the place of its smaller parts.

The word is read where its last part is added. The note gives both address and width.

- Every contributing load dominates that place, so it has run, and the memory has the same
  [state](#what-a-load-knows) there as at each of them. So the word cannot trap, and the
  memory has less than 65,536 pages, so that no address of it goes on at 0.
- A load goes if its whole width surely fits. A check of the first byte of a four-byte
  half can leave its last three bytes outside memory.
- Any other load goes if only checks, loads and what computes stand between it and the word in
  one block. The word then traps in its place, and nobody can tell the two apart. Behind a
  load that stays, an output, a charge or another block comes first, so its trap still does.
- Each part has one reader.

A check that `ranges` has proved and taken away says nothing here, so such a load stays.
Every lowerer takes a load at any address. Linux on riscv64 may be slow at one that is not
[aligned](../arch/riscv64/README.md).

## Words that a program writes byte by byte

[scatter.lyr](scatter.lyr) collects consecutive low bytes of a word
in one block. Quotients, shifts, masks and remainders can select them.
For four consecutive bytes, write one `store32` at the fourth. For a run of two or
three bytes, replace its first two stores with a `store16` at the second.
A third byte stays. See [store_cells](../../tests/compiler/coda/graph/modules/store_cells.coda).

- Loads, other stores and calls end the run. Skip the gather pass in threaded modules.
- Below 65,536 pages, the address cannot wrap to zero before the end of memory.
  A halfword or word traps exactly when one of its bytes would. No alignment is needed.
- A check may trap between stores because the final memory of a trap is
  unobservable. A charge can exhaust the budget, so only bytes already
  proved inside the memory may wait across it.

The highest byte first, eight bytes and bytes in several blocks are not joined yet. So an
index that the program compares with a length between two bytes keeps them apart.

A program without words of 64 bits stores one, or a float, as its two halves:

```text
store32 a (wrap x);  store32 (a + 4) (wrap (x shr_u 32))
```

This becomes `store64 a x`, also without a check. An access is outside of the memory exactly
if one of its halves is, so the run traps with either code. A division or a check may stand
between the halves, as it ends the run with a trap, too. A `spend` may not: a run that has
too few units would [end there](../.x/spec/semantics.md) and no longer trap at the first half.
A later load of the whole word also gets it from one store, and a processor has to wait
longer for a word that two stores have written.

The check may [cover every byte](../../tests/compiler/coda/graph/runs.md#covered-bytes)
even when the scales differ or the checked word can wrap.

### Tagged byte addresses

For each check, load and store, [project](affine.lyr) the address at
its own scale before looking up the base, scale and byte offset. For
example, clearing the top two bits or setting bit 30 of x leaves
`4*x` unchanged modulo 2^32. Changing bit zero can move a byte.
This equality does not prove that an access fits or that no write
comes between the loads. Keep the same width, trap and state tests.

In [tagged_bytes](../../tests/compiler/coda/graph/modules/tagged_bytes.coda),
`read` and `write` become word accesses and `halves` becomes one
64-bit store. In `partial`, the second byte may go elsewhere. In
`between`, a store changes the memory state. See the
[result](../../tests/compiler/coda/graph/modules/tagged_bytes_less.coda),
[calls](../../tests/compiler/coda/graph/data.txt) and
[instruction counts](../../tests/compiler/coda/graph/steps.txt).

## A load that nobody reads

A program that reads one field of a record often reads all words of it. A load whose
result nobody reads does nothing if it cannot trap. `checks` knows that
for a literal address or one covered by a check on every way to the load.
It drops the load, and `dead` drops the sum that was the address.

```text
a = lt_u p 65521; check a
q = add p 4;  x = load32 q      nobody reads x
r = add p 12; y = load32 r
```

becomes

```text
a = lt_u p 65521; check a
r = add p 12; y = load32 r
```

The lowerers can omit the load but may already have computed its address.
[accesses.lyr](accesses.lyr) also drops a load after a dominating access
of at least the same width at the same address. Memory never shrinks,
so this holds even across calls and stores. In a loop copying records,
this saved 43 % of x86-64 instructions for [Are We Fast Yet](../../.x/bench/awfy/README.md)
`nbody` and 18 % for `bounce`.

A load at p leaves open whether the next word fits. For two consecutive
`load32`s at p and p + 4 with only the private address calculation between
them, [read_pair](../../tests/compiler/coda/graph/modules/read_pair.coda)
shows how to keep both traps. If only the first value is read, use
`wrap (load64 p)`. The low bytes come first. Below 65,536 pages, p + 4
cannot wrap after a successful first load. At 65,536 pages, p = −4
can read both ends separately, so keep both loads. A charge between them
can exhaust the budget before the second fault. In modules with
[threads](threads.md) keep every access for race detection.

### Bounds from accesses

A successful access of w bytes at p implies `p < size - w + 1`.
Use this as the first bound of the [field test](#scaled-fields).
For a byte access to a full 4 GiB memory, the exclusive limit wraps
to zero. Every address passes, so this access gives no restriction
on a later address.

First scan the reader counts. If no unused load remains, skip the
access scan. Otherwise keep the block and width for each address
value. Reuse the comparison slots for a link from each base to one
such address. Look up the fact and test dominance before using it.
An exact match with sufficient width still needs no field calculation.

In [access_fields](../../tests/compiler/coda/graph/modules/access_fields.coda),
`tail` reads the high half of a word. Moving that half one byte further
in `after` can cross the end of memory. In `whole`, reading a byte at
`8*i` guarantees room for a word at `8*i + 4`. The last possible
multiple of eight is eight bytes below the end. At `8*i + 5` a word
can trap. Compare the
[result](../../tests/compiler/coda/graph/modules/access_fields_less.coda),
[calls](../../tests/compiler/coda/graph/access_actions.txt) and
[steps](../../tests/compiler/coda/graph/steps.txt).

### Dominating checks

A call can change every byte and still leave the address in bounds.
Branching to another block also preserves a bound on the same value.
Either ends the chance to tighten the earlier check. Its implication
for an access still holds if the check dominates the access.

After counting readers, clear the comparison slots in [checks](checks.lyr)
and refill them in instruction order. Otherwise a check later in the
same block could appear to cover an earlier load. Record the block of
the check, which may differ from the block defining the comparison.
Read its [updated limit](stand.lyr) if another check has joined it.
One slot per base can lose an older proof when a sibling writes there.
Test dominance before using the slot.

In [guarded_loads](../../tests/compiler/coda/graph/modules/guarded_loads.coda),
the check in `both` covers both paths to the load. In `arm` one path
skips it and in `after` the load precedes it. In `narrow` only the
tighter limit covers the last word. In `loop` one proof covers all
three turns. Compare the
[result](../../tests/compiler/coda/graph/modules/guarded_loads_less.coda),
[calls](../../tests/compiler/coda/graph/access_actions.txt) and
[steps](../../tests/compiler/coda/graph/steps.txt).

### Scaled accesses

For w bytes at y, the last valid start is memory size minus w. Ask
[the field test](#scaled-fields) whether every index allowed by the
dominating check gives a y below the next byte. With 65,536 pages and w = 1
this exclusive limit is 2^32, so every address fits. An unread load
can use the bound even if the comparison has another reader. Only a
check with a private comparison can take on a tighter limit.

In [scaled_loads](../../tests/compiler/coda/graph/modules/scaled_loads.coda),
`i < 16384` covers a four-byte load at `4*i`. Adding one byte to that
address makes the last load trap. In `aliases`, `4*i < 40` still
admits i = 2^30. In `pair`, a live load stays and the first bound
tightens to 16383. Compare the
[result](../../tests/compiler/coda/graph/modules/scaled_loads_less.coda),
[calls](../../tests/compiler/coda/graph/access_actions.txt) and
[steps](../../tests/compiler/coda/graph/steps.txt).

In [thread_loads](../../tests/compiler/coda/graph/modules/thread_loads.coda)
an unused load races with a store at byte 64. Erasing the load in
`direct` would leave a normal return. Moving a later failure ahead of it
in `scaled` would give a trap. Both [runs](../../tests/compiler/coda/graph/threads.txt)
must still report the race.

## Checks in front of a loop

A loop over a list asks in each round whether the next index is inside:

```text
block 1 (i, p)   switch i < end          0: the way out, else block 2
block 2 ()       switch p + 1 < room     0: block 4 (0), else block 3
block 3 ()       x = load32 (base + 4 * (p + 1));  jump 4 (x)
block 4 (x)      ...  jump 1 (i + 1, p + step)
```

There are `end - i` rounds, so the greatest index is `p + step * (end - i - 1) + 1`. If that is
below `room`, no round fails. [ahead.lyr](ahead.lyr) finds such loops, and
[fast.lyr](fast.lyr) writes new blocks behind those of the function:

| Block | What it does |
| --- | --- |
| First | Asks whether `rounds - 4`, as an unsigned word, is below 2^24 |
| Second | Asks for the greatest number of each limit, in 64 bits |
| The others | The blocks of the loop without the tests |

If one of the first two says no, the loop runs as it was, and nobody can tell that somebody
asked. The fast loop still has the question of the first block. When that says no, the run
goes to the first block of the old loop with the inputs of this round, and that one ends.
So the blocks behind the loop find their values where they were. For the same reason the
first block may load but not write, since it runs twice then.

- The loop has one jump back and no other loop, no call and no charge inside. Its first
  block compares a number that goes up by one with one that stays the same, or the other
  way round with one that goes down by one, or it ends at 0.
- A test compares by `lt_u`. Its first number changes by the same amount in each round, by a
  literal below 2^31 or by a value from outside of the loop. It is made of inputs of the
  first block, literals and older values with `add`, `sub`, `mul` and `shl`. The second
  number stays the same.
- A `check` counts, and a switch whose other way leaves the loop. So does a switch whose way
  to go on starts with a load or a store at the number of the test. Any other switch chooses
  between two ways, and most loops of that kind take both.
- Two tests of one number plus different literals share the limit of the greater one. A loop
  has up to eight limits. Tests beyond those stay.
- Below the limit no sum has passed 2^32. So all indices before the greatest one are what
  the 64 bits say, and are below it.
- An early way out may stay in the fast loop if no block behind the loop reads a value of it.

The copy makes the function larger, so a loop gets only one. A loop whose number goes down,
as the index in a walk from the end, keeps its tests.

### Short loops

A literal on either side of the unsigned comparison can bound the number of
rounds. For `i < 3` there are at most three, even starting at zero. For
`4294967292 < i` there are at most three, even starting at the greatest word.
Neither loop can run the fast copy for four rounds. The pass leaves both alone.

Use [affine forms](affine.lyr) for both ends at entry. Substitute the
incoming arguments only on a unique direct jump. Two constant ends
give the exact number of rounds, zero if the upper end is smaller.
When the variable terms agree, the unsigned difference of the offsets
bounds the number of rounds. If the test succeeds at entry, subtracting
the ends gives that difference without wrapping. Otherwise there are
zero rounds. In particular, starting at x with limit `x + 7` can take
seven rounds or none. Reversing the ends can give almost 2^32 rounds.

For a countdown take zero as the lower end. This keeps the bound
available when [`hoist`](reduction.md#a-counter-that-only-stops-the-loop)
removes the comparison.

When both ends depend on the same base, [maximize the distance](affine_gaps.lyr)
over a [progression](bit_facts.lyr) covering its entry values.
Use the same [bits](expression_bits.lyr) as [fold](bounds.md#bits-of-a-word).
The query visits up to seven definitions through three levels, without
path facts. It sees the high zeros of a byte or halfword read and
can follow them through arithmetic and shifts.

Intersect the interval with the masks. Round each end inward as in
[ranges](bit_facts.lyr), then take steps of 2^k for k fixed low bits.
Two endpoints alone cannot prove a stride. See [masked bases](../../tests/compiler/coda/graph/loops.md#masked-bases)
and [expression trips](../../tests/compiler/coda/graph/dependences.md#expression-trips).

Substitute this progression before comparing the two unsigned words.
Multiply both scales by the step and use the number of steps as the
width. Take zero rounds when the lower word is at least the upper one.

Use the shorter direction for each scale. If each step magnitude
times the interval width fits in a word, each expression can wrap at
most once. Starting at p with positive step m, the last index before
a wrap is `(2^32 - 1 - p) / m`. With step −m it is `p / m`. Between
wraps the difference is linear. Check both ends of the interval and
the two neighboring indices at each wrap inside it.

If either width overflows, try the even and odd indices separately.
Both steps double modulo 2^32, so a scale near 2^31 can become small.
The even indices take at least as many steps as the odd ones. Checking
the even width suffices for both. This takes at most twelve candidate
pairs in all. See [trip peaks](../../tests/compiler/coda/graph/loops.md#trip-peaks).
If the doubled steps still cover too much ground, or the bases differ,
use the interval bounds below.

For either end, [`affine.interval`](affine.lyr) uses the definition
of the base and its literal operands. It needs no branch facts.
Apply the [interval rules](bounds.lyr) to the operation. Map the same
progression onto the circle of 32-bit words. For a scale m after
substitution take the smaller of m and -m as an unsigned step.
Start from the other end if -m is smaller.
If the step times the width fits, that product gives the width of an
arc containing every result. Its first word is the scaled start plus
the offset, even when that calculation wraps. Otherwise allow all words.

Subtract the least possible lower end from the greatest possible
upper end, stopping at zero. From `x | 8` to `y & 15` this gives
at most seven rounds.

With a shared base also bound the [difference](affine.lyr) directly.
For example, from `8*x` to `9*x + 4` with x in 0..3, the separate
ends allow 31 rounds. Subtracting first leaves `x + 4`, at most seven.
Every entered loop must fit both bounds. When the least difference
exceeds the separate upper bound, the loop cannot enter.

An arc with its last word below its first crosses zero. Before taking
an ordinary interval, [clip](bounds.lyr) the arc of the difference
at the separate upper bound. For example, from `9*x` to `8*x + 7`
with x in 0..15, the difference runs from -8 through 7. At most 127
rounds fit between the separate ends. That rules out all eight words
just below zero, leaving at most seven rounds.

For four to seven possible rounds, the wide tests in front of the loop can
cost more than the checks they save. The pass leaves checks to
[`assured`](assured.md), which can ask a simpler question about a fixed limit.
If the copy can also remove a switch, it remains worth trying from four
rounds on, since `assured` cannot remove it. With eight or more possible
rounds the choice and both tests stay as before. The vector pass
uses the same bound with [its own threshold](vectors.md#loops-in-lanes).

### Tagged limits

If the difference still has two terms, try [projecting](affine.lyr)
one tag on each end at its own scale. Subtract again. Bound a single
remaining term with its input progression. Two remaining terms still
give no extra bound. Use the original expressions for the separate
intervals. A small modular gap only limits the number of rounds when
the loop enters.

In [scaled_trips](../../tests/compiler/coda/graph/modules/scaled_trips.coda)
the two products in `seven` agree modulo 2^32. The loop runs seven
times or skips its body when adding seven wraps. In `stop`, setting
bit 30 before multiplying by four leaves at most three rounds, too
few to put the exit test in front of a copy.

In `narrow`, x is an unsigned quotient in 0..3. Removing bit 30 under
the second scale leaves a gap of `4*x + 4 - 3*x`, at most seven.
In `wider` it can reach eight. In `other` and `carry`, a low bit
survives and can make the loop long enough for a vector copy.

Compare the [result](../../tests/compiler/coda/graph/modules/scaled_trips_less.coda),
[edits](../../tests/compiler/coda/graph/remaining.txt),
[scalar calls](../../tests/compiler/coda/graph/access_actions.txt) and
[vector calls](../../tests/compiler/coda/graph/vector_loops.txt).

### Tagged peaks

A loop can also skip its body. When the two ends acquire a common base
after [projection](affine.lyr), compare the unsigned words before
subtracting them. On each part between wraps, take the greatest positive
gap, or zero if the lower end never falls below the upper. Keep the
smaller of this bound and the bounds from the original intervals and
the modular difference. If the [walk](affine_gaps.lyr) runs out of
steps, the other bounds still apply.

In [tagged_peaks](../../tests/compiler/coda/graph/modules/tagged_peaks.coda)
the quotient q runs from 0 to 15. In `seven` the ends reduce to
`9*q` and `8*q + 7`. Their difference wraps for q above seven, but
the body then runs zero times. The loop never reaches eight rounds.
In `middle` the lower word is `5*q - 5`, the upper `4*q + 3`.
Both endpoints of the domain skip the body. At q = 1 the lower
word wraps to zero and the loop runs seven times. Raising the
upper end by one in `longer` keeps the vector copy. In `stop` the
maximum is three, below the threshold for hoisting the second test.

See [odd scales](../../tests/compiler/coda/graph/forward.md#odd-scales),
the [result](../../tests/compiler/coda/graph/modules/tagged_peaks_less.coda),
[scalar calls](../../tests/compiler/coda/graph/loop_actions.txt) and
[vector calls](../../tests/compiler/coda/graph/vector_loops.txt).

### Tagged operands

[Scalar evolution](evolution.lyr) can use the same [base](affine.lyr)
for the two operands of an unsigned comparison. Keep both offsets and
scales until after bounding the positive part of the difference.
In [cross](../../tests/compiler/coda/graph/modules/tagged_order.coda)
the upper word is always the lower word plus one modulo 2^32. For odd
inputs the lower word is 0xffffffff and the comparison is false.

For a subtraction use the bounds of the shared base on the current
path. In `path` only the first arm limits the quotient x to 0..7.
There, `8*x + 8 - 9*x` is in 1..8. In `suffix`, the difference
is eight times an unrestricted word, so the low three bits are zero.

For a loop with a single entry jump use the incoming seed and the
invariant limit. In `rise` the entry gap is x + 4 for x in 0..7.
With step three the loop takes two to four turns. In `over` the gap
can reach 13 and the fifth turn traps. In `fall` include the last
iteration at equality when counting down.

Compare [both forms](../../tests/compiler/coda/graph/modules/tagged_order_less.coda),
[edits](../../tests/compiler/coda/graph/remaining.txt),
[calls](../../tests/compiler/coda/graph/loop_actions.txt) and
[instruction counts](../../tests/compiler/coda/graph/steps.txt).

### Reusing a loop bound

[spans.lyr](../machine/spans.lyr) looks for the guard again in the lowerer.
For a start `p`, a step `s` and `n` rounds, `extend(p) + extend(n - 1) * s`
fits in 64 bits. Its bound must leave room for the offset and the whole
access on AArch64. For a displacement on x86-64 it must rule out wrap.

The guard leads to the loop directly or through a jump with no other way in.
The first block has one way in and one way back. Only the continuing arm
of its test can enter the body. The body must dominate both the access and
the way back. That way adds `s` to the address and changes the counter by
one towards zero or an unsigned end. Hence each access takes place in the
first `n` rounds. See the
[counterexamples](../../tests/compiler/coda/graph/modules/counted_past.coda).
All accesses and parts of guards share 4,096 attempts per function.

## Order

`checks` comes behind `frames`, `once` and the last `line`, which take charges out of the way
and make longer blocks, and behind the last `loads` and `share`, after which more addresses
are one value. The `ranges` in front of it decides the tests on words that `loads` has found.
`gather` comes right behind, when one check stands for the bytes side by side.

Both also run once in front of the later `embed`s. A function that reads a word byte by
byte has eight loads and their checks before that, too many for `embed`, and one load
after it.

`ahead` comes behind `hoist`, which takes what stays the same out of the loops. The `line`
behind it joins the blocks between which a test was.

## What it brings

The [measurements](../../.x/bench/optimizer.md#checks-that-ask-twice--2026-12-26) count 1.02
times fewer instructions for 27 programs of the full dialect on x86-64, from nothing for a
search in a text up to 1.08 times for a list, and 1.2 percent fewer bytes. A processor
foresees each of these checks, so the time gets hardly shorter.

## Files

| File | Contents |
| --- | --- |
| [loads.lyr](loads.lyr) | The states of the memory, and the facts of each block above those of its dominators |
| [checks.lyr](checks.lyr) | Checks that are there already, one for several, and loads that nobody reads |
| [gather.lyr](gather.lyr) | Bytes that make a word, and one load for them |
| [scatter.lyr](scatter.lyr) | The same for stores |
| [ahead.lyr](ahead.lyr), [even.lyr](even.lyr) | Loops whose tests can be asked before, and numbers that change evenly |
| [fast.lyr](fast.lyr) | The new blocks for them |
| [stand.lyr](stand.lyr) | Actions that go, and other numbers in comparisons |

The modules `loads`, `reread`, `rechecked`, `unread_loads` and `ahead` of the
[suite](../../tests/compiler/coda/graph/README.md#passes) have a function for each rule.
