# When a stored word can replace a byte load

The `byte_forward` rows of [suite 52](README.md#passes) extend
[#4072](https://github.com/ubugeeei-prod/lyren/issues/4072) to [loads](../../../../coda/graph/loads.lyr).
After storing `x & mask` with `store8`, a [load from the same address](../../../../coda/.x/spec/semantics.md)
returns only the low byte. Returning the whole word gives a different
answer as soon as any higher bit survives the mask.

[forward.lyr](forward.lyr) computes the masked value one bit at a time.
The masks in [passes.txt](passes.txt) fit ten bits, so inputs 0 through
1023 cover every possible masked word. The last column records the
first input where the two answers differ, or `safe` if they always agree.

| Mask | Expected answer | Input to replay | Reloaded byte | Whole word |
| --- | --- | --- | --- | --- |
| 0 | `safe` | 1023 | 0 | 0 |
| 255 | `safe` | 1023 | 255 | 255 |
| 256, 511 | 256 | 256 | 0 | 256 |
| 512 | 512 | 512 | 0 | 512 |

The suite checks the exact output of `loads` and runs three modules
in both wire formats. At the last byte of a page it runs the original,
the optimized module and the proposed replacement on the first differing
input and its predecessor. For safe masks it uses 1023. All three must
still trap one byte past the page because the store remains.

## Disjoint fields

In [disjoint_loads](modules/disjoint_loads.coda), `next` writes at x and
then at x+4. A reload at x can take the first value. With x+3 in
`partial`, one byte may have changed. In `chain`, keep the first two
fields through the third write. In `merge`, two different states reach
the reload, so neither branch can give the answer on its own.

[Loads](../../../../coda/graph/loads.lyr) asks for a
[constant difference](../../../../coda/graph/affine.lyr) between the
addresses, including through tags as in `scaled`. For a fact about w
bytes at x, a four-byte store at y can overlap only if `y - x` is
between -3 and w-1. Add three modulo 2^32 and test against w+2 as
an unsigned word. A successful access never wraps around the memory.
The first access and the intervening store keep their traps.

Save the difference for the pair of SSA values. In `width`,
the same difference lets a byte survive but leaves a word exposed.
Check the full key on each hit and clear all 32 slots at the start
of a function. A miss recomputes the distance. The 256 bytes follow
the unread stores in the scratch space of this pass.

The [board suite](../board/README.md) also reads the action tables.
Its target has no start data. Seed nonzero bytes with plain stores
at fixed addresses before reading from a parameter.

See the [result](modules/disjoint_loads_less.coda), [calls](loop_actions.txt),
[edits](remaining.txt) and [instruction counts](steps.txt). A repeat
can replace a load by a local read. Saving that local can add one
instruction before a trapping store.

## Store widths

For a plain store of s bytes at y, the forbidden interval for
`y - x` becomes [1-s, w-1]. Add s-1 to the saved difference
and compare with w+s-2. An unknown difference counts as zero,
which belongs to the interval for every pair of widths. A store
that writes an unknown number of bytes still ends the old state.
So do calls, copies, fills and atomic operations.

In [store_widths](modules/store_widths.coda), `change` first writes
one byte at x-1, then two at the same address. Only the first store
leaves the word at x intact. In `reverse` the same pair of addresses
appears in the opposite order of widths. Check the width on each
use of the cached difference. In `chain`, the last store can add
a fact about its own byte without losing the first byte.

Compare the [result](modules/store_widths_less.coda), [calls](loop_actions.txt)
and [instruction counts](steps.txt). A [vector store](modules/vector_stores.coda)
at x-16 ends just before the word at x. At x-15 it overwrites the first byte.
Check its [result](modules/vector_stores_less.coda) and [calls](vector_loops.txt)
with the interpreter. The instruction counter does not run vectors.
The [edits](forwarding.txt) move each width across the boundary.
