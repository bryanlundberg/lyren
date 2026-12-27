# Numbers in the kernel

`2 * (m + n)` and `n + m + (m + n)` are one number, whatever m and n are. The kernel
sees that without a proof, by the [rules of chapter 12](../../.x/spec/12-kernel.md#numbers).
[arithmetic.lyr](arithmetic.lyr) gives each number one normal form and has
the rules for orders and induction. [kernel.lyr](kernel.lyr) checks the parts
of sums and products. Both are in the [trusted base](trusted.md).
[numbers.lyr](numbers.lyr) reads and types the same terms for the checker.

## Normal form

A number is a sum of products. Each product counts as often as a numeral says, and a
last numeral counts the empty product.

| Tag | Record | Meaning |
| --- | --- | --- |
| 2 | A numeral and its type | A number that is known |
| 68 | A product, a numeral and the rest of the sum | The product as often as the numeral says, and the rest |
| 69 | A factor and the rest of the product | Both multiplied |
| other | Any other term of type nat | A factor that is not known |

More records are about numbers. Those of proofs have tags of their own, so that no
damaged record reads a number as a proof:

| Tag | Record | Meaning |
| --- | --- | --- |
| 70 | Two numbers | The type `x ≤ y` |
| 71 | A motive, a link to two methods and a number | `elim p z s n` that does not compute |
| 72 | An order, and a proof of another one or zero | A proof that follows by counting, or `refl` |
| 73 | Two proofs | `h + k` |
| 74 | Two proofs, or a proof and a number | `h * k` or `n * h` |
| 75 | A motive and a proof | `elim p h` for an order that no number satisfies |

The checker puts each proof into a record 72 that states its order. Conversion compares
two of these by their orders alone. It also takes a proof and the record around it for
one, as in `f = (| h -> f h)`.

- A sum lists each product once. So `x + 2 * x` has one product that counts three times.
- Products and factors have no order. Two sums are one number if each product of the
  one has a place of its own in the other, and factors are compared by conversion.
- A product that counts once and has nothing after it stands alone. So `x + 0` and
  `1 * x` are the record of x itself.

For sums of distinct fresh variables in increasing record order,
[arithmetic](arithmetic.lyr) visits each pair of terms once. When the
two lists have unit coefficients, no constant and disjoint ranges, it
starts with the same list whichever sum comes first.

Otherwise a linear walk links each term to its match in the other sum.
For distinct variables v and w in both sums, the coefficient of `v*w` is
`x[v]*y[w] + x[w]*y[v]`. A square or a pair without a match needs just
one multiplication. The constant counts the empty product, last in
either sum. Walking the links backwards while prepending terms preserves
the order of first occurrence in the displayed type. This takes `m*n`
pair visits and at most `m+n` links for sums of m and n terms. The
[arithmetic tests](tests/arithmetic.lyr) check both orders, a weighted
expansion with constants and the multiplicities in a 36-variable square.

### Products over disjoint variables

For two other sums of products of fresh variables, check whether the
sets of variables are disjoint. If they are, the factors in either set
recover that side of a pair from its product. The empty product recovers
the constant. Each pair therefore gives a distinct product. The same
expansion visits all pairs with no matches between the two lists.
The two reversed lists preserve term order and keep the constant last.

[monomials.lyr](monomials.lyr) borrows the unused end of the arena for
one byte per variable record, wrapping the index if needed. Clear the
positions used on the right, mark the positions used on the left and
check the right again. A shared variable always finds its mark. A
collision can only send disjoint inputs to the general search. These
walks take time proportional to the factors in the two sums. Clearing
every slot instead exhausted the native step budget in the
[repeated product probe](tests/product_bench.lyr).

### Grouping term pairs

When the sets overlap, different pairs can have the same product.
For each product r, its coefficient is the sum of `a[p]*b[q]` over
all pairs with `p*q = r`. For example, in `(N*a*a + 2*a*b + b*b)^2`
the three contributions to `a*a*b*b` are N, 4 and N.

For a square, take just the pairs `i <= j`. Count each pair on the
diagonal once and double every other contribution, including those
in a group with more than two pairs. In row order `(i,j)` precedes
`(j,i)` for `i < j`, so the first occurrence of a product stays put.
Use the same list for both factors only if the terms, coefficients and
order of factors agree, including the constant. Then equal term pointers
identify the diagonal even if two terms happen to have equal values.

Index the pairs by the symmetric hash of the combined factors. Check
each candidate by [matching factors](#indexing-products), just as for
individual products. Read the lists of factors
separately so that no product is allocated while the table is live.

For m and n nonconstant terms, allow one extra term per side for the
constant. The bound P on pairs is `(m+1)*(n+1)`, or `(m+1)*(m+2)/2` for
a square. Check by division that P is smaller than the number of free
records before forming either product.

Evaluate each sum at all ones, including its constant. The product of
the totals is the sum of all the contributions. They are nonnegative,
so this bounds every intermediate coefficient, even after doubling.
Stop adding before a total reaches the limb base B = 10^9. For positive totals
u and v below B, test `v <= (B-1) / u` by integer division.

If the bound fits in one limb, accumulate each coefficient directly.
Hash the left factors once per row. Multiplication of the factor keys
commutes modulo 2^32, so starting each right product with the left hash
gives the same slot as starting each left product with the right hash.
In a square the first column visited is the diagonal. Use the left
coefficient there and twice that coefficient for the rest of the row.

Put the table of 2P+1 words at the cursor. Grow one triple per distinct
product downwards from the other end of the free space. Each triple
holds the running coefficient and the first pair's two factor lists.
This uses at most 5P+1 words, within P+1 records. After the table's
last use, read triples upwards in reverse order of first occurrence.

Let g be the number of groups and d the largest degree on the left.
Merging copies at most d factors. Each counted term takes up to three
records for the sum cell, numeral and type. Allow two more records
once for a trailing zero. With at least `(d+3)*g + 2` records free,
read the triples directly. After i groups there are still at least
`(d+3)*(g-i)` records free. Each unread triple occupies only 12 bytes
of a 20-byte record. Read all three words before any
allocation for the group, since the result can reuse its bytes.

When that degree bound is too high, the usual estimate below may
still fit. In that case copy all triples into private links (53) over
the dead table. With at least five records per group the links fit
below the triples. The three words start at the position field of each
link. Clear the temporary coefficient from that field after reading it.

If the coefficient bound exceeds one limb, make a contiguous list
of private links in row order, one per pair, pointing to the two
source terms. Index those links.
Each slot keeps the first pair of its group. The third fields of these
pairs link the groups in reverse order of first occurrence. Within a
group, the position word of its first pair points to the last duplicate.
The third field of each duplicate points to the preceding duplicate.
After probing, walk the groups, clear the temporary position words
and add the contributions with the ordinary multiple-limb operations.

Both paths construct each product just once, in the factor order of
the first pair. The constant pair comes last in row order, so the
reversed walk starts with it when present.

Distinct products can share a tail, for example `a*b*c` and `d*b*c`.
The wide [arena](arena.lyr) keeps a separate table of 8,192 slots for
sharing records. For a product the two addresses are multiples of four
and the last field is zero. Taking the low 13 bits of the mixed word
would use only 2,048 slots for all products. Use the high 13 bits
instead. A hit still requires a live record with matching fields.

For the paths using links, allow six records per link, counting
the link itself, up to two copied factors, the sum cell,
its numeral and the type of the numeral. For a rectangular product
with an ordered linear sum on the left, five suffice in this estimate.
Only the left factors are copied, at most one here. Higher degrees and
extra limbs use the ordinary arena checks. With one link per pair,
the table of two words per actual pair plus one word borrows the
space for the result.

When `(m+1)*(n+1) < 16` or the space check fails, use insertion.
Factors requiring conversion also use insertion. That path and long
probe chains can still take quadratic time in the number of pairs.

### Single multipliers and addition

Multiplying a sum by a positive numeral changes only the coefficients.
For one, reuse the sum. For larger numerals, link the terms in reverse
order and take a single row of the expansion with the empty product.
This visits each term a constant number of times even for products of
higher degree. Multiplication by zero returns zero immediately.

Multiplying a sum by a single product adds the same multiset of
factors to each term. Distinct products stay distinct, so no search
for like terms is needed. The constant contributes that product with
the constant as its coefficient. Walk the reversed links once. For a
left multiplier, take one row of the expansion. For a right multiplier,
`append_product` keeps the existing factors first. Both paths copy the
left factors of each multiplication and share its right operand.

Adding a normalized sum to itself takes the same linear coefficient-scaling
path as multiplication by two. Adding zero on either side reuses the sum.
For a positive numeral on either side, read the same reversed links as
for scaling. If the old constant is positive, it comes first in the links.
Add it to the numeral once, then prepend the remaining terms with a scalar
of one. This takes one link per term and no stack frame per product.
Comparing one shared normal-form record with itself needs no term walk.

For a variable or product x on the left of a sum, find its first match
by conversion in one pass. If absent, put x in front of the original sum.
Otherwise increase its coefficient, put x first and rebuild just the terms
before the match from the reversed links. The suffix stays shared.
This keeps the order of first occurrence, including the factors of x.

Adding a term on the right keeps a matching product in place. Short walks
use the call stack. When the free space drops below twice the
[arena](arena.lyr) reserve of 40 calls, save the remaining steps as links.
This leaves space for conversion and avoids allocating a link for every
step of every insertion.

The kernel checks every product and coefficient of a sum. It can check
the next sum in a tail call when the link goes to an older record. The
offset then strictly decreases. Other links keep the usual depth check.

### Indexing products

[monomials.lyr](monomials.lyr) indexes products of fresh variables.
It checks both inputs for that shape and follows strictly older links
in each sum and product. For n terms on the right it borrows `2*n+1`
words from the unused [arena](arena.lyr) without moving the allocation
cursor. The symmetric hash selects a starting slot. A consumed slot
stays marked so the next search can reach other terms with the same
hash. No record can be allocated during this walk.

Each match checks the factors by record identity. For individual
products, cancel a common prefix and compare a remaining pair in
reverse order. The general comparison also handles a pair of lists
on each side, as in a [square of a sum](#grouping-term-pairs).

Up to degree four on the left, keep its factors in four arguments
with unused places at the end. Each right factor must remove one
matching copy. Close the gap after each removal. When the right runs
out, the first place is empty exactly when every copy was used.
This covers products of two quadratics without counting each
variable separately. The [order tests](../../../tests/compiler/evidence/shared.lyr)
check a surplus factor on either side.

Above degree four, first require equal degrees. For `p*q = x*y`,
drop a common prefix of p and x and one of q and y. Each step removes
one copy of the same variable on each side. Identical tails can go
at once. The same walk recognizes identical factor order when deciding
whether two sums can use the square expansion.

Walk each remaining left list in turn as p, with the other as q.
For a variable v at the head of a suffix, skip an adjacent repeat.
Otherwise search p up to that suffix. If v occurs earlier, its first
visit already checked the total. If the search reaches the suffix,
the skipped prefix contributes zero copies of v. Count from the
suffix and all of q, and compare with the count across x and y.
Equal counts exhaust the right since the degrees are still equal.

For degree d and r runs left after cancellation, a probe still takes
at most O(d + r*d) work. Each variable needs at most one full count
per left list. For `z*w*z*w*...` the later searches stop within two
factors, so the work is linear. All distinct variables or repeated
searches through a long prefix can still take quadratic work. Neither
comparison allocates a shorter product, which could overwrite the
live table.

For comparison, `at_most` consumes equal product records in order as
long as each right coefficient is sufficient. At the first mismatch
it indexes the remaining right terms in source order. A later occurrence
can still match if a damaged sum lists a product twice.

For addition with at least four terms on the right, first make one
private link per nonconstant term in both sums. Index the right links,
then pair each left link with at most one right link. Move the right
term to the second field of its match and clear its own link. The
original sums stay intact. Once the table is no longer needed, add
the constants and prepend the terms from the reversed links, adding
paired coefficients exactly once. This preserves the first occurrence
of each product. For m and n terms the work takes m+n table operations
plus the probes for collisions and the arithmetic on coefficients.

Before allocating links, budget four records per term and four for
the constant. A link, a sum cell, its numeral and the type of the
numeral fit even without sharing. The table borrows the output space.
Extra limbs of large coefficients still count against the arena limit.

Other factors, nondecreasing links and insufficient room use the original
search by conversion. That path and a long run of collisions can still
take quadratic time.

### Numerals

A numeral uses base B = 10^9. To multiply by a numeral, take its limbs
from the low end. Each row adds the other number times one limb to what
remains of the preceding row. Keep the low limb of the result and pass
the rest to the next row. The product of two limbs plus a carry and an
addend is at most B² − 1. [Arithmetic](arithmetic.lyr) splits each limb
into three digits of base 1,000 so that every partial sum fits in a word
of 32 bits. Only the new, private lists of limbs may be reversed.

| Function | Result |
| --- | --- |
| `numeral b n` | The numeral n |
| `plus b x y` | The normal form of `x + y` |
| `times b x y` | The normal form of `x * y` |
| `same_product b x y` | Whether two products have the same factors |
| `same_number b x y` | Whether two numbers are one |
| `at_most b x y` | Whether y has every product of x at least as often, so that `x ≤ y` holds for all values of the factors |
| `follows b given order` | Whether the second order follows from the first one by counting |
| `refuted b order` | Whether no number satisfies it, by counting |
| `joint b left right`, `area b left right` | The order that the sum or the product of two proofs has |
| `split b x` | x without the numeral at its end, and that numeral |
| `recur b p methods n` | `elim p z s n`, computed as far as that numeral goes |

## What it does not do

- **Order.** `at_most` compares counts alone. It does not find `n ≤ n * n`, which holds
  for every natural number too. That needs a proof. Nothing looks for one: a program
  states which sums and products to take.
- **Integers.** There is no subtraction, and a proof has no negative factor.
- **Facts.** A proof of `m = n` among the inputs does not make m and n one number. Use it
  with `elim`, or with a law such as `cong`.
- **Inference.** An implicit input can stand alone in a number or in front of a numeral,
  as n does in `n + 2`. No input is read off another sum or a product.
- **Limits.** A numeral is a list of limbs below 10^9 and has no largest value. If the
  arena has no room for one, that is the error E39 and never a smaller number. A
  comparison that needs more room than there is has no answer either.
- **Damaged records.** Each function is true of the numbers that its records stand for,
  also if a sum lists a product twice. It may miss that two of them are one number, but
  it does not say so of different ones.

[A test](../../../tests/compiler/evidence/README.md#numbers-of-the-kernel) compares normal forms with
arithmetic on drawn terms.
