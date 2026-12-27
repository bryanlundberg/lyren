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
| 2 | [`hash_map` and `hash_set`](next/hash_map.md) that change in place | `map` | `HashMap`, `HashSet` | `hashmap`, `hashset` | The [map](next/map.md) is a tree, so each look takes a walk of comparisons and each change new nodes | done |
| 3 | [`text.builder`](next/builder.md) | `strings.Builder`, `bytes.Buffer` | `String` | `StringBuilder`, `buffer` | A text of many parts copies the first ones again and again | done |
| 4 | [`heap`](next/heap.md) | `container/heap` | `BinaryHeap` | `priority_queue` | Schedulers and searches for the shortest way need the least item over and over | done |
| 5 | [`deque`](next/deque.md) | `container/ring` | `VecDeque` | `deque` | The [queue](next/queue.md) makes a cell for each item and takes from one end alone | done |
| 6 | [`checksum`](next/checksum.md), [`encoding.base64`](next/encoding.md#base64), [`encoding.csv`](next/csv.md), [`encoding.json`](next/json.md) | `encoding/...`, `hash/crc32` | none | `encoding/...`, `json` | Programs trade data with others | done |
| 7 | [`num.big`](next/big.md) | `math/big` | none | `bigint` | [Exact numbers](next/exact.md) stop at 128 bits | done |
| 8 | [`testing.sample`](next/sample.md), [`testing.bench`](next/bench.md) | `testing/quick`, `testing.B` | none | `quickcheck`, `bench` | The programs that measure the steps above keep their own clocks | done |
| 9 | Groups: a vector or a map of vectors, [`hash_map.push` and `change`](next/hash_map.md), [`look_chunks`, `look_runs` and `grow`](next/vector.md) | `slices.Chunk`, `slices.Grow` | `Entry`, `chunks`, `chunk_by` | `chunks`, `chunk_by`, `makei` of `array` | The neighbors of a place, the rows under a key and the cells of a row are lists in a list | done |
| 10 | `text.scan`: the lines of a file and of the standard input, one after another | `bufio.Scanner` | `BufRead::lines` | `lexbuf`, `async/io` | Most programs read their data by lines, and one that [reads a file](#speed) goes without the passes of Coda | next |
| 11 | `sorted_map`: a map in the order of its keys that changes in place, with the next key and all between two | none | `BTreeMap` | `sorted_map` | `hash_map` has no order, and the [map](next/map.md) that has one makes new nodes for each change | open |
| 12 | `vector`: `insert`, `split_off`, `extend` for items that move | `slices.Insert` | `Vec` | `insert`, `drain` of `array` | The rest of step 1 | waits for [a name for `alloc_error`](#what-the-language-lacks) |
| 13 | `regex` | `regexp` | none | `Regex` in `string` | A search that `find` and `matches` of a [text](next/text.md) cannot say. The [library in S0](regex/README.md) shows the contract | open |
| 14 | `net.url` | `net/url` | none | `net/url` | The [parts of a text with %](next/encoding.md#texts-inside-of-a-url) are here, the address around them is not | open |
| 15 | `compress.deflate` | `compress/gzip` | none | `compress/gzip` | Files and answers of servers come packed, and the [checksums](next/checksum.md) of both formats are here | open |
| 16 | `text.diff` | none for programs | none | `diff` | A test that misses could show the lines that differ | open |

Steps 9 to 16 came on 2026-12-27, when the first eight were done. A step stands before
another one if more programs need it or if it shows more of what makes Lyren slow.
Cryptography stays [an interface](surface.md#cryptography), although Go and MoonBit have
it.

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
| `sort`: `sort_unstable` of 1,000,000 numbers | 177.6 (178.6) | 144.4 (161.9) | 19.6 (20.4) | 105.8 (106.9) |
| `stable`: `sort` of 500,000 records by a key | 228.2 (229.4) | 146.7 (164.8) | 10.5 (10.9) | 99.7 (102.7) |
| `search`: 2,000,000 searches in 100,000 numbers | 221.9 (224.5) | 227.6 (232.7) | 33.4 (33.5) | 257.4 (259.8) |
| `sweep`: `retain`, `reverse`, `rotate` and `dedup` of 3,000,000 numbers | 65.2 (66.8) | 122.1 (161.3) | 22.2 (23.2) | 35.3 (35.7) |
| `tally`: 4,000,000 counts of 500,000 numbers in a map, then looks and removals | 330.4 (341.7) | 249.8 (252.7) | 167.9 (186.1) | 275.1 (300.8) |
| `names`: 3,000,000 looks for texts in a map of 200,000 | 733.2 (840.1) | 340.9 (411.5) | 557.1 (712.7) | 591.6 (628.5) |
| `lines`: a text of 1,500,000 lines of words and a number | 139.6 (144.1) | 386.6 (459.2) | 45.4 (46.8) | 199.1 (205.5) |
| `timers`: 2,000,000 times the first of 100,000 numbers out of a heap and a later one in | 197.6 (199.2) | 408.0 (423.3) | 93.8 (96.9) | 678.1 (689.6) |
| `window`: the greatest of each 1,000 neighbors among 4,000,000 numbers, then 4,000,000 times the first of 100,000 to the end | 128.9 (129.8) | 49.9 (51.1) | 45.0 (45.4) | 96.1 (97.4) |
| `sums`: the CRC-32 and the Adler-32 of 64,000,000 bytes | 132.7 (133.9) | 28.9 (29.8) | 159.3 (160.5) | 167.2 (170.3) |
| `letters`: 3,000,000 bytes as Base64 and back, 16 times | 180.9 (181.7) | 80.5 (87.1) | | 946.7 (968.7) |
| `rows`: a CSV table of 500,000 rows with five cells, written and read | 307.2 (308.4) | 278.0 (345.4) | | 321.6 (331.1) |
| `documents`: a JSON text of 100,000 objects, read, added up and written again | 277.4 (282.5) | 502.8 (549.6) | | 243.5 (251.1) |
| `digits`: the first 3,000 digits of pi, on numbers of up to 50,000 bits | 516.1 (520.1) | 150.6 (159.1) | | 126.0 (126.6) |
| `powers`: 3^200,000 as a decimal text and back, then 24 powers of numbers of 2,048 bits, divided by a third one | 328.6 (329.8) | 27.5 (28.7) | | 55.7 (55.9) |
| `samples`: 1,000,000 rows of up to 20 numbers that a test draws, then 1,000,000 pairs | 547.3 (553.1) | 605.9 (639.2) | | 418.7 (424.3) |
| `groups`: 3,000,000 numbers under 200,000 keys, each group in order | 603.8 (665.8) | 453.0 (497.7) | 336.4 (394.0) | 431.9 (479.0) |
| `roads`: 1,000,000 places with 6,000,000 neighbors in vectors of their own, and a walk to all of them | 1,237.8 (1,490.8) | 623.3 (735.1) | 656.1 (725.0) | 848.4 (883.3) |

The library of Rust has no checksums, no encodings, no long numbers and no samples, and
that of MoonBit no checksums. Their `sums` are loops with a table of 256 numbers. The
machine is a shared one. `names` waits for the memory most of all, and took 16 to 50
percent longer in each of the four than in the table of step 7.

The machine had less to spare when `groups` and `roads` ran, which wait for the memory. So
compare their columns with each other and not with the rows above.

Before step 1 the first four took 1,409, 2,153, 2,297 and 276 ms. The reports on
[step 1](../../.x/bench/containers.md#a-vector-in-place--2026-12-26),
[step 2](../../.x/bench/containers.md#a-map-in-place--2026-12-26),
[step 3](../../.x/bench/containers.md#a-text-that-grows--2026-12-26),
[step 4](../../.x/bench/optimizer.md#the-first-of-many--2026-12-26),
[step 5](../../.x/bench/optimizer.md#a-row-with-two-ends--2026-12-26),
[step 6](../../.x/bench/optimizer.md#data-for-others--2026-12-26),
[step 7](../../.x/bench/optimizer.md#words-of-64-bits--2026-12-27),
[step 8](../../.x/bench/performance.md#tests-that-draw-values--2026-12-27) and
[step 9](../../.x/bench/containers.md#vectors-in-a-vector--2026-12-27) say what changed.

What is left, in the order of what it costs:

- Coda has no instruction for the upper 64 bits of a product, which each of its
  processors of 64 bits has. A product of two digits of a long number takes 22
  instructions and a call in its place, and more than half of `digits` goes into such
  products and their sums.
- The decimal text of a long number takes the time of its length squared, in both
  directions. Go cuts the number in halves with a power of ten. `power_in` multiplies
  for each 1 in the exponent, where tables of a few powers would save most of these.
- A vector is the number of a block, which has its length and leads to its items. So
  `xs[i][j]` reads the number, the block and the item, one after another, where the other
  three have the length and the place of the inner row in the outer one. `roads` takes
  twice the time of Go, most of it for the memory.
- Each access to the memory compares the address with its end, and a function asks whether
  the stack has room unless that [is sure](../../coda/graph/frames.md#room-that-surely-is-there).
- `deque` keeps its first slot and its size in the memory, as each record behind a `mut` is
  kept, and reads and writes both for each push and pop.
- The order is a function that the sort calls for each pair. Coda writes only functions of
  a few blocks in place of a call, and a comparison of two loans has more.
- `sort` turns neighbors round in place, where the other three merge through a second
  array.
- `heap` lets two items trade places on each level. Rust keeps the one that moves aside and
  writes it once, at its place.
- `view` of a builder reads the whole text to see that it is UTF-8, although nothing else
  can be in there. A million bytes of ASCII take 0.1 ms.
- A number from a table takes a shift, an addition and a load, where the processor has one
  instruction for all three. `sums` reads eight of them for each four bytes. Go has the
  processor multiply polynomials there.
- A program that reads a file or its arguments goes [without the
  passes](../generate/program.md) of Coda, since the lifter knows no more of the system
  than to write, to end and to ask for the time. Its own work takes two to six times as long.
- `draw` is an operation, so each number of a sample goes to a handler and back, through
  a call of a function that nobody knows before the program runs.
- A hash of a text asks for each byte by its number, and each of these calls looks up where
  the text stands and how long it is.

## What the language lacks

- **A name for `alloc_error`.** `vector.push` gives an element back with its cause when
  storage is refused. A function that pushes several has no type to say so, and that keeps
  `insert`, `split_off` and an `extend` for items that move out of step 1. Items that copy
  have [`vector.append`](../elaborate/vectors.md) since step 3. The maps of step 2 drop
  what does not fit and fail with `oom`.
- **More of a vector in a vector.** Since step 9 an item may be a vector or have one in
  it. `xs[i][j][k] := e;` and a range `xs[i][a..b]` are not checked yet, and no guard
  proves the `j` of `xs[i][j]`. A function that takes `xs[i]` does all three. No
  [slice](../elaborate/slices.md) holds vectors, so `look_chunks` cannot cut a row of rows.
- **More loans in a value.** An `option` holds a shared loan of a box, but no run has one
  that holds a `mut` loan, nor a `result` with a loan of a box. `deque` has `replace` and
  no `update`. A pattern such as `some (x : mut a)` could give it one now.
- **A part of a field.** `p.xs[a..b]` is not checked yet, as a range takes a name in
  front. A `let` for `vector.view p.xs` gives it one.
- **A row of its own.** A generic function that makes an arena and a vector in it cannot
  give that vector on to another generic function, which is an `unsupported region`. So
  [json](next/encoding/json.lyr) makes the vector where the type of its items is known.
- **A constructor as a function.** `f 3` with `round` for `f`, a constructor with a payload,
  runs in the evaluator alone. A native program needs `(| n -> round n)`.
- **A text with a hole as a `str`.** `parse "${n}"` is unsupported where `parse` takes a
  `str`, since nothing would own the text. A `let` gives it a name, and `string.view` lends
  it.
- **A value that has to be made.** Nothing takes a value of any type and keeps the compiler
  from leaving out the work behind it. So `bench.run` wants a `u64` that depends on the work.
- **An end to one case.** A `missed` returns to the test that said it. A test that goes on
  misses more, and `sample` runs each body to its end.
- **Long programs.** A unit has at most 32,760 [nodes](../syntax/README.md#limits-and-cost),
  and `json` with all that it imports had 30,600. Since step 6 a long unit goes
  [without what it does not name](../build/next.md#modules-and-files).
- **Long chains.** The checker reads a declaration where it is first used, at most 16 within
  one another. `lyr lint` wants each function below its first caller, so a module can have
  no longer chain of calls. A check in the order of the
  [groups](../elaborate/recursion.md) would need no limit.
