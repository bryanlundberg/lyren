# Storage regions in the next-dialect checker

What the [checker](README.md) asks of arenas, beside the
[other rules](rules.md). A box or a [vec](vecs.md) may not outlive the
arena that serves it, as
[regions and checking](../.x/spec/25-placement.md#regions-and-checking)
asks. Most rules apply to both boxes and vecs. These files follow an
arena through the values that keep it.

- [regions.lyr](regions.lyr) records in the type of a box or a vec the
  region that serves it, and in that of a provider where its arena ends.
- [arenas.lyr](arenas.lyr) tells which arena a value of any other type may keep. The
  type of a function, a future, a record or a sum notes it beside its kind.
- [owners.lyr](owners.lyr) says what becomes of that arena where the value
  goes: into a name, a call, an arm, a clause value or a signature.
- [product_regions.lyr](product_regions.lyr) follows the boxes that a
  [direct call returns in a product](#boxes-returned-in-a-product).
- [sure_regions.lyr](sure_regions.lyr) proves that
  [a write surely escapes](#a-write-that-surely-escapes).
- [storage.lyr](storage.lyr) checks the scopes of a handler `alloc p`,
  [writes.lyr](writes.lyr) the writes and the calls, and
  [raises.lyr](raises.lyr) the failures.

## Where an arena ends

- An arena of the top level outlives every scope.
- The arena of `with (alloc (arena n)) (e)` has no name and ends with the
  scope.
- One that a local names, as in `let p := arena 1`, ends before every place
  bound earlier, since locals end in the reverse of the order that binds
  them.
- One that a value owns ends with the name of that value: `f` owns the arena
  in `let f := build (arena 1)`, `v` that in `let v := pack (store := arena 1)`
  and `p` the one that a function returns in `let p := mk ()`.
- A value that moves takes its arena along to the new owner, as the
  [storage obligations](../.x/spec/26-destruction.md#storage-obligations)
  ask of a whole move. So after `let w := v` the arena ends with `w`.

The [evaluator](../interpret/storage.md) ends an arena at the same places. A
run in which a box outlives its arena ends as `invalid 5`.

## What is rejected

These ways out are rejected for `region`, at the scope or the call that
serves the box, the pattern that takes it out of a value or the result
that leaves the local arena:

- A scope gives a box that it makes as its value, alone or in an option, or a
  tree that a constructor built in the scope's own arena.
- A sequence gives a value that still needs an arena owned by one of its
  locals. The arena recorded for the result must be definite and end with
  that binding. [Opening the outer box](../.x/tests/ownership/allocation/owners.lyr)
  keeps the dependency of an inner box. Returning just its number is safe.
  A sum notes that arena beside its kind, so a
  [tree](../.x/tests/ownership/allocation/trees.lyr) that a constructor built in
  the arena leaves it too, alone or as the child of a node in another one. So does a
  record that holds a box of the arena, as a field or as a default that the scope
  fills, see [MEM.ALLOC.799 and 800](../.x/tests/ownership/allocation/records.lyr).
- The same value in an option, or on one side of a result whose other side keeps
  no storage, as the `ok` of `with attempt oom` does beside `oom`. A result holds one
  side, so it keeps what that side keeps: a box or a tree of the arena leaves in `ok`,
  in `err` or in the result of an attempt, also where `let catch := attempt oom;` and
  `let h := alloc a;` are values, as
  [MEM.ALLOC.780–788](../.x/tests/ownership/allocation/results.lyr) show. See
  `stored_side` in [regions.lyr](regions.lyr), which `held_storage`, `under_options`
  and `noted_needs` follow.
- A call that builds such a tree: its head is a function of the unit whose clauses, or
  the arms of their match, each give a constructor with a payload of a sum with handles,
  as `sample` in MEM.ALLOC.580. The scope's provider serves the outermost slot, by
  chapter 25, so the call keeps the arena as the constructor would. A pattern of the
  callee or a local of the caller with the constructor's name hides it, and a call
  that leaves inputs builds nothing yet. See `builds_anew` in
  [storage.lyr](storage.lyr).
- A call that gives back a box or a tree of such an arena that it was given: the callee
  has one clause without a guard, whose patterns take each input whole and whose body
  names one of them, and the call gives every input and no more. The callee reads no
  other input, so what their arguments brought is gone, see
  [inputs that a callee never reads](#inputs-that-a-callee-never-reads), and the result
  keeps what is left for sure, as `choose (box 1) near` does for
  `choose := | x y -> y` in MEM.ALLOC.820 and 822 and behind a pair of `_` in 823, see
  [given_back.lyr](../.x/tests/ownership/allocation/given_back.lyr). Clauses that give
  back different inputs, or a part of one, only may keep it (MEM.ALLOC.825, 826). See
  `made_by_call` in [storage.lyr](storage.lyr).
- A call that builds such a tree in a scope of the provider that it is given, as
  `build a` for `build := | (p : provider) -> with alloc p (sample ())`, also behind
  `let _ := with (alloc p);`. Each clause of the callee, or each arm of a match that
  is the body of one or the last element of it behind plain bindings, has that scope
  as its body or as the last element of it behind plain bindings, all for the argument
  of one input, and the body of the scope builds anew: a call that does, a constructor
  with a payload or a match whose arms all are, as `body_builds` asks of a clause. So
  the tree keeps the arena of the argument for `p`, as MEM.ALLOC.791, 792, 796, 797,
  803 and 805–808 in [builders.lyr](../.x/tests/ownership/allocation/builders.lyr)
  and MEM.ALLOC.811 in
  [builder_bindings.lyr](../.x/tests/ownership/allocation/builder_bindings.lyr) show,
  also under a signature, whose clauses chapter 04 makes one with such a match. The
  type of the input that `p` names tells the argument, whatever name each clause gives
  it, as in MEM.ALLOC.810. Clauses that serve from two inputs keep either arena only
  maybe, as in MEM.ALLOC.809. A pattern of the clause or of the one around the match
  named `alloc` or as the function or the constructor called hides it, and so does a
  binding before the scope or before the match that names `p` or one of those, as
  `let p := r;` or `let sample := other;` (MEM.ALLOC.813) does. The walk over
  patterns leaves the types that a signature or an ascription gives them, as the
  `alloc` of a row. See `built_by_input` in [storage.lyr](storage.lyr).
- A sequence gives the handler `alloc p` of such an arena, directly or through
  a local or the arms of a match. The handler keeps the arena whether or not a
  scope installs it, and [chapter 28](../.x/spec/28-computation.md#handler-values)
  rejects a handler that outlives what its environment lends. The reason is
  `handler`, as in [EFF.HANDLE.161](../.x/tests/effects/handlers/values.lyr).
  The same holds for a component of a product and for what an option holds, to
  any depth, as `(alloc a, 1)` and `some (alloc a)` in
  [EFF.HANDLE.249–251](../.x/tests/effects/handlers/held.lyr), see `lending_kind`
  in [storage.lyr](storage.lyr).
- A sequence gives the provider of such an arena, which copies and names it, also
  in a pair, through another local or from an arm. The reason is `provider`, as
  in [MEM.ALLOC.582 and 746](../.x/tests/ownership/allocation/providers.lyr). So
  does what a call gives back for such a provider, itself as `same a` or a handler
  of it as `make a`, since the call brings the provider of its argument.
- A sequence gives a clause value that captured a box, a tree, the provider or a
  handler of such an arena. Its type notes the arena beside its kind, see
  `captured_type` and `noted_needs` in [owners.lyr](owners.lyr). The reason is
  `arena`, as in
  [EFF.HANDLE.254](../.x/tests/effects/handlers/held.lyr) and
  [MEM.ALLOC.747](../.x/tests/ownership/allocation/providers.lyr) and
  [748](../.x/tests/ownership/allocation/trees.lyr). A function that captured only a
  number read from the arena leaves it, as MEM.ALLOC.749 shows.
- `cell.set` or `cell.replace` moves the box into a cell bound before the arena or behind an
  input's loan, also from a clause value that captured the box. The box may
  come from one arm of a match, or from a pattern that takes it out of a
  record or a sum. `mem.replace` into such a place is unsupported. So do `vec.push` and `xs[i] := e;` with an older vec.
- `fail` raises a box of an arena made after its `attempt` began, or of one
  made in this function if no `attempt` in it handles the failure.
- The box comes from a function that owns the arena or was given it, as `f`
  in `let f := build p`.
- The arena is that of a scope whose provider a call made, as in
  `with (alloc (mk ())) (…)`, or a field of a record that has no other field
  to keep one.
- `vec.empty_in (arena n) ()` takes an arena that ends with the call.
- A call gives a type parameter one type, and a parameter that stands for `box`
  one region. So `pick old new` for `pick : f a -> f a -> f a` gives a box of the
  arena that ends first, see [higher kinds](declarations.md#higher-kinds).

Parentheses around a call's head leave the checks on writes and failures
in force. In `(cell.set) c b` and `(fail) b` the name inside the parentheses
identifies the operation. Its arguments follow the closing parenthesis.
See [MEM.ALLOC.852–856](../.x/tests/ownership/allocation/values.lyr) and
[EFF.FAIL.410–412](../.x/tests/effects/failure/named.lyr).

## A write that surely escapes

The type of a record, or of a vec that a write filled, does not name the region of
what it holds. A write of one into an older place is rejected if two things hold:

- The value is built around a new box or a new vec of the arena, in tuples, records
  and constructors. A name stands for the value of its `let`, or for what the last write
  put there in the same run of steps. A note in the type of a local proves nothing, as
  the local may have changed since. So `cell.set c xs` is rejected after
  `vec.push (with (alloc s) (box 1)) xs;`, see
  [MEM.ALLOC.151](../.x/tests/ownership/allocation/vec_regions.lyr).
- The place still holds it when the arena ends. An arena that a local owns ends with the
  scope of the local, so a use of the place behind that comes too late, see
  [MEM.ALLOC.220](../.x/tests/ownership/allocation/vec_fields.lyr). The scope may only
  lend the arena to `alloc` or to a new vec.

For a call such as `fill xs`, a single unguarded clause with the body
`(vec.push (box e) xs; ())` shows that the caller's vec keeps a box from
the current arena. The checker follows the binding of the input and the
prelude operations, then checks whether the vec outlives the arena.
Allocating a temporary box alone leaves nothing in the vec. See
[MEM.ALLOC.150 and 876](../.x/tests/ownership/allocation/vec_regions.lyr).

Both ask that the place, or the local, has one name. Until the write, each use of it may
only be a write, one that surely ran before: around it stand groups, steps of a sequence,
the value of a `let` and scopes of an arena, and nothing else. No other local may keep a
loan of it. An input of a function or of a clause value is a loan of a cell that nobody
names here. So it may be the same cell as another input, or as one that the clause
captured. Where any of this fails, the write is unsupported, also where the type of the
box alone names the arena, see
[the correct programs](../../tests/compiler/judgments/regions.md).

The proof speaks of every run in which this write and each write that it builds on
succeeded. In MEM.ALLOC.151 that is every run in which the earlier `vec.push`
succeeded. One that the arena of the vec refuses gives the box back, so such a run is
no escape. A write in an arm that no run takes is rejected too.

## Boxes returned in a product

For `turn (x, y)` where `turn` has one clause `| (a, b) -> (b, a)`,
the first box keeps the arena of `y` and the second keeps that of `x`.
If only `x` needs the local arena, take the pair apart inside the scope.
The first box can leave on its own. Returning both boxes and discarding
the second after the scope would be too late.

The checker follows each returned name to its input binder, then reads the
corresponding argument's type. A literal product, a local that owns the
product and a nested call can all supply those types. An allocation scope
that is checked against a parameter keeps the actual box region on its
node. Each call builds its own result type. See the
[examples and controls](../.x/tests/ownership/allocation/products.lyr).

A direct call can also return a product from a `match` on a `u32` input.
For example, let `both r s 0` put the box in `r` first and the box in `s`
second, and let every other input reverse them. If `s` ends first, keep
the first box of `both r s 0` or the second of `both r s 2`. A whole
product still needs every arena its boxes reach, even in a nested pair.

The [arm selection](literal_arms.lyr) follows a literal argument to the
input of a single clause. It tries numeral and wildcard patterns in order
and tests guards with the given input. One `let` can bind boxes before
the match or name its result. Unifying the arms can erase a provider
from their common type, so the checker keeps each original box type
and substitutes the caller's providers for the chosen arm alone.
See the [cases](../.x/tests/ownership/allocation/matches.lyr).

The selected arm can [call a helper](../.x/tests/ownership/allocation/arm_calls.lyr).
For example, if `both r s` allocates one box in each input in order, the
first box of `both s r` needs `s`. The checker records the result of the
call with its arguments substituted, even when the providers are still
inputs of the enclosing function. A written product type can omit those
providers. For a single clause returning a tuple, the checked components
supply them. Each call keeps its own order.

A function or a selected arm can [return the call through a block](../.x/tests/ownership/allocation/forwarding.lyr).
The checker follows a final call and a final `let p := value; p` when
the use names that very binding. It never follows an earlier initializer
across [a write](../../tests/soundness/ownership/arenas_forwarded_changed.lyr).

A [recursive call](../.x/tests/ownership/allocation/turns.lyr) can also
give a known order. Consider a function with one `u32` input and two
providers, in any order. Its body matches the word directly. In
[this example](../../tests/compiler/placement/values/call_changing.lyr),
`turn n r s` returns `both r s` at zero and calls `turn (n - 1) s r`
otherwise. Only odd counts reverse the order.

With [several literal exits](../.x/tests/ownership/allocation/exits.lyr) and unit steps,
the first one reached from `n` is the largest value `k` at most `n`,
regardless of the order of the arms. The step runs `n - k` times.
For example, with exits at 0 and 1, starting at 2 exchanges the
providers just once. [The second box](../../tests/compiler/placement/values/call_exits.lyr)
can leave the inner arena. The first cannot.

With a [fixed positive decrement](../.x/tests/ownership/allocation/strides.lyr)
`d`, the call visits `n`, `n - d` and so on. A literal exit at `k` is
reachable before wrapping only if `k` is at most `n` and `d` divides
`n - k`. For example, [starting at 5](../../tests/compiler/placement/values/call_stride_skip.lyr)
and subtracting two skips 4 and reaches 1 in two steps.

A [guarded exit](../.x/tests/ownership/allocation/guard_exits.lyr) can
match a range of words. Use the first step in that range. If several
arms match on that step, the first in source order wins. A guard on a
literal pattern must hold at that literal too.

In a [guard expression](../.x/tests/ownership/allocation/arm_guards.lyr)
both sides of `=`, `<`, `>`, `≤` or `≥` may use the same counter.
They can add and subtract word expressions and
[multiply by constants](../.x/tests/ownership/allocation/scaled.lyr).
For example, starting at 2, `n * 2 < 4` first holds at 1, after one
exchange. At the same starting word, `n + 1 < 3 - n` still fails at 1, so
the exit at zero wins after two exchanges.

For [products of two linear expressions](../.x/tests/ownership/allocation/quadratic.lyr),
keep the current word and its first two differences. For example,
`(n - 3) * (n - 2)` takes the values 0, 0 and 2 on visits to 3, 2 and 1.
The first difference starts at zero and increases by two per visit.
Treating that initial zero as a constant step would miss
[the exit at 1](../../tests/compiler/placement/values/call_square_flat.lyr).

The checker and generator bound the steps on each side of a comparison.
They skip visits only while the words keep their order and neither can
wrap. Since [unsigned arithmetic wraps](../.x/spec/14-data.md#arithmetic),
`2 * n < 4` also holds at 2147483649, and
[`n * n = 0` holds at 65536](../../tests/compiler/placement/values/call_square.lyr).
Skip only visits on which all exits still fail. For example, the search
can rule out `2 * n = 3` even when starting at 4294967295.

For [comparisons joined by `∧` or `∨`](../.x/tests/ownership/allocation/conditions.lyr),
one operand can [decide the result](../.x/tests/ownership/allocation/decisive.lyr).
At `n = 6`, `(n * n = 0) ∧ (m < 0)` is false for every `m`, and
`(m < 0) ∨ (n * n = 36)` is true. A false conjunct or a true disjunct
suffices for its whole interval. If both suffice, use the longer one.
If neither suffices, both answers must be known and only their common
interval counts. Test again at its end. The checker still checks
[both operands for type and purity](../.x/spec/06-guards.md#check).

[Negating a guard](../.x/tests/ownership/allocation/negated.lyr) flips its
answer over the same interval. Counting down from 4, `¬((n < 1) ∨ (n ≥ 3))`
is false at 4 and 3. It first holds at 2, after two provider exchanges.
If the checker cannot decide `m < 0`, it cannot decide `¬(m < 0)` either.

A [bit operation](../.x/tests/ownership/allocation/bits.lyr) on the counter
can use `&`, `|`, `^`, `~` or a shift by a literal from 0 through 31.
[The checker and generator](guard_bits.lyr) track how long the selected
bits stay fixed. For example, `n >> 2` is 2 at 9 and 8, then 1 at 7.
Subtracting two preserves `n & 1` throughout a countdown. With two
changing operands, test the result again on the next visit. A surrounding
[product](../../tests/soundness/ownership/arenas_turn_bits.lyr) can use
the masked value only for the visits it covers.

A [low mask](../.x/tests/ownership/allocation/periodic.lyr) selects the
bottom `k` bits of a word. If the step is fixed, those bits repeat
modulo `2^k`. For example, `(n & 255) = 1` first holds at 257 when
counting down from 325. With a step of two from an even number,
it never holds. For [two words with the same mask](../../tests/soundness/ownership/arenas_turn_periodic_together.lyr),
use the difference of their steps. The checker and generator find the
first match one bit at a time, in at most 32 steps. They stop sooner
if another exit can win or either word's step could change. At a
[tie](../../tests/soundness/ownership/arenas_turn_periodic_tie.lyr)
they still test the arms in source order.

A [mask with gaps](../.x/tests/ownership/allocation/sparse.lyr) can match
several words in one period. Counting down from 72, `(n & 253) = 1`
first holds at 3, before an exit at 2. Keep the unmasked input because
[a carry from a hidden bit](../../tests/soundness/ownership/arenas_turn_sparse_carry.lyr)
can change a selected bit. Ignore low bits that [both steps preserve](../../tests/soundness/ownership/arenas_turn_sparse_aligned.lyr)
after checking that the selected ones agree.

On a miss, the highest differing bit must change on at least one side.
The difference of the two inputs must also be a sum of contributions
from the missing bits, modulo the period. Each contributes zero or its
weight against a fixed target. With [two changing inputs](../../tests/soundness/ownership/arenas_turn_sparse_both.lyr)
it can also contribute the negative of its weight. Try at most four
missing bits in the first case and two in the second. If another gap
remains, use only the bits below it for this calculation.

Even without enumerating the missing bits, their sum bounds the
[distance between the inputs](../.x/tests/ownership/allocation/sparse_gaps.lyr)
within a period. Mask 960 leaves six low bits free. Modulo 1024,
a difference from 64 through 960 rules out equality. Count how
long the difference stays in that interval, in either direction.
A [constant difference of 64](../../tests/soundness/ownership/arenas_turn_gap_fixed.lyr)
rules out every visit.

For `((146 * n) & 960) = ((147 * n) & 960)` counting down from 511,
the difference first allows a match at 63. Test the whole guard again.
It [first holds at 57](../../tests/compiler/placement/values/call_sparse_gap.lyr),
after 454 exchanges. Adding 18 to both products makes it hold
[at 63](../../tests/compiler/placement/values/call_sparse_gap_edge.lyr).
An [earlier exit](../../tests/soundness/ownership/arenas_turn_gap_early.lyr)
can still shorten the interval.

Low bits that already agree can restrict the [possible visits](../.x/tests/ownership/allocation/sparse_visits.lyr).
For each consecutive low bit, an odd difference between the steps
requires an even number of visits. Count pairs from then on. An even
difference already preserves that bit. Stop at the first missing or
differing bit. For example, counting down from 511, `((127 * n) & 129) = 1`
needs an odd `n`. On every second visit the low byte increases by 2
modulo 256, from 129 to 131 and eventually 1. The [first match](../../tests/soundness/ownership/arenas_turn_sparse_limit.lyr)
is at 383 after 128 exchanges.

Compare the differing bit at those visits. If it [flips on both sides](../../tests/soundness/ownership/arenas_turn_sampled_pair.lyr)
it still differs. Add its weight to both steps to cancel the two
flips. This changes the bit on both sides at odd candidates only,
so it preserves whether the bits agree.
Other guards can still shorten the interval, and the [first matching arm](../../tests/compiler/placement/values/call_sparse_tie.lyr)
still wins a tie.

When a gap remains, each possible [low word](../.x/tests/ownership/allocation/sparse_offsets.lyr)
gives a first candidate and a spacing. At that candidate, compare
the original masked words. If they differ, use the spacing to count
how long the differing bit rules out further candidates in that
sequence. Stop at the earliest visit still possible in any sequence.
For example, `((127 * n) & 386) = 386` allows both `10` and `11`
as the low two bits of the product. From 511 it first holds at
[382](../../tests/soundness/ownership/arenas_turn_sampled_limit.lyr).
With a multiplier of [385](../../tests/compiler/placement/values/call_sparse_offset_even.lyr)
it first holds at 383 instead.

For two moving words, if the mask still omits the lowest three bits
after removing the common power of two, the nine ways to fill two
holes cover all residues modulo four. Depending on the relative step,
there are only one, two or four distinct sequences of visits.
Check each once. Subtract the number of sequences from nine to
get the maximum length of a [short cycle](../.x/tests/ownership/allocation/sparse_cycles.lyr).
Choose a cycle that makes both steps small modulo the mask period.

For example, `((341 * n) & 768) = (n & 768)` first holds at
[512](../../tests/soundness/ownership/arenas_turn_offset_limit.lyr)
when counting down from 767. Every three visits the left word
advances by 1 and the right retreats by 3 modulo 1024. Taking the
earliest possible match across all three offsets preserves the
[order of exits](../../tests/compiler/placement/values/call_sparse_cycle_tie.lyr).

A [shared flip](../.x/tests/ownership/allocation/sparse_flips.lyr) of the
highest selected bit also preserves equality. With a mask of 896,
three decrements change `170 * n` and `853 * n` by 514 and 513
modulo 1024. Subtracting 512 from both steps leaves 2 and 1.
From 767 the [first match](../../tests/compiler/placement/values/call_sparse_flip.lyr)
is at 192, after 575 exchanges. Keep the [original spacing](../../tests/soundness/ownership/arenas_turn_flip_direct.lyr)
as well. Reuse the words at each starting offset, find the earliest
possible match for each spacing, then skip the longest proven run
of misses.

Sharing the starting offsets leaves room to try a [longer cycle](../.x/tests/ownership/allocation/sparse_jumps.lyr)
of up to nine visits if it reduces the larger of the two movements,
with or without a shared flip. Keep the shorter cycles too. A smaller
movement can still cross a bit boundary sooner.
For `((227 * n) & 992) = ((796 * n) & 992)`, nine decrements advance
the two words by 5 and 4 modulo 1024. Counting down from 767, the
[first match](../../tests/compiler/placement/values/call_sparse_jump.lyr)
is at 225 after 542 exchanges. An [earlier arm](../../tests/compiler/placement/values/call_sparse_jump_tie.lyr)
can still win at that visit.

Two functions can [call each other](../.x/tests/ownership/allocation/mutual.lyr).
The first sees only exits an even number of steps away, the second
only those an odd number away. Each step can exchange the providers or
keep their order. Four steps restore the original order. Once the checker
and generator find the earliest exit, the step count modulo four gives
the provider order at that exit.

With [different decrements](../.x/tests/ownership/allocation/unequal.lyr)
`a` and `b`, the two functions start at `n` and `n - a`. Each return
to the same function subtracts `a + b`. For example, with 2 and 3
[the first function](../../tests/compiler/placement/values/call_unequal_stop.lyr)
sees 11 and 6 while the second sees 9 and 4. When the sum exceeds the
largest word, each function can be visited at most once before wrapping.

In each function the exits must cover zero. Once an exit matches zero,
later guards need no answer at zero. The final unguarded wildcard
calls the next function with the counter in the same position, a positive
literal decrement and each provider passed once. The checker keeps the
conservative result for a guard that needs
[a different input](../../tests/soundness/ownership/arenas_swapped_mixed.lyr)
or [a varying second difference](../../tests/soundness/ownership/arenas_turn_cube.lyr).
It also does so if there is
[no exit before wrapping](../../tests/soundness/ownership/arenas_turn_unequal_skip.lyr).
The search examines at most 64 intervals per function, even if
[a square wraps many times](../../tests/soundness/ownership/arenas_turn_square_limit.lyr)
or the [candidates for a sparse mask](../../tests/soundness/ownership/arenas_turn_jump_limit.lyr)
come too often.
If [either search runs out](../../tests/soundness/ownership/arenas_turn_limit.lyr),
an earlier exit there could still change which box escapes.
An unknown count suffices only for a
direct self call that [keeps the order](../../tests/soundness/ownership/arenas_turn_stable_twin.lyr)
with a single exit. This reasoning about returned boxes is separate
from the [termination check](../.x/spec/08-recursion.md).

These rules need a known source for every box and a payload that keeps
no storage. A local callee or an undecided choice of order still
requires the conservative check below. Even a known arm may call
[a helper with an unknown order](../../tests/soundness/ownership/arenas_called_joined.lyr).

## Inputs that a callee never reads

A call keeps what its arguments bring, but not what one brings for an input that no
clause of the callee reads. The callee drops what it takes there, or ends that loan,
before it gives its value, so the result keeps none of it. `pass_unread` in
[unread.lyr](unread.lyr) checks such an argument as any other and then forgets the
arenas and the region that it brought. Its moves and loans stay. The input is unread
where the pattern of each clause for it is a lone `_` or a name, also one with a type,
that nothing after the patterns names: no result type, guard or body. So
`choose (box 1) near` with `choose := | x y -> x` gives a box that may leave the arena
of `near`, and `fresh a` with `fresh := | (p : provider) -> node (leaf 1, leaf 2)` a
tree of the provider that serves the call, see
[unread_inputs.lyr](../.x/tests/ownership/allocation/unread_inputs.lyr) and
MEM.ALLOC.794 in [builders.lyr](../.x/tests/ownership/allocation/builders.lyr).

- The callee is a checked function of the unit, and each of its clauses takes every
  given input. A partial application keeps what it was given, unread or not, see the
  attack [unread_input_partial](../../tests/soundness/ownership/unread_input_partial.lyr).
- One clause that reads the input is enough to keep its arena, as in
  [unread_input_read_later](../../tests/soundness/ownership/unread_input_read_later.lyr).
- What the provider that serves the call makes stays in the result, as in
  [unread_input_served_locally](../../tests/soundness/ownership/unread_input_served_locally.lyr).
- A name of the body like the pattern counts as a read, also where a binding of the body
  hides the input. The walk has the bounds of one over a pattern, and one that runs out
  reads too (MEM.ALLOC.821). A destructuring pattern reads.
- A provider named only as `alloc p` of a scope that the clause runs itself stays unread
  where it calls a callee that selects another arena (below) on `()` or other locals
  (MEM.ALLOC.813, 879, 880). A clause value reads it, and so does a call as argument.
- Only an argument that brought an arena makes the checker read the callee.

## Callees that select a provider

Chapter 25 has nested calls inherit the nearest provider unless they explicitly select
another. A callee whose every clause is a scope `with alloc r` around its whole body,
for an arena `r` of the top level, selects one for everything that it builds. Its call
keeps what its arguments bring and nothing of the provider that serves the call.
`clauses_select` in [storage.lyr](storage.lyr) checks the clauses, also the arms of the
match that clauses with patterns become by chapter 04, and `made_by_call` leaves out
what serves the call. So `other ()` with `other := | () -> with alloc r (leaf 3)` gives
a leaf that outlives the scope of a local arena around the call, also where `other`
calls a builder that inherits `r`, see
[selected_providers.lyr](../.x/tests/ownership/allocation/selected_providers.lyr).

- `r` names a declaration whose value is `arena n`, and no pattern of the clause, or of
  the clause whose match it is an arm of, names `r` or `alloc`. An input `r` serves
  from its argument instead, so MEM.ALLOC.845 is rejected.
- The handler may also be a name of the top level whose value is `alloc r`, as
  `let local := alloc r` of chapter 28 (MEM.ALLOC.848, 849), which no such pattern names
  either: an arm that binds `local` installs what the caller gave, see the attack
  [selected_value_hidden](../../tests/soundness/ownership/selected_value_hidden.lyr).
- The scope is the whole body, also as `(let _ := with alloc r; leaf 3)`, whose first
  element protects the rest of the sequence (MEM.ALLOC.850). A guard, a binding before
  the scope as in MEM.ALLOC.846 and 851, a subject of a match other than a name, and a
  clause without such a scope as in MEM.ALLOC.847 run under the provider around the
  call, which the checker keeps.
- The call gives every explicit input of each clause of the callee and no more. A call
  with extra arguments also applies the function returned from the scope under the
  provider around the call; see
  [selected_overapplied](../../tests/soundness/ownership/selected_overapplied.lyr) and
  its piped, match and handler-value siblings.
- The call of a callee whose row asks the host or a handler of the program keeps what
  serves it, since a handler around the call could answer with storage of it.
- The walk has the bounds of `clauses_most` clauses and of `hides` for each pattern.
  MEM.ALLOC.813 calls such a callee through a local name, inside a builder of the
  provider that it is given, and stays unsupported.

## What is unsupported

Where a type does not say which region holds the storage, the use is
unsupported `region`, also in some correct programs:

- A scope of an unnamed arena gives any other value than a number, a truth
  value, a text or unit, as the box that a function returns, unless its body
  requests nothing.
- A sequence or an arm gives a value that may keep the arena of one of its names,
  as `(let p := arena 1; build p)` does where `build` reads `p` but serves the tree
  from another provider
  ([MEM.ALLOC.813](../.x/tests/ownership/allocation/builder_bindings.lyr)), or where
  that call gives the value of a declaration and meets its type first, which notes no
  arena ([MEM.ALLOC.795](../.x/tests/ownership/allocation/builders.lyr)), or where its
  clauses serve from two providers that it is given (MEM.ALLOC.809), or where its
  clauses give back a box of the arena in one clause and another input in the next, as
  MEM.ALLOC.825 in [given_back.lyr](../.x/tests/ownership/allocation/given_back.lyr)
  does. So does a call under `let _ := with (alloc p);` whose callee may give something
  else in some clause, as its input: a call only may keep what serves it then.
- A write moves the box into an older cell that a later expression names again, before
  the end of an arena that a local owns or anywhere for one without a name. That
  expression may move the cell or overwrite the box.
- A write moves the box into an older cell of which something else keeps a loan.
- A call gives a box that may lie in the arena or not: it takes several
  providers, gives back a box that it was given in some clause or out of a part of an
  input, requests from the scope around it, or gives a result, an option or a sum of a
  box.
- A result both of whose sides may keep storage, as `result (box u32) (box u32)`,
  where it meets a written type or comes from the arms of a match: those only may keep
  what they bring, and the checker rebuilds a result around one stored side alone, see
  [MEM.ALLOC.790](../.x/tests/ownership/allocation/results.lyr). Built in place, as an
  `ok` whose error type no signature tells, it has the region of the side that ends
  first (`held_region`), so MEM.ALLOC.802 is rejected.
- A function with a written result type gives a tree of a local arena. The type that
  its sequence is checked against notes no arena, so behind
  `make : () -> result tree oom / alloc` the result of MEM.ALLOC.786 is unsupported,
  as a plain `tree` is.
- Two values with boxes from different providers share a type, as where the arms of a
  match that the call cannot decide give `(box in r, box in s)` and `(box in s, box in r)`. The same holds for two
  arguments of a generic function, and for a write or an exchange of a place. The type
  names no provider for such a box then, so a caller takes it to lie in any arena that
  the call was given. It may not leave the first of them to end, also where this very
  run would be right.
- A function writes to a place that it takes through a `mut` input or a `ref` to a cell,
  or a partial application keeps such a loan. The place may hold a box from any provider
  after that, also where the function gets boxes of one provider alone.
- Two providers that are inputs share a type, as `(r, s)` and `(s, r)` in two arms, or
  `some r` and `some s`. A value of that type may be another provider than the type says,
  so no call takes it.
- A match gives one of two functions that keep different arenas.
- A `mut` local, or a cell in a local, has a new value since its `let`. From the first use
  that may write there, its type only tells which arena the value may need. That is an
  exclusive use, or any loan of what has a cell inside. So `m` proves nothing after
  `m := e;`, nor does what a `let`, `cell.replace m e` or a result takes from it. The order
  of the text is not always that of the run. So what a clause value or a future takes from
  such a place is in doubt, and what `cell.replace m e` gives if `e` uses `m`, too.
- A write brings a box of an arena that the type of the place did not show yet, while
  something else took the type of that place before the write. This is one rule for a
  second name and for a value in flight. A second name is a loan in a local, or a clause
  value, a future or a partial application that captured the place. In flight is what an
  earlier part of the same expression gave or lent. Neither would tell of the new arena
  later, see the [attacks](../../tests/soundness/ownership/renewed_behind_loan.lyr).
  An operation that writes to a place notes the arena with `mark_place`, which asks
  for both.
- A call that may write, in a scope of a local arena or with a value that
  keeps one, may store a box in an older cell that it is lent or, unless it
  is a declared function, in one that it captured. So may an `await`. A
  counter in a cell that a local function keeps is refused in this way too.
- The digits of a `nat` or an `int` and the bytes of a `string` have no region in their
  type. So no call that may request storage under a provider may
  [give them](../../tests/soundness/ownership/text_copy_leaves_arena.lyr),
  [raise them](../../tests/soundness/ownership/text_copy_raised.lyr) or store them in a
  place that it is lent, [in a pair](../../tests/soundness/ownership/text_copy_stored_through_pair.lyr)
  too, or that [a function captured](../../tests/soundness/ownership/text_copy_stored_by_closure.lyr).
  Nor may an [`await`](../../tests/soundness/ownership/text_copy_awaited.lyr) or the
  [initializer of a field](../../tests/soundness/ownership/text_copy_initialized.lyr).
  A type counts as giving them if it holds them in any way, also in a
  [cell](../../tests/soundness/ownership/text_copy_in_cell.lyr) or behind a
  [refinement](../../tests/soundness/ownership/digits_refined.lyr), and if it has a
  function or a future, whose [captures](../../tests/soundness/ownership/text_copy_captured.lyr)
  no type shows. A [type parameter](../../tests/soundness/ownership/text_copy_as_letter.lyr)
  may stand for any of these. A function that a call is given counts even if it is pure,
  since it may [give the place](../../tests/soundness/ownership/text_copy_lent_by_function.lyr)
  that it captured. An operation of the program counts as well, since its
  [handler](../../tests/soundness/ownership/text_copy_handed_to_operation.lyr) may stand
  outside of the scope.
  This holds for a provider that is
  [an input](../../tests/soundness/ownership/text_copy_stored_by_provider.lyr), and for a
  place that [ends before the arena](../../tests/soundness/ownership/text_copy_taken_from_cell.lyr),
  since what leaves it tells no arena. A text with holes requests nothing and has the same
  type. So the refusal waits for the end of the unit, imported modules among it, and falls
  away if nothing there copies a text or computes digits that may need storage, see
  [MEM.TEXT.046](../.x/tests/ownership/text/copies.lyr).
- The older cell of such a call or of a write may stand anywhere in the type of a local:
  behind a loan [in a pair](../../tests/soundness/ownership/cell_stored_through_pair.lyr),
  or behind a [counted handle](../../tests/soundness/ownership/cell_stored_through_clone.lyr)
  that has clones. Nothing tells the end of such a place, so it counts as older. What the
  local owns ends with it, and nobody here can look into a value of a type parameter. For
  a guard the loans tell its places, see [mutexes](mutexes.md#operations).
- A callback whose effects a letter names, as `f : u32 -> box u32 / e`, may
  request and write. So a call of it counts as both.
- A function that such a call takes may write, too, once the call has run it. It counts
  if it may have captured an older cell or vec and may get storage from the call. That
  is so where the arena serves the call, or where an input of the function has room for a
  box, a vec or a function, or its result leads to a cell. A declared function
  captured nothing, and a clause value captured what it names. What a name or a future
  captured is not known.
- The provider around a [scope of tasks](rules.md) serves its tasks, so what
  one stores, gives on `await` or raises counts as storage of that arena.
- A call may fail while an arena serves it that the failure would end. If the
  type of the failure is known, it counts only if that type may hold storage,
  which a number, a text and a record or a sum of these cannot. The effects of
  a function that boxes name no payload. Such a call counts if some function
  of the unit raises storage that it does not handle.
- A call takes over a new arena and gives a value that may keep it, as
  `| (p : provider) -> p` does. No chapter says whether that arena ends with
  the call.
- A value that owns an arena moves after it was used, since storage of that
  arena may be in use elsewhere, or moves into a clause value or a future.
- A clause of a constructor, a field initializer or a recursive function
  makes an arena, or a function that makes one goes where a function type is
  expected that does not say so.
- An arena, or a value that keeps one, goes into an older cell or vec.
- A match binds a new arena and its arms request storage and give it on. No
  chapter says when such an arena ends. The evaluator ends it with the match.
- A value of a type parameter or an applied unknown constructor may keep a local
  arena that its type has no place to record (`unplaced` in
  [owners.lyr](owners.lyr)), when a call, an unpacking, a caught failure or an
  `await` could give it storage from a local arena.
- A task that nobody awaits may use an arena that ends in the body of its scope,
  as in this program. The scope may run it after the body. So may a task that is
  spawned in an `attempt` inside the scope, since a failure may drop it.

```lyren full
let env.core.(mem.(alloc, arena, box), task.(future, scope, spawn))

let main :=
  | () -> with scope
    let p := arena 1
    let _ := spawn (
      future (
        with alloc p
          let b := box 1
          3
      )
    )
    3
```

## Cases

[MEM.ALLOC](../.x/tests/ownership/allocation/escapes.lyr) shows the rejected
forms beside accepted ones, with the
[values](../.x/tests/ownership/allocation/values.lyr) that a match, a call or
a failure takes apart, the
[functions](../.x/tests/ownership/allocation/callbacks.lyr) that a call runs and the
[owners](../.x/tests/ownership/allocation/owners.lyr) of an arena. The
`region_` cases of the
[judgment replay](../../tests/compiler/judgments/regions.md) pin the
unsupported ones.
