# Written numbers

A proof about a number that was read stays true after a write to its place. The place
itself gives another number then. [written.lyr](written.lyr) follows a local integer from
one write to the next, as [chapter 26](../.x/spec/26-destruction.md#evidence-across-mutation)
asks:

```lyren
let env.core.array.(array)
let env.core.mem.(mut, ref)
let env.core.num.(nat, u8)

let second :=
  | (xs : ref (array u8 4)) (k : nat) -> (
    let i := mut (nat 2);
    let old : nat := i;
    i := k;
    i := old;
    let now : nat := i;
    xs[now]
  )
```

The last index is 2, so no check stands there.

## What ends the knowledge

The filter knows the number for as long as the program reaches it by this name alone. An
operand of an arithmetic operator or a comparison, `let now := i;` and `i := e;` leave it
known. Any other use of the name may lend the number, so nothing is known from there on,
also behind a later write:

| Use | Example |
| --- | --- |
| A loan | `let r := mut i;` |
| An argument | `clear i`, `i \|> clear`, and an operand of a declared operator |
| A function or a future that names it | `\| () -> (i := 0;)` |
| A `loop` with the name in an arm | `loop n with \| 0 -> () \| k -> (i := 0; next (k - 1))` |
| A part of a tuple, also of one that is written | `(i, j) := (j, i);` |
| A step that `with` handles | what follows `let _ := with attempt;` |

A call that does not name the number cannot write it, and neither can one that waits. So
`.await` leaves it known.

## Where paths meet

Behind a `match` the number is that of the arm that ran. A proof has to hold for each arm,
as here for 0 and 3:

```lyren
let env.core.array.(array)
let env.core.bool.(bool, false, true)
let env.core.mem.(mut, ref)
let env.core.num.(nat, u8)

let select :=
  | (xs : ref (array u8 4)) (flag : bool) -> (
    let i := mut (nat 2);
    let _ := match flag with
      | true  -> (
        i := 0;
        ()
      )
      | false -> (
        i := 3;
        ()
      );
    let now : nat := i;
    xs[now]
  )
```

An arm keeps what a match inside of it told, and a match behind another one may keep its
number. So the prover follows a number through [several
matches](../prove/README.md#steps). If the right operand of `&&` or `||` writes the
number, nothing is known behind it.

## What another file tells

Where nothing is known by these rules, [observations.lyr](observations.lyr) looks at each
copy of a `nat` on its own, see [evidence across
mutation](updates.md#evidence-across-mutation). It goes back to the `mut` of the local in
the same sequence. So it knows both numbers behind `(i, j) := (j, i);`, and a third
number, for which this file has no room. It knows a number in a field too. A copy has its
number from one of the two files and never from both.

## What is missing

- An argument may be a loan, so `bounded i` for a local that changes gets some number and
  `let now := i; bounded now` the right one.
- The filter follows two numbers at once. A third one takes the place of the second.
