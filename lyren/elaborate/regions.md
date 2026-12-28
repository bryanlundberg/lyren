# Storage regions in the next-dialect checker

What the [checker](README.md) asks of arenas, beside the
[other rules](rules.md). A box or a [vector](vectors.md) may not outlive the
arena that serves it, as
[regions and checking](../.x/spec/25-placement.md#regions-and-checking)
asks. Most rules apply to both boxes and vectors. These files follow an
arena through the values that keep it.

- [regions.lyr](regions.lyr) records in the type of a box or a vector the
  region that serves it, and in that of a provider where its arena ends.
- [arenas.lyr](arenas.lyr) tells which arena a value of any other type may
  keep. The type of a function, a future, a record or a sum notes it beside
  its kind.
- [owners.lyr](owners.lyr) says what becomes of that arena where the value
  goes: into a name, a call, an arm, a clause value or a signature.
- [product_regions.lyr](product_regions.lyr) follows the boxes that a
  [direct call returns in a product](#boxes-returned-in-a-product).
- [sure_regions.lyr](sure_regions.lyr) finds the [part of a value](#what-is-sure) that
  surely keeps an arena, and [served.lyr](served.lyr) what a call of a declared
  function surely takes from the scope around it.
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
  the arena leaves it too, alone or as the child of a node in another one.
- A sequence gives the handler `alloc p` of such an arena, directly or through
  a local or the arms of a match. The handler keeps the arena whether or not a
  scope installs it, and [chapter 28](../.x/spec/28-computation.md#handler-values)
  rejects a handler that outlives what its environment lends. The reason is
  `handler`, as in [EFF.HANDLE.161](../.x/tests/effects/handlers/values.lyr).
  A handler in a product or an option, as `(alloc a, 1)`, is still unsupported.
- A sequence gives the provider of such an arena, which copies and names it, also
  through another local or from an arm. The reason is `provider`, as in
  [MEM.ALLOC.582](../.x/tests/ownership/allocation/providers.lyr). So does what a
  call gives back for such a provider, itself as `same a` or a handler of it as
  `make a`, since the call brings the provider of its argument.
- `cell.set` or `cell.replace` moves the box into a cell bound before the arena or behind an
  input's loan, also from a clause value that captured the box. The box may
  come from one arm of a match, or from a pattern that takes it out of a
  record or a sum. `mem.replace` into such a place is unsupported. So do `vector.push` and `xs[i] := e;` with an older vector.
- `fail` raises a box of an arena made after its `attempt` began, or of one
  made in this function if no `attempt` in it handles the failure.
- The box comes from a function that owns the arena or was given it, as `f`
  in `let f := build p`.
- The arena is that of a scope whose provider a call made, as in
  `with (alloc (mk ())) (…)`, or a field of a record that has no other field
  to keep one.
- `vector.empty_in (arena n) ()` takes an arena that ends with the call.
- A call gives a type parameter one type, and a parameter that stands for `box`
  one region. So `pick old new` for `pick : f a -> f a -> f a` gives a box of the
  arena that ends first, see [higher kinds](declarations.md#higher-kinds).

## What is sure

A type may only tell that a value may keep an arena. Before the checker answers
unsupported `region`, it looks for a part that surely does, and then the program is
rejected:

- A component of a tuple, a field of a record or the payload of a constructor. So
  `hold (xs := vector.empty_in s (),)` needs `s`, although the type `hold` has no place
  for a region. A local keeps what the type of its value notes.
- What the last write put into a local, as `vector.push`, `cell.set` or `x := e;`. The
  write stands in the same run of steps as the use, not in an arm or a clause value, and
  no step in between names the local. A cell may change through another loan, so each
  use of one before that write has to be a write as well.
- What a call of a declared function requests. If each clause ends with a `box`, a
  constructor with a slot of its own or a call of such a function, the scope around the
  call serves the result, as in
  [MEM.ALLOC.580](../.x/tests/ownership/allocation/trees.lyr). If its one clause leaves
  such storage in an input, the argument keeps it, as in
  [MEM.ALLOC.150](../.x/tests/ownership/allocation/vector_regions.lyr). A function with
  a scope of its own tells neither.

A place gives up what it holds with the next write, or where it moves. That comes too late
once the arena has ended. So a later use of the place matters only up to the end of the
scope that binds the arena, see
[MEM.ALLOC.220](../.x/tests/ownership/allocation/vector_fields.lyr). That holds as long
as the scope only lends the arena to `alloc` or to a new vector, since it could move on
otherwise.

A letter in the row of a callback stands for any effects. If a local arena serves the call,
the callback may request a box there and put it into an older cell that it captured. So
such a scope is rejected, also if this very caller passes a callback that does not, by
rule 8 of [handlers by clauses](../.x/spec/28-computation.md#handlers-by-clauses). See
[MEM.ALLOC.147](../.x/tests/ownership/allocation/escapes.lyr) and
[an attack](../../tests/soundness/ownership/letter_served_by_arena.lyr).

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
or [a mask changes on every visit](../../tests/soundness/ownership/arenas_turn_bits_limit.lyr).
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

## What is unsupported

Where a type does not say which region holds the storage, the use is
unsupported `region`, also in some correct programs:

- A scope of an unnamed arena gives any other value than a number, a truth
  value, a text or unit, unless its body requests nothing or a
  [part of the value](#what-is-sure) surely lies in the arena.
- A sequence or an arm gives a value that may keep the arena of one of its names,
  as `(let p := arena 1; build p)` does, where `build` may give a box of another
  provider.
- A write moves the box into an older cell that a later expression names
  again before the arena ends. That one may move the cell or overwrite the box.
- A write moves the box into an older cell of which something else keeps a loan. A write
  through that may take the box out in time.
- A call gives a box that may lie in the arena or not: it takes several
  providers, gives back a box that it was given, requests from the scope
  around it, or gives a result, an option or a sum of a box.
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
- `cell.replace` gives a box or a vector back. It may lie in any arena that serves the
  cell or the new contents.
- A call that may write, in a scope of a local arena or with a value that
  keeps one, may store a box in an older cell that it is lent or, unless it
  is a declared function, in one that it captured. So may an `await`. A
  counter in a cell that a local function keeps is refused in this way too.
- The older cell of such a call or of a write may stand anywhere in the type of a local:
  behind a loan [in a pair](../../tests/soundness/ownership/cell_stored_through_pair.lyr),
  or behind a [counted handle](../../tests/soundness/ownership/cell_stored_through_clone.lyr)
  that has clones. Nothing tells the end of such a place, so it counts as older. What the
  local owns ends with it, and nobody here can look into a value of a type parameter. For
  a guard the loans tell its places, see [mutexes](mutexes.md#operations).
- A callback whose row names both `alloc` and `state` may request and write. One whose
  effects a letter names is [rejected](#what-is-sure).
- A function that such a call takes may write, too, once the call has run it. It counts
  if it may have captured an older cell or vector and may get storage from the call. That
  is so where the arena serves the call, or where an input of the function has room for a
  box, a vector or a function, or its result leads to a cell. A declared function
  captured nothing, and a clause value captured what it names. What a name or a future
  captured is not known.
- The provider around a [scope of tasks](rules.md) serves the tasks, so what
  one stores and what an `await` of one gives count as storage of that arena.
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
- An arena, or a value that keeps one, goes into an older cell or vector.
- A match binds a new arena and its arms request storage and give it on. No
  chapter says when such an arena ends. The evaluator ends it with the match.
- A task that nobody awaits may use an arena that ends in the body of its scope,
  as in this program. The scope may run it after the body. So may a task that is
  forked in an `attempt` inside the scope, since a failure may drop it.

```lyren full
let main :=
  | () -> with scope (
    let p := arena 1;
    let _ := fork (
      future (
        with (alloc p) (
          let b := box 1;
          3
        )
      )
    );
    3
  )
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
