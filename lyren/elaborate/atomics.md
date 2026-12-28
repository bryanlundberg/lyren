# Rules of atomic cells

What the [checker](README.md) asks of `atomic t` and its operations, after
[chapter 22](../.x/spec/22-memory.md#operations).
[MEM.ATOMIC](../.x/tests/ownership/atomics/orders.lyr) shows the rules.

```lyren
let env.core.mem.(ref)
let env.core.num.(u16)
let env.core.sync.(acquire, atomic, release)

let publish : ref (atomic u16) -> u16 -> () / sync :=
  | a n -> atomic.store a n release

let main : () -> u16 / sync :=
  | () -> (
    let c := atomic.new 1;
    publish c 65535;
    atomic.load c acquire
  )
```

The program gives 65535. The checker proves nothing about races, and the
[evaluator](../interpret/README.md) runs one thread, so neither says what an
order means between threads.

## Cells

- `atomic t` is a cell of an integer type `t` of 8, 16, 32 or 64 bits, signed or
  not, or of a [state](#states). Any other `t` is `unsupported type`, since the chapter
  leaves it to the target or asks for a certified lowering, as for a pointer.
- `atomic.new e` makes a cell and has no effect, since no other thread sees a
  new one. Only section 9.8 of the design book gives this name.
- The numeral of `atomic.new 0` takes its type from another use, as in
  `let c : atomic u32 := atomic.new 0` or from a later store. Without one full
  Lyren keeps an exact integer, which no cell holds, so it is
  `unsupported expression`, as any numeral without a width that needs one.
- A cell has one owner and never copies. An ordinary use of its number, as
  `a + 1`, is unsupported.
- Every thread shares a top-level value. No chapter says yet that an atomic cell
  may be one, so that is unsupported `sync`. The checker does not look into the
  fields of a record or into a future there, for a `cell` as well.
- Chapter 22 rejects foreign sharing that nothing has verified. A
  [C signature](declarations.md) with `ptr (atomic u32)` still checks, and
  only the generator stops at it.

## Operations

| Operation | Type before the order | Orders |
| --- | --- | --- |
| `atomic.load` | `ref (atomic t) -> t` | `relaxed`, `acquire`, `seq_cst` |
| `atomic.store` | `ref (atomic t) -> t -> ()` | `relaxed`, `release`, `seq_cst` |
| `atomic.swap` | `ref (atomic t) -> t -> t` | all five |
| `atomic.fetch_add`, `fetch_sub`, `fetch_and`, `fetch_or`, `fetch_xor`, `fetch_min`, `fetch_max` | `ref (atomic t) -> t -> t` | all five |
| `atomic.fence` | `()` is what it gives | `acquire`, `release`, `acq_rel`, `seq_cst` |
| `atomic.compare_exchange`, `compare_exchange_weak` | `ref (atomic t) -> t -> t -> result t t` | see below |

- A shared loan is enough, and an exclusive one is reborrowed. The loan lasts
  until the operands have run, as in any call.
- A swap and a fetch give the number that the cell held before. A sum and a
  difference wrap at the width of the cell, and `fetch_min` and `fetch_max`
  order its numbers by their sign.
- Every operation has the effect `sync`, whatever its order and also on a local
  cell, so neither a guard nor a pure signature admits one. `state` does not
  stand for it.
- The order is the last argument and stands there by its name. An order that the
  operation may not have is a type error at it, and so is a number, a text, a
  truth value or unit. That a load cannot release is law R084.
- A comparison takes the order of success and then that of failure. Failure may be
  `relaxed` after any order, `acquire` after `acquire`, `acq_rel` and `seq_cst`,
  and `seq_cst` after `seq_cst` alone. Any other pair is a type error at the order
  of failure.
- A comparison gives the number that the cell held before, as `ok n` if it wrote the
  desired one and as `err n` if it wrote nothing.
- The chapter has no dispatch on an order at run time. An order under another
  name, one that a match gives and an operation without its order are
  `unsupported expression`.
- The names of the operations and of the orders are no prelude words, so a
  program may use them. A local or a declaration that takes the name of an order
  hides it.
- The [generator](../generate/README.md) keeps a cell as it keeps a `cell t` and runs
  each operation on one thread, so the order changes nothing there. A task with the
  effect `sync` stays on its worker, see [turns](../generate/turns.md#tasks-on-other-workers).
  Cells that several workers share are not lowered yet.

## States

`t` may be a sum whose constructors have no payload, if it has no type parameter:

```lyren
let env.core.bool.(bool, false, true)
let env.core.mem.(ref)
let env.core.proof.(refine)
let env.core.result.(err, ok)
let env.core.sync.(acq_rel, atomic, relaxed)

let phase := (
  | idle
  | running
  | done
)

let run := refine phase (| s -> true)
  (| old new -> ((old = idle) ∧ (new = running)) ∨ ((old = running) ∧ (new = done)))

let start : ref (atomic run) -> bool / sync :=
  | c -> match atomic.compare_exchange c idle running acq_rel relaxed with
    | ok _  -> true
    | err _ -> false
```

- Such a cell takes `load`, `store`, `swap` and the two comparisons. `fetch_add` and the
  other updates compute with a number, and a state is none, so they are `rejected type`.
- A comparison writes if the cell holds the same constructor as the expected state. This
  needs no `=` of the program, which has none for states outside of a condition.
- `done` for `running` is `rejected type` in `start`, by the [relation](transitions.md) of
  `run`. So is a store or a swap that no old state allows. One that only some old states
  allow is not proved, since nothing tells what it replaces.
- `atomic.new idle` makes an `atomic phase`. For an `atomic run` write the type, as in
  `let c : atomic run := atomic.new idle`.
- A sum with a payload stays `unsupported type`. Its values take more than one word, and no
  operation of a processor replaces them at once.

## Conditions that hold for every thread

`t` may be a [refinement](refinements.md) of such an integer or sum. Then each number that any
thread reads there meets its condition, whatever the orders are, as nobody can write
another one:

```lyren
let env.core.bool.(bool, false, true)
let env.core.effect.(diverge)
let env.core.mem.(ref)
let env.core.num.(u32)
let env.core.proof.(refine)
let env.core.result.(err, ok)
let env.core.sync.(acq_rel, atomic, relaxed)

let seats := refine u32 (| n -> n < 9)

let take : ref (atomic seats) -> bool / (sync, diverge) :=
  | c -> match atomic.load c relaxed with
    | n when n < 8 -> (
      match atomic.compare_exchange_weak c n (n + 1) acq_rel relaxed with
        | ok _  -> true
        | err _ -> take c
    )
    | _            -> false
```

- `atomic.new`, a store, a swap and the desired number of a comparison take a `seats`, so
  the prover has to show the condition there. The expected number may be any `u32`.
- `fetch_add` and the other updates take a `u32`. The prover has to show that the sum
  meets the condition for each old number that does. `fetch_and c 7` and `fetch_max c 8`
  do so here, and so does `fetch_min c 20`, which leaves the old number there.
  `fetch_add c 1` does not, also behind the guard `n < 8` on an earlier load,
  since another thread can write in between. The message says so.
- What an operation gives is a `seats`, so `xs[n]` needs no check for nine elements.
- A `ref (atomic seats)` is no `ref (atomic u32)`, whose holder could store 99.
- A second condition says which number may [follow another one](transitions.md). Only a
  comparison knows which number it replaces.
- The condition speaks of one cell. Nothing relates two cells or a cell and the data that
  it guards, and nothing says that a loop ends.
