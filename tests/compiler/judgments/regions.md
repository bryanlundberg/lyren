# Values of an unknown storage region

The [judgment replay](README.md) pins these programs as unsupported `region`.
In each a box may outlive its arena, and the
[checker](../../../lyren/elaborate/regions.md) cannot tell. The accepted and
the rejected forms are MEM.ALLOC.025 to MEM.ALLOC.100 of the conformance
suite. The first cases are scopes of temporary arenas, as in the
[storage](../../../lyren/.x/tests/ownership/allocation/storage.lyr) cases.

In case region_call the scope gives the box that `make` returns, in case
region_callback one that a callback returns whose effects no type tells, and
in case region_inner a box of the scope around it. No type says which region
holds the storage. In case region_discard the box is dropped where its arena
ends, and no chapter orders the two. All four are unsupported, never a
rejection.

Four cases beside these are rejected, since the value that a write moves is built around
the new box: region_sum, region_record, region_second, where another arena serves
something in between, region_later, which has a function below its use, whose own
arena must not hide the one in question, and region_labelled, where a label is spelled
like the place. The suite also writes a program with 1000 writes before the one that
escapes, which must not use up the steps of the checker. See
[a write that surely escapes](../../../lyren/elaborate/regions.md#a-write-that-surely-escapes).
region_given is rejected as well, since `id` gives back the box of `p` whole and the
older cell takes it, see [what is rejected](../../../lyren/elaborate/regions.md#what-is-rejected).

Seven more cases, from region_write to region_match, leave by a write or by
the result of a call, as MEM.ALLOC.034 to MEM.ALLOC.055 of the
[escapes](../../../lyren/.x/tests/ownership/allocation/escapes.lyr) do. In
these a type hides the region: that of a helper that may store the box, of
a sum or a record, of a box that a function made or of a future. In
region_store the cell keeps a provider.

In the others a value holds the arena or the box, as in the
[owners](../../../lyren/.x/tests/ownership/allocation/owners.lyr) and the
[values](../../../lyren/.x/tests/ownership/allocation/values.lyr). A callee
may raise a box of its caller's arena in case region_raised, store one in an
older cell in cases region_lent and region_await, and give one in cases
region_applied, region_field and region_partial. The box that a call gives may
lie in the arena or not in cases region_two, region_older, region_nested and
region_result, and so may the one that the function of region_arms gives. In case region_passed a call returns the arena that it was given, and
in cases region_hidden and region_initial no type shows that a call makes one.
In case region_task nobody awaits a task that uses an arena of its scope's
body, and in case region_spawned a failure may leave a task to the scope before
a box moves that the task uses. In cases region_joined, region_raced and
region_failed an inner scope drops a task of the scope around it, and a handle
moves that the task uses.

region_consumed, region_replaced, region_counter and region_paired are correct
programs that the checker cannot tell from wrong ones. In the first two the box leaves
the older cell before the arena ends, as the cell moves or another box takes its place.
region_far is one that it accepts, since the type of a box says that it fails with
`oom` alone, so the storage that another function raises is no matter there. So is
region_made, whose callee never reads the provider that it is given, see
[inputs that a callee never reads](../../../lyren/elaborate/regions.md#inputs-that-a-callee-never-reads).

In the next four a call runs a function in the scope of an arena, and the older place is
one that the function captured. In case region_exchanged a clause value names it, in case
region_relayed the clause value calls another one that does, and in case region_waiting
the function has the cell as its first input already. In case region_reached the function
gives the cell to the call. The [callbacks](../../../lyren/.x/tests/ownership/allocation/callbacks.lyr)
of the conformance suite are the accepted forms.

All others are correct programs, which the evaluator runs to a value. None may be
rejected, and each is close to one that is.

- The box leaves its place before the arena ends: region_cleared, region_alias,
  region_popped, region_rewritten, region_unnamed, region_renewed.
- The write does not run before the move: region_other, region_uncalled, and
  region_unpushed, where it stands behind `&&`.
- Another write follows, although it stands before this one: in a delayed cleanup
  (region_reset_later), or in a call that has a loan of the place while its next argument
  runs (region_in_flight).
- The place has a second name, through which another write takes the box out: a loan in
  a local (region_renamed), in a tuple (region_tuple), in the binder of an arm
  (region_matched), from a call that gives its input back (region_returned), in a clause
  value (region_closed) or of the whole (region_part, region_element). In
  region_shadow an inner local has the same spelling.
- The box goes in through the loan and out through the local: region_through,
  region_through_call, region_through_cell.
- The callee has the second name (region_callee, region_named), or it gets one place twice
  (region_doubled, region_aliased, region_same_input). A clause value gets the place that
  it captured (region_lent_back, region_lent_in).
- The callee gives an older box back (region_other_box, region_family), takes its box out
  again (region_refilled), does not store one in this call (region_guarded) or has an
  arena of its own (region_scoped).
- A callback whose row names `alloc` keeps nothing (region_lettered).
- The local had a box of the short arena once, and its type still shows that: a `mut`
  local (region_renewed_local), a cell (region_renewed_cell) and one that a sequence
  gives (region_renewed_result). The new box may also come after the name of the cell: in
  the other argument of the call that takes the old one (region_renewed_in_flight), or
  after the clause value that will take it (region_renewed_captured).
- A local spelled as a word of the prelude (region_own_some) or as a constructor
  (region_own_constructor) drops the box.
