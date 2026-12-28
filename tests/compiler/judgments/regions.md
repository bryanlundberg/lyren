# Values of an unknown storage region

The [judgment replay](README.md) pins these programs as unsupported `region`.
In each a box may outlive its arena, and the
[checker](../../../lyren/elaborate/regions.md) cannot tell. The accepted and
the rejected forms are MEM.ALLOC.025 to MEM.ALLOC.100 of the conformance
suite. The first cases are scopes of temporary arenas, as in the
[storage](../../../lyren/.x/tests/ownership/allocation/storage.lyr) cases.

In case region_inner the scope gives a box of the scope around it. In case
region_discard the box is dropped where its arena ends, and no chapter orders
the two. Both are unsupported, never a rejection.

Six neighbours are rejected, since [something](../../../lyren/elaborate/regions.md#what-is-sure)
tells the arena. In case region_call the callee has one clause, which ends with the box.
In case region_callback a letter stands for what the callback does. In cases
region_sum and region_record the value that a write moves has the box as its part. In
case region_second another arena serves something in between, and region_later has a
function below its use, whose own arena must not hide the one in question.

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
lie in the arena or not in cases region_two, region_older, region_given,
region_nested and region_result, and so may the one that the function of
region_arms gives. In case region_passed a call returns the arena that it was given, and
in cases region_hidden and region_initial no type shows that a call makes one.
In case region_task nobody awaits a task that uses an arena of its scope's
body, and in case region_forked a failure may leave a task to the scope before
a box moves that the task uses. In cases region_joined, region_raced and
region_failed an inner scope drops a task of the scope around it, and a handle
moves that the task uses.

region_made, region_consumed, region_replaced, region_counter and region_paired
are correct programs that the checker cannot tell from wrong ones. region_far
is one that it accepts, since the type of a box says that it fails with `oom`
alone, so the storage that another function raises is no matter there. In the second and the third the box leaves the older cell before the
arena ends, as the cell moves or another box takes its place.

In the next four a call runs a function in the scope of an arena, and the older place is
one that the function captured. In case region_exchanged a clause value names it, in case
region_relayed the clause value calls another one that does, and in case region_waiting
the function has the cell as its first input already. In case region_reached the function
gives the cell to the call. The [callbacks](../../../lyren/.x/tests/ownership/allocation/callbacks.lyr)
of the conformance suite are the accepted forms.

The last ten are correct, and each is close to a program that is rejected. In cases
region_cleared, region_alias, region_popped and region_rewritten the box leaves its place
before the arena ends, and in case region_moved the arena itself moves on, so it ends
later. In cases region_other and region_uncalled the write does not run
before the move. In case region_refilled the callee takes its box out again, in case
region_guarded this call does not store one, and in case region_scoped the callee has an
arena of its own.

More correct programs give a place a second name, and a write through one takes the box
out that went in through the other: region_through, region_through_call,
region_through_cell, region_renamed, region_tuple, region_matched, region_returned,
region_closed, region_part, region_element, region_named, region_doubled and
region_aliased. The checker asks its table of loans whether anyone keeps one.
