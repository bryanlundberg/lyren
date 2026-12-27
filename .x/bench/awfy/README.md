# Are We Fast Yet

[Benchmarks](../README.md)

[Are We Fast Yet](https://github.com/smarr/are-we-fast-yet) of Stefan Marr compares
compilers by programs that do the same work in the same way in each language. These are
12 of its 14 benchmarks in Lyren, after the JavaScript of commit `18be356`. DeltaBlue and
Richards are not here, since no open license for them was found. Each program runs as many
iterations as the `rebench.conf` of the original asks for, checks the answers as that does
and prints a line that depends on them.

| Program | Work | Iterations |
| --- | --- | ---: |
| `json` | A reader of JSON for the 25,820 bytes of [request.json](request.json) | 100 |
| `cd` | Collisions among aircraft, with [red-black trees](red_black.lyr) | 250 |
| `havlak` | The loops of a control flow graph, with a [dictionary](numbers.lyr) | 1,500 |
| `bounce` | Balls in a box | 1,500 |
| `list` | Recursion on linked lists | 1,500 |
| `mandelbrot` | Floating numbers in a loop | 500 |
| `nbody` | Floating numbers in records | 250,000 |
| `permute` | The orders of seven numbers | 1,000 |
| `queens` | Eight queens on a board | 1,000 |
| `sieve` | Prime numbers | 3,000 |
| `storage` | A tree of arrays | 1,000 |
| `towers` | The towers of Hanoi | 600 |

[som.lyr](som.lyr) is what they need of the small library of collections that the original
brings along, since a comparison of compilers leaves out the libraries of the languages.

## Run them

Run the report from the root of the repository on Linux x86-64, after `./x boot`.

```sh
work=$(mktemp -d)
tools=$(dirname "$(cat .work/boot-path)")
bash .x/join.sh lyren/build/native/records.lyr .x/native_host.lyr \
  .x/bench/awfy/report.lyr | "$tools/bind" | "$tools/link" > "$work/report"
chmod 700 "$work/report"
"$work/report" "$tools/lyr" "$work" 5
```

The last number is how many times each program runs. The report stops at a wrong answer.

The other languages stand beside these programs if you build them first. Take those whose
compiler you have. A column stays empty without its program.

```sh
git clone https://github.com/smarr/are-we-fast-yet "$work/original"
git -C "$work/original" checkout 18be3568b637d26f84fb6b2d2aa108436cd7cfb9
CXX=g++ OPT=-O3 bash "$work/original/benchmarks/C++/build.sh"

git clone --depth 1 --branch v1.0.0 \
  https://github.com/wogikaze/are-we-fast-yet-ports "$work/ports"
for language in rust go zig moonbit; do sh "$work/ports/$language/build.sh"; done

"$work/report" "$tools/lyr" "$work" 5 "$work/original" "$work/ports"
```

The report starts with the version of each compiler and each checkout. That of C++ is the
`g++` in `PATH`.

The original brings C++ and the JavaScript that `node` runs. It has no Rust, Go, Zig or
MoonBit, so we [translated](https://github.com/wogikaze/are-we-fast-yet-ports) the same 12
programs. They have a repository of their own, since this one takes no more sources in
other languages.

A cell has the lowest time in milliseconds and in brackets the median. That of Lyren goes
from the start of the process to its end. The others measure their benchmark alone, so the
start of Node does not count. Each process runs the benchmark once, which gives a compiler
that works while the program runs little time to warm up.

These are the medians of nine runs on 2026-12-27 under WSL2 on an Intel Core Ultra 7 155H, with
g++ 13.3 `-O3`, rustc 1.91 `-C opt-level=3`, Go 1.27.5, Zig 0.17.1 `-O ReleaseFast`, moon
0.1.20261218 `--release` for native code and Node 25.2.1. Every process ran on the same
processor. C++ and Zig check no bounds this way, and the others do:

| Benchmark | Lyren | C++ | Rust | Go | Zig | MoonBit | Node |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `json` | 47.7 | 133.8 | 21.2 | 40.3 | 33.8 | 18.2 | 101.3 |
| `cd` | 137.0 | 41.5 | 40.1 | 92.2 | 37.7 | 87.6 | 221.5 |
| `havlak` | 140.3 | 103.6 | 53.6 | 194.9 | 57.6 | 152.8 | 341.1 |
| `bounce` | 33.0 | 16.9 | 11.7 | 36.8 | 14.7 | 19.2 | 60.1 |
| `list` | 84.2 | 19.3 | 19.8 | 19.9 | 18.3 | 71.7 | 50.9 |
| `mandelbrot` | 58.1 | 39.7 | 41.7 | 41.1 | 42.3 | 38.3 | 54.4 |
| `nbody` | 26.5 | 12.5 | 12.5 | 21.2 | 9.8 | 14.9 | 32.6 |
| `permute` | 55.4 | 19.7 | 30.4 | 31.1 | 27.6 | 49.0 | 53.5 |
| `queens` | 42.2 | 19.3 | 12.5 | 16.0 | 6.6 | 16.9 | 43.2 |
| `sieve` | 87.8 | 29.8 | 25.2 | 31.8 | 22.8 | 38.4 | 96.4 |
| `storage` | 330.3 | 271.7 | 320.7 | 311.6 | 151.1 | 180.2 | 104.4 |
| `towers` | 54.2 | 20.7 | 17.1 | 16.7 | 19.2 | 34.4 | 47.1 |

[Generated programs](../native.md#floats-in-registers-and-whole-words--2026-12-27) says what the
last changes brought.

## Where they differ

The structure of a program and the order of its arithmetic are those of the original. Lyren
asks for some differences, and a comparison should know them:

- Objects that name each other are rows of a vector, and a name is a place in it. No item
  of a vector could hold another vector when these programs came here, so the lists of a
  program share one vector of words.
- Havlak and CD keep one finder and one radar and empty them, where the original makes new
  ones each time.
- Havlak numbers its blocks with a path of its own, where the original calls itself. About
  [1,900 calls](../../../lyren/build/next.md#native-programs) can wait for one another here.
- The vectors of `sieve` and `storage` get their items by `vector.append`: 40 at a time in
  `sieve`, and in `storage` all of a leaf at once. The original asks for the whole array.
- `sieve`, `bounce` and `queens` lend their arrays as slices for the whole run. An array of C++ or a
  slice of Rust says the same: nothing in the run makes it longer or puts it elsewhere.
- `json` reads its text from the standard input before it starts. As a literal in the
  source it is longer than what Coda takes, `G9` in
  [its limits](../../../coda/graph/README.md), and `lyr build` would go on without Coda.
- The tree of CD cannot take a key out, since no aircraft ever leaves.

To add a program write it here and put its name, its call and its answer into
[report.lyr](report.lyr). The checker nests the check of a function inside that of its
caller, down to a limit. CD reaches it, so its [geometry](geometry.lyr) is a module of its
own, which is checked before.

## License

These are translations, and [LICENSE.txt](LICENSE.txt) has the notices of the originals.
