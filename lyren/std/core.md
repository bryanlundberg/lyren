# What a core library needs

[Plan of the standard library](surface.md)

The [plan](surface.md) lists every module and what each one waits for. This page is about
the part of it that ordinary programs reach for first: what the core libraries of Go, Rust
and MoonBit have, what `lyren/std` has of that today, and in which order the rest comes.
Each step ends with programs that measure the new module against these three languages, and
what makes Lyren slow there is repaired before the next step.

Read on 2026-12-26: the standard library of go1.27.5, `core`, `alloc` and `std` of Rust
1.100.1, and `moonbitlang/core` of moon 0.1.20261218.

## Order

| Step | Module | Go | Rust | MoonBit | Why it stands there | State |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | [`vector`](next/vector.md): search, sort, retain, remove | `slices`, `sort` | `slice`, `Vec` | `array` | Every program keeps items in a row, and the steps below are built on one | done, but for [adding items that move](#what-the-language-lacks) |
| 2 | [`hash_map` and `hash_set`](next/hash_map.md) that change in place | `map` | `HashMap`, `HashSet` | `hashmap`, `hashset` | The [map](next/map.md) is a tree, so each look takes a walk of comparisons and each change new nodes | done, but for [values that are vectors](#what-the-language-lacks) |
| 3 | [`text.builder`](next/builder.md) | `strings.Builder`, `bytes.Buffer` | `String` | `StringBuilder`, `buffer` | A text of many parts copies the first ones again and again | done |
| 4 | [`heap`](next/heap.md) | `container/heap` | `BinaryHeap` | `priority_queue` | Schedulers and searches for the shortest way need the least item over and over | done |
| 5 | [`deque`](next/deque.md) | `container/ring` | `VecDeque` | `deque` | The [queue](next/queue.md) makes a cell for each item and takes from one end alone | done |
| 6 | `encoding.base64`, `encoding.csv`, `encoding.json`, `checksum` | `encoding/...`, `hash/crc32` | none | `encoding/...`, `json` | Programs trade data with others. The [S0 libraries](README.md) have the rules and the cases | next |
| 7 | `num.big` | `math/big` | none | `bigint` | [Exact numbers](next/exact.md) stop at 128 bits | |
| 8 | `testing.sample`, `testing.bench` | `testing/quick`, `testing.B` | none | `quickcheck`, `bench` | The programs that measure the steps above keep their own clocks | |

What the three have and `lyren/std` has too: options and results, orders, lists, sets and
maps in order, queues, texts with `split`, `trim` and `replace`, reading and writing of
numbers, bits, mathematics, random numbers, times, paths and files. The
[index of the modules](next/README.md) names them.

What stays out: a type of its own for shared cells (`Rc`, `Ref`), since a loan does most of
that, and `lazy`, which [functional.md](functional.md) decides.

## Speed

The [programs](../../.x/bench/std/README.md) do the same work in each language and have to
print the same line. The times are for a whole process on Linux x86-64, the lowest of 7 and
in brackets the median, in milliseconds.

| Program | Lyren | Go | Rust | MoonBit |
| --- | ---: | ---: | ---: | ---: |
| `sort`: `sort_unstable` of 1,000,000 numbers | 171.1 (172.8) | 130.0 (132.3) | 18.7 (19.1) | 103.1 (104.0) |
| `stable`: `sort` of 500,000 records by a key | 212.8 (216.6) | 131.0 (131.5) | 8.7 (8.9) | 92.5 (94.7) |
| `search`: 2,000,000 searches in 100,000 numbers | 232.0 (232.3) | 227.0 (227.3) | 33.0 (33.2) | 257.1 (258.3) |
| `sweep`: `retain`, `reverse`, `rotate` and `dedup` of 3,000,000 numbers | 61.9 (62.4) | 72.4 (77.4) | 21.2 (21.5) | 28.5 (29.2) |
| `tally`: 4,000,000 counts of 500,000 numbers in a map, then looks and removals | 348.9 (373.0) | 235.4 (247.6) | 163.7 (171.6) | 278.9 (309.1) |
| `names`: 3,000,000 looks for texts in a map of 200,000 | 704.4 (749.9) | 325.0 (350.9) | 401.3 (654.5) | 550.2 (587.0) |
| `lines`: a text of 1,500,000 lines of words and a number | 135.2 (137.5) | 208.7 (227.0) | 40.2 (40.8) | 145.5 (147.4) |
| `timers`: 2,000,000 times the first of 100,000 numbers out of a heap and a later one in | 236.0 (238.7) | 407.0 (413.9) | 94.4 (101.6) | 690.8 (705.5) |
| `window`: the greatest of each 1,000 neighbors among 4,000,000 numbers, then 4,000,000 times the first of 100,000 to the end | 142.1 (143.1) | 51.2 (52.5) | 45.1 (45.6) | 96.4 (98.3) |

Before step 1 the first four took 1,409, 2,153, 2,297 and 276 ms. The reports on
[step 1](../../.x/bench/performance.md#a-vector-in-place--2026-12-26),
[step 2](../../.x/bench/performance.md#a-map-in-place--2026-12-26),
[step 3](../../.x/bench/performance.md#a-text-that-grows--2026-12-26),
[step 4](../../.x/bench/optimizer.md#the-first-of-many--2026-12-26) and
[step 5](../../.x/bench/optimizer.md#a-row-with-two-ends--2026-12-26) say what changed.

What is left, in the order of what it costs:

- Each function that calls another one first asks whether the stack has room for it, and
  each access to the memory compares the address with its end.
- `deque` keeps its first slot and its size in the memory, as each record behind a `mut` is
  kept, and reads and writes both for each push and pop.
- The order is a function that the sort calls for each pair. Coda writes only functions of
  a few blocks in place of a call, and a comparison of two loans has more.
- `sort` turns neighbors round in place, where the other three merge through a second
  array.
- `heap` lets two items trade places on each level. Rust keeps the one that moves aside and
  writes it once, at its place.
- A copy of a few bytes starts the instruction of the processor for long ones, which takes
  three times as long there as two moves that overlap would. Most parts of `lines` have
  1 to 8 bytes.
- `view` of a builder reads the whole text to see that it is UTF-8, although nothing else
  can be in there.
- A hash of a text asks for each byte by its number, and each of these calls looks up where
  the text stands and how long it is.

## What the language lacks

- **A name for `alloc_error`.** `vector.push` gives an element back with its cause when
  storage is refused. A function that pushes several has no type to say so, and that keeps
  `insert`, `split_off` and an `extend` for items that move out of step 1. Items that copy
  have [`vector.append`](../elaborate/vectors.md) since step 3. The maps of step 2 drop
  what does not fit and fail with `oom`.
- **Vectors in a container.** An item that is a vector or has one in it is an `unsupported
  region`, in a vector of vectors as in `hash_map u32 (vector u32)`. The type of the
  container has [no place](../elaborate/vectors.md) for the provider that serves the inner
  one. So a program cannot group items under a key yet.
- **A letter for a loan of a box.** `texts |> by (| (x : ref string) -> string.view x)`
  orders texts, and `a` is `ref string` in it. A native program has no instance for a
  `ref (box u32)`, so an order by what a box holds has to be written out. A loan of a
  record works.
- **More loans in a value.** An `option` holds a shared loan of a box, but no run has one
  that holds a `mut` loan, nor a `result` with a loan of a box. `deque` has `replace` and
  no `update`. A pattern such as `some (x : mut a)` could give it one now.
- **A literal as a key.** `hash_map.get hash same "tea" m` is an `unsupported region`, since
  `get` gives a loan and the checker cannot tell that it is not one of the new text. A `let`
  in front of the call gives the text a name, and then it works.
- **More instances.** A program has at most 192
  [instances](../generate/limits.md) of generic functions. One that sorts by many orders
  written where they are used reaches that.
- **Truth values in a text.** `"${b}"` reads numbers and texts, but no `bool`.
