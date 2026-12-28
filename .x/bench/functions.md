# What profiles by function found

The [tools for profiles](../profile/README.md) name the functions of a program that Coda
wrote. This page has what the first round with them changed in Lyren, Coda and Tono.

## A build of a program · 2026-12-28

WSL2 with Linux x86-64 on a Core Ultra 7 155H, valgrind 3.22. `d75e91870` stands alone
and with these changes on top. The inputs are what each filter read in `lyr build` of
[havlak](awfy/havlak.lyr), so both versions got the same bytes. All gave the same output.
Instructions are millions of one run.

| Filter | Input, SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| `optimize`, first request | `4bd57dd7c6e5` | 316.0 → 316.0 | 0.0 % |
| `lift` | `8c916ac0be77` | 72.7 → 72.7 | 0.0 % |
| `x64_linux` | `43f83cfc1d6d` | 66.6 → 66.6 | 0.0 % |
| `next_generate` | `7664ea1522a4` | 55.4 → 50.3 | −9.3 % |
| `optimize`, second request | `3b1967631714` | 29.6 → 29.6 | 0.0 % |
| `bind` | `eb55be3b239f` | 29.1 → 29.1 | 0.0 % |
| `lsp_check` | `88c4335c2dc9` | 24.3 → 24.3 | 0.0 % |
| Six others | | 42.1 → 42.1 | 0.0 % |
| All | | 635.8 → 630.6 | −0.8 % |

`next_generate` went through the whole tree for each clause that is a value, to find the
locals that it holds. [closures.lyr](../../lyren/generate/closures.lyr) now looks only at
the nodes of the declaration around the clause and at those that the checker added. The
shortest of 100 runs in turn took 18.2 ms before and 18.6 ms after, and the medians 38.5
and 37.8 ms, so on this busy host the gain does not show in the time.

The rows without a change are what is left to do. `optimize` has half of all instructions,
and its profile is flat: no function has more than 7 % of them.

### A `main` that made each function slower

A version of `optimize` on the way here took 28 % more instructions, though its output was
the same and no pass had changed. Each function cost more. Its `main` had grown past the 20
blocks that [embed](../../coda/graph/embed.md) takes, so the place of the memory was no
literal in the functions behind it. They had 4,028 inputs in place of 2,148 and 4,972
checks in place of 2,976. A smaller `main` brought all of it back. Only the comparison of
every filter showed this.

## Imports in the lifter · 2026-12-28

Before `lift` writes a program that calls the system, it asks for each jump and call whether
its target is the body of an import. It compared the target with each of the 41 rows of the
table, and so it did later for the head of each function. For havlak that made 693,587
steps, 22 % of the work, most of them for 15,872 targets of which 7 are imports.
[imports.lyr](../../coda/lift/imports.lyr) now keeps the least and the greatest record of
the table and searches only between them.

`c5d017ac5` alone and with this change, valgrind 3.19 in a container on an Apple M5 Max. The
input is the one that `lyr build` of [havlak](awfy/havlak.lyr) gives `lift`.

| Input, SHA-256 | Instructions, millions | Change |
| --- | ---: | ---: |
| `52529d2bda57` | 51.8 → 40.6 | −21.6 % |

## The solver · 2026-12-28

The same host. Both inputs are sessions of the [second client](../../tests/solver/README.md)
in one stream, made from `solver.jsonl` and `adjacent.jsonl`. The outputs are the same.
The times are the least of 200 runs in turn, on a host that other work shared: the medians
were twice as long, so the times only show that nothing became slower.

| Phase | Input, SHA-256 | Instructions, millions | Change | Shortest time (ms) |
| --- | --- | ---: | ---: | ---: |
| W | `8416a3ea59f2` | 9.71 → 9.57 | −1.4 % | 2.0 → 2.0 |
| A | `9b16269f5887` | 49.46 → 47.21 | −4.5 % | 8.4 → 7.7 |

`fuse`, which writes a * b + c * d, had 32 % of phase A with all that it calls.

1. If all four numbers have one limb, both products and their sum fit a word, so
   [numbers.lyr](../../tono/problem/numbers.lyr) computes them there.
2. The search for a countermodel asks at each assignment only whether a sum is negative. If
   none of its terms is, [models.lyr](../../tono/search/models.lyr) needs no product.

What is left is flat as well, with 9 % in `fuse` and at most 4 % in any other function.

## Moving the output of `next_generate` · 2026-12-28

A draft saves text in the arena for a second pass. An array literal can put a
binding before the text of its elements. A part of a function waits at the far
end of the output until the function is complete. Each of these used to copy
text a byte or a word at a time.

[The forward copy](../../lyren/generate/emit.lyr) now takes up to four words
per step and handles the last one to three bytes separately. For a move
to a higher address, [the reverse copy](../../lyren/generate/parts.lyr)
starts at the end so it cannot overwrite any bytes still to be read.

Callgrind 3.19 counted instructions on x86-64 Linux in Docker on an Apple M5 Max.
The same compiler built `66ce87a8b` with and without this change. The first
nine requests came from cold `lyr build --dialect full` runs. The next
eight and the function `let main := | () -> 42` used `P` with 16 MiB, as in the
[program replay](../../tests/compiler/program/replay.lyr). The cycle used `V`.
Each count was the same in three serial pairs with alternating order. Exit
status and both streams matched on every request.

| Input | Request SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [JSON numbers](../../tests/next/encoding/json/numbers.lyr) | `7d3ad6cd36c0` | 198,939,213 → 196,858,461 | −1.05 % |
| [Hash groups](../../tests/next/hash_maps/groups.lyr) | `a0f3dff2ded5` | 55,145,178 → 54,727,235 | −0.76 % |
| [Map, few entries](../../tests/next/map/few.lyr) | `ad8a7735d783` | 60,854,730 → 60,784,610 | −0.12 % |
| [Heap walks](../../tests/next/heaps/walks.lyr) | `684f391ae644` | 12,578,768 → 12,498,199 | −0.64 % |
| [Regex captures](../../tests/next/regex/captured.lyr) | `596c6457388d` | 407,259,831 → 401,244,918 | −1.48 % |
| [Map, many entries](../../tests/next/map/many.lyr) | `230d4cba9834` | 63,136,103 → 63,060,619 | −0.12 % |
| [Heap laws](../../tests/next/heaps/laws.lyr) | `f5af1c2aaacb` | 27,268,543 → 27,093,260 | −0.64 % |
| [Nested hash maps](../../tests/next/hash_maps/nested.lyr) | `f2b28a3eaf56` | 33,855,476 → 33,578,526 | −0.82 % |
| [Hello, refused](../../tests/next/hello.lyr) | `2661c678bf87` | 355,826 → 353,406 | −0.68 % |
| [drafts](../../tests/compiler/program/drafts.lyr) | `f0b21b0531e5` | 5,384,259 → 5,170,346 | −3.97 % |
| [spread](../../tests/compiler/program/spread.lyr) | `c4e8d415a61c` | 5,821,892 → 5,739,777 | −1.41 % |
| [placed](../../tests/compiler/program/placed.lyr) | `d29fcf0c5ccf` | 3,045,612 → 2,940,654 | −3.45 % |
| [constants](../../tests/compiler/program/constants.lyr) | `c3192dc927cc` | 1,019,402 → 1,000,568 | −1.85 % |
| [placed_vecs](../../tests/compiler/program/placed_vecs.lyr) | `2caf34ea6d8b` | 6,794,301 → 6,481,395 | −4.61 % |
| [levels](../../tests/compiler/program/levels.lyr) | `899753fb207d` | 2,926,990 → 2,868,322 | −2.00 % |
| [fitting](../../tests/compiler/program/fitting.lyr) | `ebc76e9f6730` | 1,094,343 → 1,067,914 | −2.42 % |
| [refined](../../tests/compiler/program/refined.lyr) | `263c908a9023` | 648,421 → 644,909 | −0.54 % |
| Return 42 | `ddf6fb15be30` | 261,067 → 260,888 | −0.069 % |
| [Recursive cycle](../../tests/compiler/placement/values/cycle_nine.lyr) | `e6d561812202` | 836,227 → 836,247 | +0.0024 % |

## The tree scan of `next_coda` · 2026-12-28

Callgrind of valgrind 3.19 in Docker on an Apple M5 Max, with the filter as x86-64 Linux
code. `6eed6d35c` stands alone and with the change of
[frame_scan.lyr](../../lyren/coda/frame_scan.lyr) on top. The first two inputs are what
the filter read in a build. It refuses havlak. The others are requests `2P` for programs
of `tests/next` and `2` or `2P` for programs of
[suite 75](../../tests/compiler/coda/next/README.md). All gave the same output.

| Input | Instructions | Change |
| --- | ---: | ---: |
| A physics engine, SHA-256 `25597233cec3` | 76,573,569 → 62,107,926 | −18.9 % |
| havlak, SHA-256 `7bae5126eec2` | 4,900,573 → 4,486,799 | −8.4 % |
| `tests/next/bindings.lyr` | 566,923 → 564,668 | −0.40 % |
| `records` | 731,570 → 729,717 | −0.25 % |
| `tests/next/stage.lyr` | 111,734 → 111,780 | +0.04 % |
| `frame_arrays`, the worst of 20 small programs | 848,571 → 849,094 | +0.06 % |

The scan went through 187,884 expressions of a tree with 29,719 nodes. It was neither once
for each instance nor for each caller: a name from another module has the declaration as its
child, see `link_to` in [link.lyr](../../lyren/elaborate/link.lyr), so each use led through
the whole function and through all that this one uses. Now the scan goes there once and
copies the edges that it added. That leaves 37,342 expressions.

The edges of each use still count, since the limit on them and the depth of a use decide
what is refused. Leaving them out would be faster and would accept more.
