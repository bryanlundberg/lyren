# Fold and slice consumers

Pass the left fold of the source as an ordinary function. A new collection can
reuse these consumers as soon as it supplies that fold. No intermediate list
is needed.

```text
let env.std.iter.(filtering, mapping)
let env.std.list.(cons, fold, nil)

let keep : ref u32 -> bool := | x -> x + 0 < 5
let twice : u32 -> u32 := | x -> 2 * x
let append : u32 -> u32 -> u32 := | acc x -> 10 * acc + x

let main :=
  | () ->
    cons (u32 1, cons (u32 8, cons (u32 2, nil)))
      |> fold (filtering keep (mapping twice append)) 0
```

The outer step sees each input first. Only 1 and 2 reach twice. The accumulator
visits 0, 2 and 24. The [executable example](../../../tests/next/iter/steps.lyr)
logs each call to twice. A rejected item skips the inner step. Traversal continues.

Use `items |> reduce_with fold join` when no initial value makes sense.
For 10, 3 and 2 with subtraction the result is `some 5`. The empty case
returns `none`. A single item goes straight into `some`.

With a key order, `min_by fold order` keeps the earliest minimum and
`max_by fold order` the latest maximum. The [tie test](../../../tests/next/iter/ties.lyr)
distinguishes records by serial number. For a pair, `ordered order x y` keeps
both values. `equivalent order x y` compares their keys.

The [laws](../../.x/spec/46-library-laws.md#fold-consumers) specify when a
consumer can use [monoids](algebra.md). The current implementation takes an
explicit fold and does not require a pull iterator or automatic instance search.

## Collecting into a vec

Use `collect part` for the current allocation provider or
`collect_in room part` for an explicit provider. A slice has an exact
length, so one `vec.append` reserves the whole buffer before copying.
An empty slice requests nothing. Items must be copyable. The
[slice example](../../../tests/next/vecs/storage/collected.lyr) collects
three items with just three slots and retries after a refused request.

For an explicit left fold, use `items |> collect_with fold` or
`items |> collect_with_in room fold`. The fold owns traversal and supplies
each item by value. The accumulator grows on demand. For example,
[three items](../../../tests/next/vecs/storage/folded.lyr) require seven
arena slots across buffers of one, two and four slots. A refused insertion
raises `fail oom` in the step, so the fold unwinds before the next item.
The private vec and any uninserted item are dropped on failure.
