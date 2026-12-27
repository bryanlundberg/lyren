# Rules of mutexes

What the [checker](README.md) asks of `mutex a` and its guards, after
[chapter 21](../.x/spec/21-resources.md#counted-owners-and-synchronization).
[MEM.SHARE](../.x/tests/ownership/sharing/guards.lyr) shows the rules.

```lyren
let ledger :=
  refine (u32, u32) (| (free, used) -> (free + used = 8) ∧ (free < 9) ∧ (used < 9))

let take : ref (mutex ledger) -> bool / state :=
  | m -> match mutex.try_lock m with
    | ok held -> (
      let g            := mut held;
      let (free, used) := mutex.get g;
      match free with
        | n when 0 < n -> (
          let _ := mutex.write g (n - 1, used + 1);
          true
        )
        | _            -> false
    )
    | err _   -> false
```

Whoever locks the mutex finds two numbers that make eight, and has to leave two that do.
With `used` in the place of `used + 1` the write is `rejected type`. Nothing tests the
condition when the program runs.

## Operations

| Operation | Type |
| --- | --- |
| `mutex.new` | `a -> mutex a` |
| `mutex.try_lock` | `ref {r} (mutex a) -> result (guard a) lock_error / state r` |
| `mutex.get` | `ref (guard a) -> a / state r` |
| `mutex.write` | `mut (guard a) -> a -> a / state r` |

`write` gives the previous contents. `drop g` ends a guard early, and the end of its
scope does otherwise, also after a failure.

## Conditions

The condition is the [refinement](refinements.md) in the type of the contents. `new` and
each `write` take a whole value, so each needs a proof, as an argument does. So the
condition holds at every moment, and a guard may end anywhere: early, at the end of a
scope or by a failure. An update of several steps computes in locals and writes once.

A `ref (mutex ledger)` is no `ref (mutex (u32, u32))`, and neither are their guards, since
whoever has one could write any two numbers.

## Guards

- A guard has the loan of its mutex, so the mutex can neither end nor move before it.
  The mutex has to be in a place, and not a value that is made for the call.
- It never copies. No write and no `mem.swap` replaces it.
- No task, future or function value captures one, no type parameter stands for one, and
  no declared record or sum holds one. Their types would not show it.
- No name has a guard or a loan of one where its function waits. A guard
  that [an earlier argument](sharing.md#suspension) holds also prevents
  a wait, by `await` or by a call that may wait. A
  declaration that calls for a guard may not wait at all. Let a function of its own hold
  the lock, and wait in its caller.

A shared loan of a mutex goes to another task if its contents may.

## Not yet

- `mutex.lock`, which waits, operations on `rw_lock`, and the import `env.std.mutex`.
- A loan of the contents, which chapter 21 calls read. `mutex.get` copies them.
- Contents that do not copy, or that hold a loan or a function.
- The alternatives of `lock_error`. A program can match `err _` alone.
- Recovery by `repair`. A failure after a write poisons the mutex, and every later
  `try_lock` gives an error.
- Reentry that the types show. The run gives an error for it.
- Compiled programs. The [evaluator](../interpret/README.md) runs one thread, so no run
  shows two threads that compete.
