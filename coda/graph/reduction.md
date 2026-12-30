# Integer reductions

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

[Hoist](hoist.lyr) and [jumps](loop.lyr) share a
[countdown analysis](recurrence.lyr). It accepts a three-block self tail
call or a four-block loop with a preheader. Both exit on zero with the
current accumulator. Otherwise the next pair is `(i - 1, s + P(i))`.
The initial pair is `(n, seed)` or, for a unary loop, `(n, 0)`. The unsigned
counter decreases to zero. No charge, action or trap can be skipped.

For the triangular sum, `P(i) = i`. With even n = 2k, the factors of
T = n(n + 1)/2 after halving are 2k + 1 and k. With odd n = 2k + 1,
they are 2k + 1 and k + 1. The following expression gives T even for
n = 2³² − 1, where forming n + 1 first would wrap.

    (n | 1) * ((n >> 1) + (n & 1))

This identity and the remainder above have [proofs](../rules/README.md#proved).

## Rectangular nests

[Hoist](box_sums.lyr) follows the edges of one to eight nested loops.
For a single loop, check countdown recurrences and the byte sum first.
The general walk also handles an ascending interval in four blocks,
or three for an index-only header with a direct back edge.
Each header takes an index and a running sum. The start must be a
literal or an entry value available before the outermost header.
The loop tests the index against an invariant unsigned bound, advances by a positive
literal step and passes the final sum to its parent. The index must
reach or pass the bound without wrapping. A loop can run zero times. Only the
innermost loop adds or subtracts a term. The initial seed contributes
once. Check every instruction for possible effects, even without users.
A check must have been proved and removed by an earlier pass.

Track the axes of each term with a bit mask. Sum an index over its own
zero-based unit-step axis of length n using

    T(n) = (n >> 1) * ((n - 1) | 1)

For even n this halves n. For odd n it halves n - 1 and restores n as
the other factor. The identity holds modulo 2³², including at zero.
Extending a term to another axis multiplies its sum by that axis's
length. Extend both sides of an addition or subtraction to their union.
For multiplication the product of sums is exact when the masks are
disjoint. Reject any use of a carried sum inside a product.

### Strided intervals

For a rectangular axis starting at a with step d > 0, let M = 2³² − 1.
The last index reachable without wrapping is M − ((M − a) mod d).
Require an [upper bound](expression_bits.lyr) on n at most this index.
With d = 2 and n = M, a loop starting at one reaches M exactly.
Starting at zero it never exits. A constant back edge must already
reach the bound after the first visit. This case can arise when
an earlier pass folds the only index seen by the body.

For a runtime start the residue modulo d can vary. The last reachable
index is at least M − (d − 1) in every residue class. Require n at
most this value. Then even the last increment from n − 1 fits.
In particular any unsigned bound works with a unit step. For a
constant back edge d the condition remains n ≤ d.

Write i = a + d·j. Let L = max(n − a, 0). There are m = ceil(L/d)
visits. Use m for the length. With a = 0, multiply each sum of jᵏ by
dᵏ modulo 2³². With d = 1, subtract the prefix through a − 1 from the
prefix through n − 1 and return zero for n < a. For positive powers
and a = 1 the missing term is zero, even when n = 0.

For other starts and steps, let Sᵣ(m) sum jʳ for 0 ≤ j < m. Expand
the power of the original index by the binomial theorem.

    Σ (a + d·j)ᵏ = Σ C(k,r) aᵏ⁻ʳ dʳ Sᵣ(m)   for 0 ≤ r ≤ k

Cache only unscaled moments. For x·i² + y·i + z on one strided
interval with a literal start, substitute i = a + d·j. Use coefficients xd²,
(2xa + y)d and xa² + ya + z in the [parity test](#coefficients-on-a-single-interval).
Starts and steps can leave gaps in row-major enumeration. Use that
shortcut only for zero-based unit steps. Require the same restriction
throughout a nest with a dependent bound.

The [planner](sum_plan.lyr) caches each strided length. If L ≤ d,
use the indicator of n > a. For a < d, divide n + (d − 1 − a) by d
when the addition fits. The numerator is below d for n ≤ a.
Otherwise use L/d plus the indicator of a nonzero remainder if
adding d − 1 to L might wrap. When it fits, divide L + (d − 1) by d.
For any of these numerators x ≤ U, try P = 2ᵏ with 1 ≤ k ≤ 31 and
multiplier h = ceil(P/d). Set e = hd − P. Require Uh ≤ M and Ue < P,
testing each by division to avoid overflow. Then

    xh/P = x/d + xe/(dP).

The extra fraction is less than 1/d, so both sides round down to
floor(x/d). Emit a word multiply and a shift. Keep unsigned division
if no such shift fits. See [the cases](../../tests/compiler/coda/graph/forward.md#strided-sums).

### Runtime starts

For independent axes, keep each start as its original value number.
Use the known bits of both endpoints to prove an empty interval or
a ≤ n. Otherwise multiply the difference n − a by the unsigned
indicator of a < n. Apply the same guard to prefix differences.
For d = 1 and degree one, share the clipped length m with other
terms by using a·m + T(m). For higher powers subtract the two
prefixes, evaluating each in the word ring.

With a larger step start with m, then multiply by a and add
C(k,r) dʳ Sᵣ(m) for r from 1 through k. This is Horner's rule
for the binomial expansion above. For even d the first moment
is m·(a + (d/2)·(m − 1)). For a quadratic use the zero-based sum
with coefficients xd², yd and z, then add

    a·((xa + y)·m + 2xd·T(m)).

This keeps the parity test independent of a. All contributions
vanish when m = 0. See the [examples and limits](../../tests/compiler/coda/graph/forward.md#runtime-starts).

### Reflected indices

For an independent rectangle try [reflection](reflected.lyr) before
expanding the update. Collect the coefficients of the accumulator,
the indices and a constant in the word ring. Allow sums, differences
and literal multiples of individual indices. Require coefficient one
on the accumulator and at least two indices with nonzero coefficients.
Use the single-interval coefficient table for this walk. On failure
restart the usual walk with its full visit budget and no new nodes.

Let V be the product of the trip counts, including axes with zero
coefficient. On axis k with start a and m visits at step d, reflection
maps visit j to m − 1 − j. The indices of the two visits add to
Eₖ = 2a + d(m − 1), or a + n − 1 at unit step. Reflection permutes
the rectangle even when a point is its own partner. For coefficients
cₖ and constant z the total increment is therefore

    V·z + (V·Σ cₖ Eₖ) / 2.

The numerator is even. To halve it with a signed shift, first prove
that it fits the signed word. Interpret each cₖ by its signed
representative. For a positive upper bound uₖ on n there are at most
ceil(uₖ/dₖ) visits and Eₖ ≤ 2(uₖ − 1) whenever the domain is nonempty.
Divide 2³¹ − 1 by each maximum trip count in turn, rounding down.
Require the sum of 2|cₖ|(uₖ − 1) to leave a positive remainder.
Check each term by division before multiplying. Keep the bias and
the seed outside this proof. Both can wrap. On an empty domain the
volume is zero even if an endpoint calculation wraps.

Compare [reflected_sums](../../tests/compiler/coda/graph/modules/reflected_sums.coda)
with its [closed forms](../../tests/compiler/coda/graph/modules/reflected_sums_closed.coda).
In `near` the maximum numerator estimate is 65·508·255² = 2,147,125,500.
In `far` the actual numerator at zero starts and bounds 255 is
2,659,132,350. Keep the per-axis sums there and for the full-width
bounds of `wide`. In `passive` the middle axis still scales the answer.

### Reassociated updates

Keep the direct paths for s + f, f + s and s − f, where s is the
innermost accumulator. A previous pass can also turn s + (f + c) into
(s + f) + c. For a nested addition or subtraction, compute the signed
coefficient of s and the sum of the remaining terms over the domain.
At each point the update has the form a·s + f. The leaf s contributes
(1, 0). Other leaves use the existing polynomial expansion, which
rejects any embedded accumulator. Add or subtract the two components
together. Require a = 1 before adding the seed once. For example,
(s + s) − (s − j) adds j. The same expression with a final addition
has a = 3 and must keep the loop.

For a rectangular nest include every axis in each expanded leaf,
even if that leaf is constant. For dependent bounds sum each leaf
over the same forest. Both parts of the walk share the 64 visits and
the [temporary storage and emitter](sum_plan.lyr). See the
[execution cases](../../tests/compiler/coda/graph/forward.md#reassociated-updates).

### Dense indices and shared factors

A row-major index built from the actual inner bounds enumerates the
integers from zero up to the volume N, exclusive. The sum is T(N).
When [known bits](expression_bits.lyr) prove N ≤ 65536, the product
N(N - 1) fits in a word and a final logical shift gives the quotient.
Test the bound by dividing the remaining capacity at each axis.
For a larger or unknown volume, use the per-axis sums. Shifting a
wrapped product would lose a bit.

When a product shares an axis, collect the axes used by the entire
term. Distribute products over additions and subtractions. Each pending
factor links to the rest of the product, so both branches of a sum see
the same factors. A monomial has a coefficient and one exponent per
axis, each at most ten. Its sum is the coefficient times the product
of the individual power sums. Multiply by a length for exponent zero.
Apply lengths of axes absent from the whole term only once at the end.

For x from zero to n exclusive, let T = T(n) as above. The
[power sums](sum_plan.lyr) for degrees two to ten are

    T(2n - 1) / 3
    T²
    T(2n - 1)(6T - 1) / 15
    T²(4T - 1) / 3
    T(2n - 1)(12T² - 6T + 1) / 21
    T²(6T² - 4T + 1) / 3
    T(2n - 1)(40T³ - 40T² + 18T - 3) / 45
    T²(16T³ - 20T² + 12T - 3) / 5
    T(2n - 1)(48T⁴ - 80T³ + 68T² - 30T + 5) / 33

Each polynomial vanishes at zero. Its forward difference at n equals
n raised to the corresponding power, using T(n + 1) = T(n) + n.
After forming T exactly modulo 2³², all remaining divisors are odd.
Use their modular inverses, including when intermediate products wrap.
The separate [countdown recurrence](#polynomial-sums) has its own
degree limit.

Cache each computed power sum by axis and degree. A proved dense index
may serve as a single axis of length N. Reject a monomial that also
uses a component of this index, since the two are dependent. Store
the eight axis exponents and the dense exponent in nine base-11
digits. Since 11⁹ < 2³², testing a digit before incrementing it
prevents both a carry into another axis and word overflow. The
[dependent trees](#strictly-nested-bounds) still have degree at most
eight including their summations.

Limit the input to 128 values and each traversal to 64 visits.
Plan the arithmetic in [scratch space](analyses.lyr) before marking
the function for replacement. Exhausting the temporary rows leaves
the ordinary loop optimizations available. See the [examples and
counterexamples](../../tests/compiler/coda/graph/forward.md#rectangular-sums).

### Coefficients on a single interval

During expansion on one axis, collect literal coefficients by degree
in eleven words of the [plan](sum_plan.lyr). Each subtraction changes
the sign of the right subtree. Replace a collected term by zero in
the residual expression so it contributes exactly once. Leave runtime
coefficients in that expression. Sum only the surviving powers.

For the terms a·i² + b·i + c, start with

    T(n) · (2an + 3b − a) / 3 + cn.

If a and b have different parity, retain the exact triangular number.
Otherwise let q = a/3 in the word ring and take r = (b − a)/2.
The result factors as

    n · ((qn + r)n + c − q − r).

Either half of the even word works. The two choices differ by 2³¹
and multiply n(n − 1), which is always even. Choose the half in
[−2³⁰, 2³⁰) to keep small signed constants. For c = 0 and a ≠ 0
use n(n − 1) · (an + (3b − a)/2) / 3. In particular the sum of
i − i² becomes n(n − 1)(2 − n)/3 for every unsigned word n.
See the [boundary cases](../../tests/compiler/coda/graph/forward.md#factored-sums).

## Strictly nested bounds

The same [header and latch checks](box_sums.lyr) also admit
`0 ≤ k < j < i < n` and nests of two to eight indices. Each bound can
be fixed, an enclosing index x, or x + 1 in either operand order. At
every visit to the inner loop, x is strictly below its own unsigned
word bound. Its successor therefore fits even if that bound is 2³² − 1.
This argument does not cover larger offsets or the running sum.

The dependencies form a forest. Each fixed bound starts a tree, and
each dependent axis has the index in its bound as its parent. Every
bound is fixed for one invocation of its loop. Require zero starts
and unit steps. Disable the dense shortcut when row lengths vary.

After jump threading an inner exit may return directly to the enclosing
header. Check both arguments on that edge, the enclosing index plus one
and the final inner sum. Count headers as the walk visits them, charging
one additional block for each separate latch and the final return.

Expand each monomial from the innermost variable out. In the binomial
basis, multiplying by x and summing over x have simple coefficient rules.

    x C(x,r) = r C(x,r) + (r+1) C(x,r+1)
    sum C(x,r) for 0 ≤ x < n = C(n,r+1)

Visit children before their parent. A leaf starts at C(x,0) with
coefficient one. At a parent start with the product of its children's
polynomials. For each occurrence of its index multiply by that index,
then sum once. The [coefficient rows](binomial.lyr) use word arithmetic.

For an inclusive child, substitute x + 1 for x in its sum using
`C(x+1,k) = C(x,k) + C(x,k-1)`. Update coefficients from low to high.
Keep the resulting constant term in sibling products and evaluate
C(n,1) at the root. A row at x = 0 may already contribute.

Two children with the same parent now have sums in the same variable x.
To multiply them, count pairs of subsets of an x-element set by the size of
their union. For each k from max(i,j) to i+j the product C(x,i) C(x,j)
contributes

    C(k,i) C(i,k-j) C(x,k)

Choose the union, the first set within it, then which k-j members of
the first set are missing from the second. The coefficient only reads
indices at most k, so writing from high to low needs no extra row.

Reject a monomial if the total exponent plus the number of axes in
any one tree exceeds eight. Multiply each tree's result at its own
bound. An isolated axis can use the rectangular power sums. Keep the
seed outside the product. Reserve 40 bytes per coefficient row and
18 per root for cached basis terms in the existing scratch space.

For a dependent tree rooted at the outermost index, combine its
monomials before evaluating the basis. At this root each term has
the form a times a sum of cₖ C(n,k). When a is a known word, add
the signed products a·cₖ to a separate 36-byte row and return zero
for this term in the remaining expression. Flip the sign on every
right edge of a subtraction, including inside a distributed product.
Keep runtime factors in the expression with their original operations.

Evaluate the combined row once, skipping zero coefficients. Add it
to the remaining expression before applying the original update to
the seed. The row starts empty for each plan and survives the reset
between monomials. Reject the whole plan on any failed term, even
after a cancellation. See the [shared sums](../../tests/compiler/coda/graph/forward.md#shared-sums).

For C(n,r) let F(n,r) be the falling product of r consecutive integers
starting at n, divided by the largest power of two in r!. The remaining
divisor is odd, so multiply by its inverse modulo 2³². To get F without
losing high bits to a shift after overflow, pair adjacent factors.

    F(n,1) = n
    F(n,2m+1) = (n - 2m) F(n,2m)
    F(n,2m) = F(n >> 1,m) product(((n - 2j - 1) | 1) for 0 ≤ j < m)

The odd member of each pair contributes directly. The even members
halved are consecutive integers starting at floor(n/2). Their remaining
divisor is precisely the power of two in m!. For n < r a factor is zero.
Cache F(n,r) across monomials of the same root.
See the [tests](../../tests/compiler/coda/graph/forward.md#strictly-nested-sums).

## Polynomial sums

The [analysis](recurrence.lyr) tracks a polynomial in i through degree
five, two accumulator coefficients and the products i*s and i*t.
Convolution rejects an unsupported degree before dropping any term.
Products with an accumulator require a constant or a bare counter times
a bare accumulator. Check every instruction, even one with no users.
Count header inputs and literals toward the limit of 64 local values.

All coefficients are words modulo 2³². With T as above, the sums of
powers one through five are

    T
    T(2n + 1) / 3
    T²
    T(2n + 1)(6T - 1) / 15
    T²(4T - 1) / 3

Subtract the expression at n - 1 from each expression at n to recover
the summand. Each expression vanishes at zero. The only denominators
left are odd. Multiplication by 2863311531 for 3 or 4008636143 for 15
is exact in the word ring. Dividing a wrapped numerator would be wrong.

Store the resulting six coefficients and the kind of recurrence once per
function. [Native and Wasm lowering](reduction.lyr) emit the nonzero
parts of `a*n + T*(b + c*n + T*(d + e*n + f*T))`, sharing T.
[Explicit GPU offload](../spirv/teams.md) evaluates this same expression
at dispatch size n for single sums. A product or a second seed cannot
use the single-sum ABI. A sixth power still needs the ordinary loop or
the tree schedule. See the [degree boundary](../../tests/compiler/coda/graph/modules/higher.coda)
and the [device cases](../../tests/compiler/coda/graph/kernels.txt).

### Two accumulators and products

A [fused pair](fusion.md) can return s + t. If the sum of its two
updates is s + t + P(i), reduce that one recurrence. When the updates
are s + P(i) and i*t, reduce only the first and guard the second. In
either case check the unit step and the exit that adds the results.
No separate use of the final accumulators can survive the rewrite.

For a standalone or paired product, the result is seed times n!.
There are 17 + 8 + 4 + 2 + 1 factors of two in 34! and only 31 in 33!.
The product is zero for every n >= 34. Below that threshold multiply i by i - 1
while i > 1 and decrement by two. The remaining factor for zero or
one is one. Both cases leave the seed unchanged.
This argument depends on wrapping arithmetic and absence of other effects.

### Idle counted loops

After invariant inputs go away, a loop may carry only its counter.
Remove the canonical decrement-to-zero loop when its exit just returns
a literal or a preheader value. A different step may fail to terminate.
Keep a loop containing any check, charge or other additional operation.

For ascending loops, reuse the [nested sum walk](box_sums.lyr) for
one to eight index-only headers. Each starts at a literal or entry value and tests i < n
as unsigned. Prove termination for each [step](#strided-intervals).
Zero-based unit-step nests can use an enclosing index or its successor as a bound.
Check the advance on a threaded edge just as on a separate latch,
including a branch from the innermost header directly to itself.

The outer exit must return a preheader value or an i32 literal.
Remember that value until the walk proves termination and checks
every block for effects. Only then copy the entry prefix and return
the value directly. See the [idle nests](../../tests/compiler/coda/graph/forward.md#idle-nests).

### Replaying the comparison

Suite 52 checks [Wasm instruction counts](../../tests/compiler/coda/graph/remaining_steps.txt).
At n = 129 and seed = 1, the square sum takes 1423 steps before the passes
and 20 after. The cubic takes 2844 and 29. Fourth powers take 1810
and 29. Fifth powers take 2068 and 23. The sixth-power control keeps
all 2068 steps. With 128 trips, the sum and product in
[siblings](../../tests/compiler/coda/graph/modules/siblings.coda)
take 2830 steps before the passes and 25 after them.
For SPIR-V, assemble the example and ask for `KP auto 129 1 1 squares`
followed by `kernel squares` and the Wire bytes. Against 4093ee48f9,
the shader shrank from 2404 to 912 bytes and lost all 11 barriers.

For a local AArch64 timing, isolate the square export, run `all` on each
revision and link both [exports](../arch/aarch64/README.md) into one caller
under distinct names. Check each result against a wide sum, warm each
function and alternate call order. Use 512 pairs of unsigned inputs
(n in 0..255 and a full word seed), 1024 passes per round and 24 rounds.
On one Apple M4 Max the median fell from 41.75 to 1.53 ns per call. An
addition through the same ABI took 1.54 ns. These are small function
timings on one host. They exclude compilation and GPU dispatch.

## Four bytes per turn

The second shape enters a loop at i = 0 and adds one byte while i < len.
Each turn checks p = start + i against a constant cap before the load at
base + p. The loop has no store, call or charge. In the new loop, i never
exceeds len. Advancing by four only when len - i is at least four preserves
this invariant. The original loop handles the remaining zero to three bytes.
Literals may stand anywhere in the body, since Wire v2 has one in front of
each use, and they do not count as instructions of the shape.

For a group, p < cap - 3 implies that all four relative offsets fit without
wrapping. Otherwise at least one check fails before any further observable
action, even if the last offset would wrap. The matcher requires cap ≥ 4
and base + cap ≤ 2³². One unaligned load of four bytes therefore checks the
same memory interval. Masking alternate bytes with 0x00ff00ff and adding
the two pairs cannot carry between halfwords. Adding the halfwords and
the initial sum gives the same wrapping word. At the next header both
executions have the same index, sum and memory.

## A byte that a loop looks for

The end of a line, a quote or a comma is what most readers of a text look for, one byte
a turn. [seek.lyr](seek.lyr) finds such loops:

```text
block 1 (i)   switch i < end      0: the way out, else block 2
block 2 ()    p = start + i;  check p < room;  x = load8 (base + p)
              switch x = 10       0: block 3, else the way out
block 3 ()    jump 1 (i + 1)
```

The loop has one input, which grows by one. Its blocks have only literals, operations
that cannot trap, one `load8` and checks. Each check and each switch is one of these:

- A limit: a sum of i and what the loop does not change is less than a number that it does
  not change either, or is not equal to it.
- A test: the byte is not equal to a number, or not less than a literal up to 128. There
  can be eight of them, also as the cases of one switch.

As long as the loop goes on, each switch has to lead straight to the next block. If a loop
writes one thing for some bytes and another one for the rest, two ways meet again in a
later block, and the pass leaves the loop as it is.

So a turn has no effect that anybody can see, and block 1 with a later i goes on as if the
turns before had run. [eight.lyr](eight.lyr) writes four blocks behind those of the
function, and the way into the loop leads to the first one:

```text
first (i)     end' = end - 7;  room' = room - 7;  mark = 10 in each byte
              switch 7 < end      0: jump 1 (i), else turn (i)
turn (i)      switch i < end' and start + i < room'      0: jump 1 (i), else word
word ()       w = load64 (base + start + i);  y = w xor mark
              some = (y - 0x01...01) & (y xor 0x80...80) & 0x80...80
              switch some = 0     0: last, else jump turn (i + 8)
last ()       jump 1 (i + how many bytes stand before the first of some)
```

A limit less seven bounds all eight, and none of the sums wraps, since the least one is so
far below its limit. If a limit is a literal below eight or a number that turns out to be,
the loop runs as before.

The [limit of a scan](seek.lyr) may be value zero. In
[sought_zero](../../tests/compiler/coda/graph/modules/sought_zero.coda),
`share` reuses the first literal, 10, as the bound. The line feed at 11
is outside that range. [The word loop](eight.lyr) must test against 3,
even though the memory has a whole page. Only a limit without a value
uses the page count. See also the [last line of a
text](../../tests/next/text/lines/captured.lyr).

A byte of y is 0 where the text has a 10. The subtraction gives such a byte a borrow, which
sets its highest bit, and that bit was 0 before. A byte that is not 0 borrows only if the
one below it did. So the lowest bit of `some` belongs to the first 10, and what stands
above it may be wrong. A test for less than n subtracts n instead, from the word itself.
That is right for n up to 128. For several tests the words are joined by `or`, and the
lowest bit is still that of the first byte that leaves. `some xor (some - 1)` has ones up to
that bit, and the product with 0x01...01 counts its bytes in the highest byte.

The original loop takes the turn in which it ends. So the way out, the values behind it
and every trap stay what they were. The word may only be read if all of its bytes are in
the memory, since the loop could have ended before one that is not. Two literals may say
so: a check p < room and an address base + p with base + room inside of the memory. The
programs of the full dialect have these. Without them each turn also asks whether the
address is below the size of the memory less seven. The pass writes that only for a loop
with one test, for a single number, which looks for the end of a line or a quote. Those
with several tests, as for a blank or a digit, leave after a few bytes.

The loop has to be large enough for a word to pay. One in which the first byte leaves
takes about forty more operations, and one of thirty bytes takes a third of them. A
module with units to [spend](README.md#actions) pays in each turn, so its loops stay. Those
of a module with [threads](threads.md#in-the-passes) stay too. A word has bytes behind the
one that ends the loop, and to read them while another thread writes them is a race.

## Request size

[credit.lyr](credit.lyr) reserves each group at full price. Only
`some` and `all` recover part of that estimate. Count one unit per cell and
sixteen per block, excluding functions of 64 or more blocks. After the
first group, recover up to eight per unit from the base price for functions
of at most 4,096 work units. For a function of at most 4,096 cells, a pass
finding no change can recover up to twelve per unit for the skipped rewrite
and check, at most half the pass rate and half the group price. A refused
rewrite earns nothing. The balance never increases. Neither the machine
budget nor the first pass's admission test changes.

## A base that a loop scales

The element i of an array of words is at `(base + i) * 4`, and only i changes in a loop.
[hoist.lyr](hoist.lyr) takes the rest to the front, and [spread.lyr](spread.lyr) writes it:

```text
loop (i)                      base4 = base * 4
  s = base + i                loop (i)
  p = s * 4                     p = i * 4 + base4
```

If i is itself a product, as in `(base + i * 2) * 4`, both factors come together to
`i * 8`. x86-64 has one `lea` for the whole second line then, and aarch64 one `add` with a
shift. Before, the sum was scaled in an instruction of its own.

Words wrap, so both forms are the same word, and nothing has to be proved. The factors are
literals below 4,096, also as shifts. The pass asks that nothing else reads `s`, so
`dead` can drop it. The new product uses the same literal as the scaled base. If the
factors combine, the new literal also stands in front of the loop. After `dead` the
sum and product thus cost two instructions even if the old literal was outside the
loop. See [scaled_return](../../tests/compiler/coda/graph/modules/scaled_return.coda).

A literal around the sum goes the same way, as in `k + (base + i)`. The address of an element
is such a sum if a program has its memory behind something else: k is the place of the memory
there. The new base is `base + k`, and the loop has one addition less:

```text
loop (i)                      basek = base + k
  s = base + i                loop (i)
  p = k + s                     p = i + basek
```

In front of an access stands a check of `s` in most programs. It reads s too, so the sum stays
as long as the check does. [`assured`](assured.md) takes that away. So `dead`, `share` and
another `hoist` come behind it. `share` alone would bring the literal back to the outside, so it
has to come before.

Several sums of one base with one factor share the product. A function has up to 32
such sums, each of which needs room for at most four more values. A loop with a call
has none, as for all that this pass moves.

The new sum can be part of another product, or x a sum itself. Only the next `hoist` sees that.
Such steps end, since each one goes from a product to a smaller part of its sum.

A product whose index only changes in the outer one of two loops leaves the inner one as a
whole, and its base the outer one.

On Apple M5 heapsort takes 7.0 % fewer instructions, fannkuch-redux 6.4 % and spectral-norm
2.0 %. The cycles stay the same within what two runs differ by. The literals take another
9.8 % of heapsort, 6.8 % of nbody, 4.8 % of sieve and 4.8 % of fannkuch-redux.

## A counter that only stops the loop

In [remaining.lyr](remaining.lyr), `hoist` can take a comparison out of a loop.
A jump into its header sets an i32 input i to a literal a. The header asks whether
i is below a literal n, as unsigned words. Its switch sends zero out of the loop
and takes the other way to continue. The only other jump to the header gives i + 1
or 1 + i for that input. The loop may stop earlier on another test.

For a < n the counter goes from a towards n without passing it. A word that
starts at n − a and goes down by one reaches zero exactly when i would reach n,
even at n = 2³² − 1. The switch can read this word directly. All other actions,
including checks and earlier exits, stay in their old order. Both [ahead](ahead.lyr)
and [abreast](abreast.lyr) recognise a count down to zero.

Only the comparison and the step may read i. Only the switch may read the
comparison, and only the jump may read the step. [regroup.lyr](regroup.lyr)
counts readers up to three to distinguish two from more. The literal a may have
other readers. [The step test](remaining.lyr) strips at most one addition with
`even.without`. With two additions the intermediate result could still read the
old counter, as in `remaining_two_adds` in [the pass cases](../../tests/compiler/coda/graph/remaining.txt).
[rewrite.lyr](rewrite.lyr) writes a new literal at the entry jump
and changes just that argument. It writes the subtraction with the block input on
the left. Both jumps must be direct. The key of a switch can stand where a
jump would have a value number, as in `remaining_large_case`. See the
[examples](../../tests/compiler/coda/graph/modules/remaining.coda).

## A value that few ways read

A loop often computes what only the way out of it reads, such as the halves of a sum of 64
bits, or what only a way reads that hardly ever comes. After its other moves `hoist` lets
such a value go down, see [sink.lyr](sink.lyr):

```text
block 1 (i)                       block 1 (i)
  s = i * 31                        switch i < n: 1 else 2
  switch i < n: 1 else 2          block 2
block 2                             s = i * 31
  return s                          return s
```

All readers of the value have to stand in the new block or below it, and one way of a
switch leads there. Of several such blocks it is the lowest, where the fewest ways come. No
loop may begin between the old place and the new one, and a function with a loop that has two
entries stays as it is. So the value is computed no more often than before. What only this value reads goes with it. An instruction
that can trap stays, and so do loads and calls.

On Apple M5 spectral-norm takes 13.0 % fewer instructions, sieve 6.2 %, a hash of 256 bytes
3.1 %, fannkuch-redux 2.0 % and nbody 0.6 %. binary-trees and mandelbrot stay within 0.2 %.
