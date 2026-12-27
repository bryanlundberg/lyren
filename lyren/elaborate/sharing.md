# Shared owners at a task boundary

The [checker](sharing.lyr) recognizes `rc t`, `arc t`, `mutex t`, `rw_lock t`,
`guard t` and `read_guard t` as types of one argument. Each handle moves, even
when `t` copies. A declaration or import that gives the name another meaning
still wins. See [chapter 21](../.x/spec/21-resources.md#sharing-and-asynchronous-work).

## Transfer

`fork` may move the work to another worker. A local future may retain an `rc`.
Forking that same future is an ownership error, including when the future has
a name. A task's result has to cross back too. The [walk](crossing.lyr) looks
through records, products, payloads, loans and captures. It asks separately
whether a worker can take a value (send) or share it (sync).

| Type | Take | Share |
| --- | --- | --- |
| `rc t`, `guard t`, `read_guard t` | Never | Never |
| `arc t` | send and sync of `t` | send and sync of `t` |
| `mutex t` | send of `t` | send of `t` |
| `rw_lock t` | send of `t` | send and sync of `t` |

For example, a mutex grants exclusive access, so an `arc (mutex (cell u32))`
can cross. An `arc (rw_lock (cell u32))` could let two readers change the
same cell and stays local. In a function that sends an `arc (mutex a)` the
caller must establish send of `a`. Substituting `cell u32` works and `rc u32`
fails.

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

[Mutexes](mutexes.md) already support try_lock and whole-value writes in
the evaluator. Counted owner construction, cloning, weak upgrades, release
of the last owner, reader-writer lock acquisition and recovery remain open.
A check of an atomic counter alone cannot establish when it is safe to
destroy the payload or free the control block.
