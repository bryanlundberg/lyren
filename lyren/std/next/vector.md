# Vectors of items

[Library modules of the next dialect](README.md)

`env.std.vector` works on a [vector](../../elaborate/vectors.md) in place: it searches
one, brings its items in order and throws some of them out. The operations of the
prelude, `vector.push`, `vector.append`, `vector.pop`, `vector.truncate`, `vector.len`,
`vector.view` and `vector.empty_in`, keep their names beside these once a program imports
the module.

```text
$ cat guests.lyr
let env.std.cmp.(by, texts, words)
let env.std.vector
let env.std.vector.(found, gap)

let r     := arena 100000

let guest := (
  name : string,
  age  : u32,
)

let main :=
  | () -> (
    let xs := mut (vector.empty_in r ());
    vector.push (guest (name := "Mio", age := 31)) xs;
    vector.push (guest (name := "Ada", age := 17)) xs;
    vector.push (guest (name := "Leo", age := 19)) xs;
    vector.push (guest (name := "Eve", age := 31)) xs;
    vector.retain (| (g : ref guest) -> 17 < g.age) xs;
    vector.sort by_name xs;
    vector.sort by_age  xs;
    log (vector.look named "in:" xs);
    match vector.search by_age (guest (name := "Kim", age := 25)) xs with
      | found n -> log "Kim is as old as the guest behind the first ${n}"
      | gap n   -> log "Kim belongs behind the first ${n}"
  )

let named : string -> ref guest -> string :=
  | line g -> "${line} ${g.name}"

let by_name := texts |> by (| (g : ref guest) -> string.view g.name)

let by_age  := words |> by (| (g : ref guest) -> g.age)
$ lyr exec guests.lyr
in: Leo Eve Mio
Kim belongs behind the first 1
value ()
```

| Function | Answer |
| --- | --- |
| `at n xs` | A loan of the item behind the first `n`, or `none` |
| `first xs`, `last xs` | A loan of the item at that end, or `none` |
| `look step start xs` | `start` with a loan of each item taken in by `step`, the first item first |
| `look_chunks n step start xs` | The same with slices of `n` items, the last of which has what is left |
| `look_runs same step start xs` | The same with a slice for each run of neighbors that are the same |
| `each act xs` | Runs `act` on a loan of each item |
| `position test xs` | The place of the first item that passes, or `none` |
| `any test xs`, `all test xs` | Whether some item passes, and whether none fails |
| `least order xs` | The place of the least item, the first one of several, or `none` |
| `is_sorted order xs` | Whether no item comes before its neighbor on the left |
| `bound test xs` | How many items pass, where those that do stand before those that do not |
| `search order x xs` | `found i` with the first place of an item equal to `x`, or `gap i` with the place where `x` belongs |

| Function | Change |
| --- | --- |
| `swap i j xs` | The items at `i` and `j` trade places |
| `reverse xs` | The last item is the first one |
| `rotate n xs` | The first `n` items go behind the others |
| `truncate n xs` | The first `n` items stay, and the last one goes first. This is the operation of the prelude |
| `retain test xs` | The items that pass stay |
| `dedup same xs` | Of neighbors that are the same, the first one stays |
| `grow n make xs` | Adds `n` items. `make i` gives the one that stands at `i` |
| `insert n x xs` | Puts `x` behind the first `n` items, or behind all of fewer, and gives `ok ()`. Without room it gives `err x` |
| `remove n xs` | Gives the item behind the first `n`, and the others move up |
| `swap_remove n xs` | Gives that item, and the last one takes its place |
| `split_off n ys xs` | The items of `ys` behind the first `n` go to the end of `xs` |
| `extend ys xs` | The same with all items of `ys` |
| `sort order xs` | The items stand from the first in the order to the last |
| `sort_unstable order xs` | The same, but items that the order finds equal may trade places |

- The vector is the last input, so `xs |> vector.sort order` reads as the call does. A
  function of the first table takes a loan, and one of the second table changes the
  vector of its caller, which has the effect `state` where the caller can see it.
- Only `grow`, `insert`, `split_off` and `extend` take storage, and nothing here gives any
  back. Items move, so no item is copied, and one that a function throws out is dropped at
  once. A vector keeps its capacity. Where the provider refuses, all but `insert` fail with
  `oom`, and each [vector has what it had](../../../tests/next/vectors/moves.lyr). If `make`
  fails, the items that it gave before stay. In [grow.lyr](../../../tests/next/vectors/grow.lyr)
  both failures give `oom` on the fifth item. The provider leaves the vector empty
  and a failing `make` leaves four items.
- Nothing stops the program. A place behind the last item gives `none` or changes
  nothing, and `truncate 9` of five items leaves all five. Slices of no items would never
  end, so `look_chunks 0` gives `start`.
- `look_chunks` and `look_runs` need items that a [slice](../../elaborate/slices.md) can
  hold: numbers and what is made of them, and texts. No slice holds vectors or boxes yet.
- `sort` and `search` take an [order](README.md#orders) of loans. `search` and `bound`
  ask for items that stand in that order. Any others give some place, and an order that
  contradicts itself gives the items in some order. Each is still there once.
- `vector.append part xs` of the prelude adds the items of a slice, if they copy, and
  `extend` those of a vector, which gives them away. Both ask for all slots at once.
  `vector.push` gives an item back with the cause of the refusal and `insert` without it,
  since a type cannot name `alloc_error` yet.

`search` and `bound` look at one item for each digit that the length has in base two.
`insert` and `remove` move each item behind the place by one, all in one step of the
[prelude](../../elaborate/vectors.md), `vector.turn`. `swap_remove` moves one item. For the
sorts, [steps](../../../tests/next/vectors/steps.lyr) counts how often 2,000 items are
compared. No sort can always do with less than 19,053 comparisons.

| Items | `sort` | `sort_unstable` |
| --- | ---: | ---: |
| in no order | 21,449 | 22,074 |
| in order | 2,157 | 2,000 |
| in the opposite order | 16,107 | 1,999 |
| all alike | 2,157 | 2,000 |
| in order, but the first one stands last | 2,183 | 25,741 |
| up to the middle and down again | 11,202 | 24,277 |

- `sort_unstable` parts the items around one from the middle of three, or of nine from
  50 items on, and puts fewer than 13 items in order one after another. When a part was
  cut badly too often it goes on as a heap, so no order of the items makes it
  quadratic.
- `sort` puts runs of 256 items in order: a search by halves finds the place of each
  item among those before it, and one turn brings it there. Then it merges the runs in
  place, as SymMerge of Kim and Kutzner does, down to two runs of fewer than 80 items
  together. It knits those from the front: the items of the second run that come before
  the first of the first one go there in one turn. Both searches borrow the item that
  stays put until the turn. Only the other index needs a check at each comparison.
  [Interrupted sorts](../../../tests/next/vectors/interrupted.lyr) show which boxes
  have moved when a comparison fails and how a second sort orders ties.
  Sorting in place moves items more often than merging into a second vector would.
  [Speed](../core.md#speed) has the times of both.
- A loop asks for the length once a round, since each index needs a guard. `search`
  halves its range twice in a round, and `retain` and `dedup` move no item before the
  first one that goes.

The lines of twelve [walks](../../../tests/next/vectors/walks.lyr), each of forty changes,
come from Python's lists. [Orders](../../../tests/next/vectors/orders.lyr) runs both sorts
on each length from 0 to 60 and checks that `sort` keeps equal items in their order,
[laws](../../../tests/next/vectors/laws.lyr) and
[moves](../../../tests/next/vectors/moves.lyr) run what
[chapter 46](../../.x/spec/46-library-laws.md#items-in-place) says about them,
[edges](../../../tests/next/vectors/edges.lyr) calls the functions on no item and on one,
[parts](../../../tests/next/vectors/parts.lyr) runs what it says about slices and `grow`,
[owned](../../../tests/next/vectors/owned.lyr) has items with a name and a box, and
[rows](../../../tests/next/vectors/rows.lyr) has vectors as items.
[Shapes](../../../tests/next/vectors/shapes.lyr) runs both sorts and a search on seven
orders of the items, as all alike or up and down, at 17 lengths up to 4,099, and
[heavy](../../../tests/next/vectors/heavy.lyr) on 700 items with a name and a box and on
600 vectors, which are long enough for `sort` to merge. The
[transcript](../../../tests/next/vectors/transcript.txt) runs them as native programs and
shows the error for an [order of another type](../../../tests/next/vectors/mixed.lyr).
