# Rows of function types

The dependent checker reads the [effects of a function type](../../.x/spec/28-computation.md#rows)
and compares them by conversion. A row counts as a set, so its order and a repeated
entry make no other type:

```lyren
let env.core.effect.(log)
let env.core.num.(u32)
let env.core.proof.(refl)

let same : (u32 -> u32 / (log, io)) = (u32 -> u32 / (io, log, io)) := refl
```

A wider row is another type. `refl` for `(u32 -> u32) = (u32 -> u32 / log)` is E38, as
the cases [EFF.KERNEL.001 to 006 and 009 to 018](../../.x/tests/effects/kernel/conversion.lyr) show.
[rows.lyr](rows.lyr) has what the kernel needs, [written_rows.lyr](written_rows.lyr)
reads and types the rows of a source, and [display_rows.lyr](display_rows.lyr) prints them.

## What the grammar reads

The result of an arrow, also behind `∀`, can end in a row. It belongs to the last arrow.

```text
codomain = expr ["/" row]
row      = effect | "(" [effect ("," effect)*] ")"
effect   = "fail" atom | word ["." word]
```

- The words are `log`, `io`, `alloc`, `async`, `sync`, `unsafe`, `diverge`, `process`,
  `clock`, `random`, `net`, `fs.read` and `fs.write`. Any other one is E32 at its name:
  an effect that a unit declares, a letter for further effects and the `state` of a
  region. A declaration of the unit hides none of them, since no value is an effect.
- `()` is the empty row, so `a -> b / ()` is `a -> b`.
- Several effects need parentheses, also at the end of a signature.

## What a row means here

- **Conversion.** Two rows are one if each entry of either has its like in the other one.
  Two failures are alike if the types that they carry convert. A substitution can make
  two entries one: `fail a, fail bool` is `fail bool` at `a := bool`.
- **No calls.** A call that asks for effects is no term, whatever its result. Otherwise
  `f 3 = f 3` would hold by `refl` for two calls that a program can tell apart. Such a
  call is E38 at its function, with the row in the message. So a variable, a component
  or a transport can have a function type with a row, and no clause can.
- **No inclusion.** Chapter 28 lets a pure function stand where effects are allowed.
  This checker does not, like its [universes](README.md#checking-rules), of which none
  contains a smaller one. It reports E38 or E37 for a pure clause there.
- **Function types alone.** Nothing else holds a row, and so neither does a pair type,
  although it has a binder too.
- **Universe.** A function type lives in the maximum of the levels of its input, its
  result and the types that its failures carry. So `u32 -> u32 / fail (type 0)` is in
  `type 1`.
- **Positivity.** A sum can hold a function with a row. No row and no result in front of
  one can name the sum itself (E58).
- **Paths.** A function with a row moves along a path as a whole. The transport and the
  composition stay as they are, since computing them would call the function.
- **Implicit inputs.** After the input and result of a callback, the checker
  can read an implicit parameter from the type carried by `fail`. The two
  rows must each have one distinct failure type. Convertible copies count
  once and the order of the effects does not matter. The whole argument
  must still fit the expected type, including every other effect.

For example, a function expecting `nat -> nat / fail a` can infer `a`
from a callback of type `nat -> nat / fail (type 0)`. The
[examples](../../../tests/dependent/library/failures.lyr) also infer the
universe and look inside an arrow carried by `fail`. A
[second distinct failure](../../../tests/dependent/library/ambiguous_failure.lyr)
or a [local name that would escape](../../../tests/dependent/library/scoped_failure.lyr)
leaves the input undetermined (E36). An
[extra effect](../../../tests/dependent/library/wrong_failure.lyr)
gives an argument mismatch (E37).

## Damaged evidence

[cases.rows.lyr](tests/cases.rows.lyr) changes the codomain of f in
`| (f : u32 -> u32 / fail u32) -> f`, for the clause and its type alike. So only the
rule for rows can find the fault, as in the other
[mutations](../../../tests/compiler/evidence/mutations.md).

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0–3 | The row as it is or built anew, `log`, and a failure before `fs.write` | 0, K |
| 4 | A codomain with an empty row | 1, E38@4 and LF |
| 5–6 | The effects 0 and 15, which do not exist | 1, E38@4 and LF |
| 7 | `log` with a type | 1, E38@4 and LF |
| 8–9 | A failure without a type, or with a number for one | 1, E38@4 and LF |
| 10 | A pair instead of an entry | 1, E38@4 and LF |
| 11 | A number for the result | 1, E38@4 and LF |
| 12 | An input whose type is a codomain with a row | 1, E38@4 and LF |
| 13 | The clause `| x -> f x` for f, where f logs | 1, E38@4 and LF |
| 14 | The same clause where f has no row | 0, K |
| 15 | An input that is a pair of two numbers | 0, K |
| 16 | An input that is a pair whose second component has a row | 1, E38@4 and LF |
| 17 | `log` as a level with its number, which is no numeral | 1, E38@4 and LF |
| 18 | A clause for `(a : type 0)` that gives `u32 -> u32 / fail a` | 0, K |
| 19–20 | The same clause with `a @ 0` and `a @ 1` in it and in its type | 1, E38@4 and LF |

Without the premise that it is about, each of 4 to 11, 13, 16, 17, 19 and 20 gives K. No rule
derives a type for the codomain of 12.
