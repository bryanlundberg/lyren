# Shared owners at a task boundary

The [checker](sharing.lyr) recognizes `rc t`, `arc t`, `mutex t`, `rw_lock t`,
`guard t` and `read_guard t` as types of one argument. Each handle moves, even
when `t` copies. A declaration or import that gives the name another meaning
still wins. See [chapter 21](../.x/spec/21-resources.md#sharing-and-asynchronous-work).

## Strong and weak handles

`rc.new x` and `arc.new x` take ownership of `x` and request one slot from the
current provider. Their row includes `alloc, fail oom`. A failed request
drops the input. The [three count operations](counted_words.lyr) borrow
one handle, change its count state and may fail with `out_of_range`.

| Operation | Input | Result |
| --- | --- | --- |
| `clone` | Strong or weak | A new handle of the same family and strength |
| `downgrade` | Strong | Weak |
| `upgrade` | Weak | `some` with a fresh strong handle, or `none` |

The checker infers the weak type. Both kinds move and carry the storage
region of the same control block. Both obey the family's transfer rule.
The checker refuses an escape from a temporary arena even for a weak
handle. Construction requires a payload free of loans and linear duties.

A function may count a value of its type parameter, as in
`let counted : t -> rc t / alloc, fail oom := | x -> rc.new x`. Then each use of it may
let `t` stand for no type with [a loan](../../tests/soundness/ownership/counted_letter_lends.lyr)
or [a lock](../../tests/soundness/ownership/counted_letter_locks.lyr) in it.

The [evaluator](../interpret/counts.lyr) clears the payload and drops it
when the strong count reaches zero. It releases the slot when both counts
are zero. In [MEM.SHARE.054](../.x/tests/ownership/sharing/counts.lyr),
`close` drops the last strong handle and destroys `token`. The weak handle
outlives that call. Its release in `main` destroys the `rc` block. The trace
reads `drops close,main destroys token,rc`.

The evaluator schedules one worker. An upgrade cannot suspend between the
zero test and the increment. The [fork and cancellation
cases](../.x/tests/ownership/sharing/counts.lyr) exercise ownership at task
boundaries. They do not test simultaneous access on different processors.

The [native generator](../generate/counts.md#workers) can share counts for
direct `arc` captures, including a box or another `arc` holding plain data.
MEM.SHARE.104 checks
that the parent sees the child's release. The [worker
program](../../tests/compiler/program/shared_counts.lyr) also puts an
upgrade and the last release in separate tasks.

## Payload destruction

For `arc.new (token 7)` and `rc.new (token 7)` the
[cleanup planner](owned_locals.lyr) marks the direct construction. The
[checker](destructors.lyr) verifies the prelude operation and the registered
receiver in its defining module. The block takes that receiver even when
its request for storage fails. Otherwise the last strong release runs
`drop` once, before the remaining fields end. A weak handle keeps only
the control block alive.

The checker accepts a pure destructor or one that logs. It charges `log`
at construction because the provider can refuse the block. After that,
any strong owner can be the last. A function that takes such an owner
needs the effect even for a wildcard input, an owned record field or an
owner it forwards. The checker follows call results, including clones
and upgrades, and charges a consuming capture to the future or closure.
Borrowing the handle or keeping a weak handle adds no release effect.

The [cleanup cases](../.x/tests/ownership/sharing/cleanup.lyr) cover the
last clone, provider refusal, unwinding, owned fields, a fork, cancellation
and missing effects. See [native workers](../generate/counts.md#workers)
for which of these tasks can leave the caller.

## Borrowing the payload

`rc.view` has type `ref {r} (rc a) -> ref {r} a`. For `arc.view` the
input is `ref {r} (arc a)`. The result borrows the payload through that
strong handle. A view leaves both counts unchanged. Upgrade a weak
handle first and take the view in the `some` arm.

The [view cases](../.x/tests/ownership/sharing/views.lyr) follow the
loan through a second handle, a mutex guard and a child task. In
MEM.SHARE.086 the parent lends an atomic cell to its child. It can
drop the owner after `p.await`. Moving that drop before the await
is an ownership error in MEM.SHARE.099.

The view preserves the payload type, including refinements. In
MEM.SHARE.087 a child writes 8 through an `arc` holding an atomic
cell of numbers below 9. Its parent reads 8 through another handle.
The same store of 9 is a type error in MEM.SHARE.102. MEM.SHARE.088
checks an update through a mutex whose two numbers must sum to eight.

## Transfer

`fork` may move the work to another worker. A local future may retain an `rc`.
Forking that same future is an ownership error, including when the future has
a name. A task's result has to cross back too. The [walk](crossing.lyr) looks
through records, products, payloads, loans and captures. It asks separately
whether a worker can take a value (send) or share it (sync).

A body that reads only a field or an element which copies captures that part alone.
So a task may take `r.n` where `r.c` is a `ref (cell u32)`, and `r.c` itself is
refused like the cell. Every other use of `r` in the body keeps its own answer. See
[task_part_hides_use](../../tests/soundness/ownership/task_part_hides_use.lyr).

| Type | Take | Share |
| --- | --- | --- |
| `rc t`, `guard t`, `read_guard t` | Never | Never |
| `ptr t`, `ptr_mut t` | Never | Never |
| `slice t` | sync of `t` | sync of `t` |
| `mut (slice t)` | send of `t` | sync of `t` |
| `arc t` | send and sync of `t` | send and sync of `t` |
| `mutex t` | send of `t` | send of `t` |
| `rw_lock t` | send of `t` | send and sync of `t` |
| A record, also one with a [layout](layouts.md#explicit-layouts) of its own | send of each field | sync of each field |

For example, a mutex grants exclusive access, so an `arc (mutex (cell u32))`
can cross. An `arc (rw_lock (cell u32))` could let two readers change the
same cell and stays local. In a function that sends an `arc (mutex a)` the
caller must establish send of `a`. Substituting `cell u32` works and `rc u32`
fails.

A `slice t` is a shared loan like `ref t`, so a task that takes one still shares the
elements. Two tasks with one `slice (cell u32)` could write one cell at once, as in
EFF.TASK.043, also when an option holds the slice (EFF.TASK.044). Numbers can cross in
one (EFF.TASK.045). A `mut (slice t)` lends its elements to one task alone, like a
`mut` of the array (EFF.TASK.046).

Each kind of type has a row in `passage_of` or in `sent_parts_of`. One without a row
crosses nowhere and is reported as `unsupported sync`. The walk used to let such a type
pass, and so did a slice of cells, a raw pointer and a packed record that lends a cell
(EFF.TASK.047).

A raw pointer says nothing about who else reaches its place, and it copies. Two tasks
with one pointer could write at once, as in MEM.SHARE.257. So it stays with its worker,
also inside of an option or an `arc`. `with unsafe` permits the access and does not
change that. A task can take a pointer to a place of its own, as in MEM.SHARE.258, and
a future that stays on that worker may hold one. When a second future captures the
first, it takes the same pointer with it. Forking the second is rejected (MEM.SHARE.260),
while awaiting both locally is allowed (MEM.SHARE.261).

`join` and `race` make one future of several, and the arms of a match give one of
several. The result holds the captures of each, so one pointer or `rc` among them keeps
it on its worker, whatever the order (MEM.SHARE.263-267). It still runs locally
(MEM.SHARE.268-269), and without such a capture it can cross (MEM.SHARE.270).

The same holds where futures meet inside of a type: in the options, tuples or results
that arms give, in the arguments of a generic function, and in a cell and what is set
there (MEM.SHARE.271-276). Unification then writes the stricter answer into both types.
Each use of a function has futures of its own in its result, so what one call meets says
nothing about the next one (MEM.SHARE.278). A function that also takes a future may give
that one, as `second (future ())` or a local name of a generic function does. Its result
stays with its inputs, and what one call meets counts for all (MEM.SHARE.280-282).

### Functions

A verdict of `rejected` needs a proof that this very value reaches a task. The checker has
one where a task captures the function itself, or where the function is the argument for
an input that goes for sure. Often it only knows that something goes that the declaration
made, as a closure over one of its inputs or a part of a tuple. Then nothing tells the
inputs apart, and the verdict is `unsupported sync`. So a walk that is too coarse never
turns a right program into a wrong one.

The type of a function does not show what it captured or what a prefix was given. So a
function may cross only where the checker knows that it may, and
[kept_answers.lyr](kept_answers.lyr) keeps that beside the arrow. An arrow starts
without an answer, and a `fork` of a function without one is `unsupported sync`. Few
places give an answer:

- A clause value tells what it captured. A declared function and an operation of the
  prelude keep nothing.
- An input may cross, since the callers answer for it once the function sends it.
- Another name, a written type and several arms take the worst answer of what goes
  there.
- What a call gives takes the worst answer of the callee and of all arguments, in each
  part and in each future. The body may drop an argument, but its type does not say so.
  So `add r` for an `rc`, a `slice (cell u32)` or a `ptr u32` stays, and for a `box u32`
  it can cross ([EFF.TASK.852](../.x/tests/effects/tasks/forks.lyr)).
- A function in a field of a record, in a payload of a sum or behind `new` never tells,
  since the declaration does not show what a value holds there. Where a type parameter
  stands for the function, the argument of the type tells.

One call says nothing of another one (EFF.TASK.851), and what a function meets in an
array, in two arms or in the arguments of a generic function says nothing of it
elsewhere. So an unknown takes arrows of its own for the functions that it stands for,
and so does the result of a call.

Two uses of one value have arrows of their own, also inside of an array, an option, a
result, a box, a tuple or a declared type. A copy of an input or of a place has a link from
the first arrow. Whoever asks what an arrow holds gets the worst answer of the arrow and
of all its copies from `captures_of`, since a call may have written through one of them.
[kept_answers.lyr](kept_answers.lyr) alone reads the notes.

A function that read a `mut` place holds the place. Its answer goes along with that of the
place, also after a write through a pointer from before, which
[chapter 23](../.x/spec/23-provenance.md) forbids while the function lives. A future has no
arrow, so a named one keeps the answer that it had. A body that runs later may also run
again. If it starts a task and lends such a place behind a read, the next run may send
what this one wrote, so that is `unsupported sync`. In a straight line a write behind the
end of the task is fine. The task takes only the part that the path copies.
Each function in a mutable place keeps the send state it had before this use.
A later assignment can then give the place another function (EFF.TASK.874).

Two records of a declared type with a parameter have to agree both ways, since the
parameter may stand behind a loan in it. So a record with a function that meets another
one in a call or in two arms may be `unsupported sync` although nothing is wrong with it.

A callee may put another function into a place that it is lent. The end of the call
then tells the worst answer of what the body writes there and of what all arguments
keep. Only the call of a declared function by its name can tell that. After any other
one, if the place went into a prefix, or if the call gives something that leads to a place
of functions, nobody can tell. The same holds for two places of functions whose types
have to agree both ways, since they may be one place.

A declared function that is a value, or that another call takes, has a type of its own
there if a function is in it. So neither the order of the declarations nor another use
decides what a call of it may do.

A function may send its input to a task. Then each argument has to cross, also as a part
of a tuple. The verdict stands at the name of that function. An argument leaves a
link from the input to where it came from, since a function of a recursive group may
turn out to send it later. Which input goes with a function or a future that was made
here is not told apart, so all go perhaps that were captured, passed on or named. An
input that only runs here stays free. The attacks named `task_` in
[tests/soundness/ownership](../../tests/soundness/ownership) show both sides.

A function that sends its input may itself go where a type parameter stands for that
input, as `start` does in `apply start calm` for
`apply : (a -> b / async) -> a -> b / async`. But it is `unsupported sync` as the
argument for a written type like `(() -> u32) -> u32`, or in a field with one. Such a
type does not say that the input is sent, so whoever calls the function there would not
know what has to cross. So the same call is refused for
`apply : ((() -> a) -> a / async) -> (() -> a) -> a / async`, although nothing is wrong
with it. A type that says so could lift this.

This has to be cheap, since a library calls functions with functions all the time. A
declared function that is checked, with no recursive group open around the call, has
told what becomes of its inputs. A call of it by its name makes no type for a function
that it takes and leaves no link. An argument may be the first to use a function whose
check is still running. From there on the call leaves links again.
[slots.lyr](slots.lyr) uses the arrow of the input itself while it checks the argument.
For [walks.lyr](../../tests/next/sorted_maps/walks.lyr) with its imports, the
checker uses 473 more records for these rules. That leaves 3,920 below the
[limit](limits.md).

A written `future t` does not tell what it keeps. So it never crosses, whatever a call
gives for it, and each call that takes one may still await it here.

### What a use leaves behind

These rules keep some words in the [arena](arena.lyr) and notes on the arrows of a type. A
word that outlives the use that it is about decides about an unrelated one. So whatever
writes a word also puts it back, and each has its resting value, zero, between two
declarations. The check of a declaration may begin in the middle of an argument.
`start_links` then empties five of the words, and `end_links` puts them back.

| Word | Written by | Put back by |
| --- | --- | --- |
| `crossing_turned` | `inputs_agree` | itself, behind the comparison |
| `crossing_within` | `proven_use` | itself, behind the use |
| `crossing_head` | `use_of_head`, `claim_name` | `end_claims` and `apply_candidate` empty it, `end_links` |
| `crossing_known` | `apply_operation` | `start_holding`, at once |
| `crossing_slot` | `open_slots` | `close_slots`, `end_links` |
| `crossing_made` | `made_here` | `end_links` |
| `crossing_follows` | `follow_links_sent`, `walk_links` | `walk_links`, also after a verdict |
| `crossing_taken` | `own_values`, `own_snapshot`, `takes_values` | itself |
| `crossing_lends` | `claim_place`, `fits_lent` | `end_claims`, `fits_lent`, `end_links` |
| `crossing_part` | `focus_read` | `focus_off`, after the receiver |
| `calls_held_so` | `start_holding`, `hold_answer`, `bring_answer`, `construct` | `close_input`, `apply_candidate`, `construct`, `end_links` |

`crossing_links` is the exception. It has the links of the whole unit, since a member of a
recursive group may send its input later. Only `elaborate_reset` empties it.
[resting.lyr](../../tests/compiler/judgments/resting.lyr) looks at all the others behind
each declaration. `crossing_open`, `crossing_count` and `crossing_changed` are of the
[bodies that run later](crossing.lyr), which put them back at their end.

The checker keeps the capture and send states of an arrow above the low bit of the
[vec walk](vecs.lyr) byte for its type. [Each new record](types.lyr) starts with a
clear byte, even at a place that a temporary type gave back. The settling filter
uses that space for more records, so it leaves the byte alone.
The arrow itself needs the bits of its first
word for arena ownership, input usage and overlapping calls. A use may not
write them on the type of a checked declaration. Either the arrow is a slot, whose states
`close_slots` puts back, or the use has a copy from `apart_inside`. A copy takes a link from
its arrow where that one may still turn out to be sent, see `may_send_later`. An arrow that
is copied without one loses the answer.

## Suspension

An effect that may suspend checks the live bindings of the current body.
Dropping a guard in only one arm leaves it live on the other path.
Moving it to another name keeps it live too. A loan of the guard also
requires the guard to survive until the last use of that loan.
In `both g later.await` the first argument has moved out of `g`, but the
callee has yet to take it. The [pending counts](duties.lyr) keep that guard
until the call, as they do for earlier components of a product. Only the
linear count matters on failure. Capturing an owned guard in a function
or future remains unsupported.

## Checking the boundary

Run `lyr check --dialect full` on the source of a [worker
case](../.x/tests/ownership/sharing/workers.lyr) or a [transfer
case](../.x/tests/ownership/sharing/transfers.lyr). MEM.SHARE.040 fails
at the await in the second argument. MEM.SHARE.045 moves a reader guard,
drops it and can wait. These cases start with typed parameters. They make
no execution claim.

## Not yet

Handles inside captured containers and deeper payload ownership still keep
native tasks local.
[Local joins and races](../generate/turns.md#children-that-pause)
can take futures that own handles, including [some nested results](../.x/tests/ownership/sharing/contents.lyr).
Views require a local place, including an input or a projection.
A view of a temporary such as `rc.view (rc.clone x)` is unsupported.
Transferring a deferred destructor from a local into a block,
effects beyond `log` and inferring
a release effect from an abstract type parameter remain open.
[Mutexes](mutexes.md) support `try_lock`, `lock`, whole-value writes and
[recovery](mutexes.md#recovery) with a declared check on a copy.
[Native workers](../generate/counts.md#shared-mutexes) can share plain
payloads. [Reader-writer locks](mutexes.md#reader-writer-locks) allow
several workers to read together and one worker at a time to write.
