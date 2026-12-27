# Containers in place

What the steps of the plan for [containers](../../lyren/std/core.md) changed, each measured
before and after. The other measurements are in [performance.md](performance.md).

## A map in place · 2026-12-26

The [programs of the library probe](std/README.md) on a virtual machine with Linux x86-64
and four processors. Both columns run the same programs. The compiler and the library before
the change are those of `7292008e` with the new maps and the rule of the generator that they
need. Times are the shortest of 9 runs in turn and in brackets the median, with the start of
the process.

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `sort` | 249.8 (250.6) | 246.9 (248.1) | 17,920 | 15,892 |
| `stable` | 360.8 (364.4) | 337.2 (342.2) | 16,310 | 14,540 |
| `search` | 422.5 (425.1) | 400.4 (411.0) | 11,926 | 10,666 |
| `sweep` | 111.7 (115.7) | 116.1 (126.5) | 14,563 | 12,940 |
| `tally` | 976.4 (1,124.0) | 733.9 (822.9) | 27,439 | 24,208 |
| `names` | 2,592.1 (2,690.1) | 2,159.8 (2,610.3) | 23,731 | 20,738 |

`names` varies much from run to run. `sweep` runs 13 percent fewer instructions, and the
difference of its times is noise: 39 more runs gave 108.3 and 111.0 ms, with medians of
121.5 and 123.7. Three changes, with what they save:

1. `main` of a generated program [asks for its memory
   itself](../../lyren/generate/entry.lyr). A function did that before, so Coda did not know
   the address, and every function took it and the size as inputs. Now both are numbers in
   the code. That is 15 percent of the instructions of `tally` and of `names`.
2. The [lifter](../../coda/lift/README.md) makes one multiplication of the function that
   multiplies two words in parts of 16 bits. A product of two `u64`s takes 15 instructions
   in place of 38, which is 8 percent of `names`.
3. `hash.text` asks once for the length of a text and not for each byte. That is 6 percent
   of `names`.

One more was tried and left out: Coda forgets at the start of each block which words it has
loaded. A pass that kept them along blocks with one way in saved less than 1 percent of the
instructions of `sort` and nothing in the maps.

## A vector in place · 2026-12-26

The [programs of the library probe](std/README.md) on a virtual machine with Linux x86-64
and four processors. Both columns run the same sources of
[env.std.vector](../../lyren/std/next/vector.lyr). The compiler before the change is the
one of `6306c1f5` with the two rules of the checker that these sources need, and both
programs come out of the lifter without charges. Times are the shortest of 9 runs in turn
and in brackets the median, with the start of the process.

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `sort` | 1,408.7 (1,530.9) | 250.6 (258.3) | 32,713 | 17,901 |
| `stable` | 2,152.5 (2,184.8) | 362.7 (407.6) | 32,975 | 16,291 |
| `search` | 2,297.3 (2,595.6) | 426.4 (556.8) | 16,571 | 11,907 |
| `sweep` | 275.5 (277.3) | 106.0 (107.8) | 24,570 | 14,544 |

Three changes make the difference, in the order of what they save:

1. A local that is only read through its loan stays [a
   variable](../../lyren/generate/pointers.lyr). It had a cell for its place, and each
   comparison made one. This alone halves the time of a sort.
2. Coda [threads jumps](../../coda/graph/README.md) through a block that only asks again
   for the 0 or 1 which the way to it settles, as behind each comparison.
3. An index that the checker proved [reads at once](../../lyren/generate/vectors.md).

With charges, as `lyr build` made its programs until now, `sort`, `search` and `sweep`
took 5 to 8 percent longer. `stable` showed no difference beyond the noise. A program of
the older compiler with charges does not get to the end of three of the four: it ran out
of 1,280 billion instructions of B0. Now a program that Coda compiles counts none.

## A text that grows · 2026-12-26

The machine and the programs of the [library probe](std/README.md) are those of the
sections above. The compiler before is the one of `fb1e8857`. `lines` writes 1,500,000
lines with [`env.std.text.builder`](../../lyren/std/next/builder.md), 42 MB in the end.
Before, the module had to push byte for byte. The shortest of 9 runs in turn and in
brackets the median, with the start of the process:

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `lines` | 332.4 (340.4) | 159.2 (163.9) | 18,784 | 18,955 |
| `sort` | 211.7 (220.5) | 210.9 (229.6) | 15,143 | 15,266 |
| `sweep` | 84.1 (88.9) | 80.9 (83.4) | 12,251 | 12,483 |
| `tally` | 564.1 (673.9) | 574.4 (654.0) | 23,182 | 23,414 |
| `names` | 1,043.5 (1,579.9) | 974.8 (1,762.4) | 19,572 | 19,804 |
| `stable` | 275.2 (283.9) | 288.5 (302.1) | 13,238 | 13,361 |
| `search` | 341.3 (370.6) | 352.6 (362.0) | 11,894 | 12,017 |

`stable` and `search` take 3 to 5 percent longer, in 21 more runs too, although `valgrind`
counts 0.2 and 0.1 percent fewer instructions. The reason is not known. Their loops stand
at other addresses than before.

Four changes make the difference for `lines`:

1. [`vector.append`](../../lyren/generate/vectors.md) asks for the slots of a whole slice
   at once and copies its bytes in one go.
2. Coda turns the loop of the runtime that copies bytes or words into
   [one `copy`](../../coda/lift/README.md). That also serves texts with holes and vectors
   that grow. A text of 23 MB made by `"${made}..."` took 44 ms instead of 54.
3. A `u64` divided by a number of 16 bits or less takes [two divisions of
   words](../../lyren/generate/runtime_integers.lyr) for each word of the quotient, and
   a longer divisor finds its highest bit in 9 steps instead of 31. To write 3,000,000
   numbers behind a text took 695 ms with the old division and 240 with the new one.
4. The [check of UTF-8](../../lyren/generate/runtime_utf8.lyr) takes four octets of ASCII
   in one step. Ten checks of 48 MB of ASCII took 386 ms instead of 476, and of a text
   with other characters 1,156 instead of 1,364.

## A row of texts in place — 2026-12-26

Since `c8410fb7` a `string` owns its text, so a record with one owns something, and a
vector kept each such element in a block of its own. The entry of a map with texts as
keys is one. `valgrind` counted one more load for each look of `names`, which missed the
second cache in 1.2 million of 3 million looks. An element whose only owners are texts now
lies in [the buffer](../../lyren/generate/vectors.md) again.

Linux x86-64, 9 runs in turn, the lowest time and in brackets the median, against
`b347db2d`. `rows` is not in the repository. It sorts 300,000 records of a text and two
numbers and hands 1,000,000 more through a heap.

| Program | Before (ms) | After (ms) | Instructions |
| --- | ---: | ---: | ---: |
| `names` | 894.2 (976.5) | 801.2 (893.2) | 0.99 |
| `rows` | 476.0 (489.8) | 234.0 (243.9) | 0.52 |

In 11 other rounds the `names` from before `c8410fb7` took 897 ms, that of `b347db2d` 991
and the new one 892. `sort`, `stable`, `search` and `sweep` have no such elements and run
the same number of instructions to within 30. `search` took 9 percent longer and `stable`
6, `sort` and `sweep` 2 and 4. The likely reason is that their code stands at other
addresses.

## Vectors in a vector · 2026-12-27

The machine and the way to measure are those of the [library probe](std/README.md).
`groups` puts 3,000,000 numbers under 200,000 keys with
[`hash_map.push`](../../lyren/std/next/hash_map.md), and `roads` gives 1,000,000 places a
vector each and pushes 6,000,000 neighbors into them. The shortest of 7 runs in turn, all
in one session, and the instructions that `valgrind` counts:

| | `groups` (ms) | Instructions | `roads` (ms) | Instructions |
| --- | ---: | ---: | ---: | ---: |
| As the elements first ran | 694 | 2.22 billion | 1,431 | 2.10 billion |
| With the first buffer in the vector | 599 | 2.16 billion | 1,160 | 1.82 billion |
| Go, `append` to a slice in a map or a slice | 440 | | 563 | |
| Rust, `Vec` in a `HashMap` or a `Vec` | 290 | | 593 | |
| MoonBit, `Array` in a `HashMap` or an `Array` | 434 | | 793 | |

Other work kept the machine busy then. In a quieter hour `roads` went from 1,191 to 975
ms and `groups` from 545 to 513.

A vector is a [block](../../lyren/generate/vectors.md#runtime) of five words, for which
the runtime takes eight, and a second block had the elements. A vector that grows to six
of them took four such blocks, for 1, 2, 4 and 8. Now the three free words are the first
buffer, and the next one has room for eight. So that vector takes two blocks and copies
its elements once. The provider still counts the slots of each capacity.

What is left is one more way to the memory. A vector in a vector is the number of its
block, so a push reads that number, the length in the block and the place of the buffer,
one after another. The other three keep length and address in the outer vector. Elements
of three words would do the same here, but then a loan of an inner vector would be a
place in a buffer that may move.
