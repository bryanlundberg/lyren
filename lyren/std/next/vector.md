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
| `fill x n xs` | Adds `n` copies of `x`, a number or a `bool` |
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
- Only `grow`, `fill`, `insert`, `split_off` and `extend` take storage, and nothing
  here gives any back. Items move, so no item is copied but the one of `fill`, and one
  that a function throws out is dropped at once. A vector keeps its capacity. Where the
  provider refuses, all but `insert` fail with `oom`, and each
  [vector has what it had](../../../tests/next/vectors/moves.lyr). If `make` fails, the
  items that it gave before stay. In [grow.lyr](../../../tests/next/vectors/grow.lyr)
  both failures give `oom` on the fifth item. The provider leaves the vector empty and a
  failing `make` leaves four items.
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

`search` and `bound` take at most one step per binary digit of the length to find
the boundary. If an item stands there, `search` compares it again for equality.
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
  quadratic. Once the left scan stops at `i`, the right scan borrows the pivot
  and works back from `j`, stopping before `i`. The loan ends before the swap.
  [An interrupted partition](../../../tests/next/vectors/interrupted.lyr) checks
  the order of comparisons on boxes. With 60 as pivot, 90 trades with 0.
  The next scan passes 120 and fails at 10, so 70 and 10 stay in place.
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
[fill](../../../tests/next/vectors/fill.lyr) compares each clause of `fill` with `grow`,
[owned](../../../tests/next/vectors/owned.lyr) has items with a name and a box, and
[rows](../../../tests/next/vectors/rows.lyr) has vectors as items.
[Shapes](../../../tests/next/vectors/shapes.lyr) runs both sorts and a search on seven
orders of the items, as all alike or up and down, at 17 lengths up to 4,099, and
[heavy](../../../tests/next/vectors/heavy.lyr) on 700 items with a name and a box and on
600 vectors, which are long enough for `sort` to merge. The
[transcript](../../../tests/next/vectors/transcript.txt) runs them as native programs and
shows the error for an [order of another type](../../../tests/next/vectors/mixed.lyr).

## Finding the first equal item

The [Counting 2 solution](https://atcoder.jp/contests/ABC231/editorial/3085)
keeps the middle as a possible answer on equality. The
[Counting Haybales solution](https://usaco.org/current/data/sol_haybales_silver_dec16.html)
counts through the equal keys instead. That difference matters for duplicates.
The [search tests](../../../tests/next/vectors/search.lyr) count groups of three
directly at lengths just below, at and above powers of two through 1,024.

The order takes loans and can log or fail. The test shows which of the three
equal items it sees and where it stops on failure. The fixed steps of
[binary lifting](https://probablydance.com/2023/04/27/beautiful-branchless-binary-search/)
can change those calls. With eight items the first probe here is at index 4,
followed by 2 or 6. For any nonempty range of length `n`, the two possible
second probes are at offsets `n >> 2` from the start and `(n - 1) >> 2` from
just past the middle. Each needs an item in its half.

[Khuong and Morin, listing 2](https://arxiv.org/pdf/1509.05053) use a uniform
search for random queries on a sorted array. A variant that preserved our probes
used a mask to select the start and subtracted one before halving the length
only when going right. On an M2 Max at `54184becb` that took 230 ms instead
of 257 ms for [two million searches](../../../.x/bench/std/search.lyr) but
186 ms instead of 58 ms with the query modulus reduced from 300,000 to 3.

For [#3829](https://github.com/ubugeeei-prod/lyren/issues/3829) the library
keeps the branches and computes both offsets from the original length.
At `9c3098166` on the same Mac, this took 251 ms instead of 255 ms and 54 ms
instead of 57 ms respectively. Build each version from the root with
`"$(cat .work/boot-path)" build --dialect full .x/bench/std/search.lyr --out .work/search_run`.
These are whole process medians on macOS 26.6.2, alternating the order after
one warmup pair, 15 pairs for the original input and five for the three keys.

## Copies of one item

`fill x n xs` leaves `xs` as `grow n (| _ -> x) xs` does, with the same effects, and
where the provider refuses, `xs` has what it had. An `n` that would pass the greatest
length fails with `oom` as an append does, and `fill x 0` asks for nothing.

`fill` is one [overload set](../../.x/spec/04-typed-clauses.md#one-lexical-overload-set)
in [fill.lyr](vector/fill.lyr), with a clause for `u8`, `u16`, `u32`, `u64`, `i8`, `i16`,
`i32`, `i64`, `f64` and `bool`. The type of the item selects the clause, so the item
stands first. A tuple, a record or a type of a program goes through `grow`.

- A numeral does not say which number type it has, so `fill 0 n xs` is an error, as
  [numeral.lyr](../../../tests/next/vectors/numeral.lyr) shows. Write `fill (u8 0) n xs`.
  `true` and `false` need nothing.
- Native code selects a clause where the item is a literal of one clause, a conversion as
  `u8 0`, a local or a field of a local product. Bind any other item with `let` first, or
  it stops at `unsupported input`, as for `fill xs[0] n ys`.
- `xs |> vector.fill x n` is not checked yet where `xs` and `n` are both locals. Write
  `vector.fill x n xs`.

A long fill appends slices of an array that holds 16 copies of `x`. Each clause builds
its own, since no array can be generic yet, and `lyr fmt` gives each item of a longer
array a line of its own. The provider does not see what it sees from `grow`:

- A fill of fewer than 16 items pushes them one by one, as `grow` does.
- A longer one appends up to 16 items at a time. An append that finds no room for its
  `k` items behind `n` others [asks once](../../generate/vectors.md) for `max(n + k, 2c)`
  slots, where `c` is the capacity. Into an empty vector 10,000,001 items take 21
  requests, from 16 slots to 16,777,216, and `grow` takes 25, from 1 slot on.
- It cannot ask for all slots at once. `vector.reserve` is not supported yet, and an
  append asks for no more than its slice holds, or twice the capacity.

So the capacities may differ from those of `grow`, and a provider with little room may
grant one and refuse the other. An arena of 255 slots grants `grow 100` behind one item
and refuses `fill x 100`, which asks for 1, 17, 34, 68 and 136 slots.

The tables count the instructions that native code retires on an Apple M5 with
`/usr/bin/time -lp`, for one fill of an empty vector. Fills of fewer than 16 items cost
about what `grow` costs.

| Items | `grow u8` | `fill u8` | `grow u64` | `fill u64` |
| ---: | ---: | ---: | ---: | ---: |
| 16 | 710 | 304 | 868 | 446 |
| 32 | 1,401 | 469 | 1,715 | 637 |
| 64 | 2,779 | 799 | 3,415 | 1,019 |
| 1,000 | 43,287 | 10,462 | 53,046 | 12,216 |

| Type | Items | `grow` | fill |
| --- | ---: | ---: | ---: |
| `u8` | 10,000,001 | 448 M | 119 M |
| `u16` | 10,000,001 | 518 M | 136 M |
| `u32` | 10,000,001 | 523 M | 173 M |
| `u64` | 8,000,001 | 510 M | 170 M |
| `f64` | 8,000,001 | 501 M | 169 M |

A vector of items of eight octets that grows from nothing holds 8,388,608 at most in a
program for a user, see [vectors](../../generate/vectors.md), so those rows stop short of
that.
