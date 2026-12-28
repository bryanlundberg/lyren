# Coda examples

Start with [`area`](../README.md#a-first-look) and [`sum`](../graph/README.md#wire-v2).
They show how to write `.coda` and pass the assembled `.cw` to each tool.
Keep the same Bash session at the repository root. The commands below use the
tools in `P` and the private directory `D` from [Try it](../README.md#try-it).

## Memory bounds

This Wire v2 module adds one to the byte at an address and returns the sum.
With two pages, the last byte is at 131071. Try that address and the first
one outside memory.

```bash
"$P/coda_asm" > "$D/raise.cw" <<'CODA'
coda 2 {
  memory 2
  export @raise
  @raise(%0: i32) → i32 {
  ^0:
    %1 := ld8 [%0]
    %2 := %1 + 1:i32
    st8 [%0], %2
    ← %2
  }
}
CODA
{ echo '10 raise 131071'; cat "$D/raise.cw"; } | "$P/evaluate"
{ echo '10 raise 131072'; cat "$D/raise.cw"; } | "$P/evaluate"
```

The first run prints `return 1` and the second prints `trap`.

## Check the example files

[Suite 86](../../tests/compiler/coda/wire/README.md#the-way-back) reads all
six files here as Wire v1. Its [table](../../tests/compiler/coda/wire/written.txt)
requires five of them to come back byte for byte. In `crew` a literal can
have several uses. [Writing it back](../graph/wire.md#the-way-back) puts a
literal at each use. The canonical Wire v2 bytes must still agree.

To inspect any of these modules as `.coda`, print it in a private directory.
Here we also check that assembling the text gives the same bytes as converting
the original, and that printing those bytes gives the same text.

```bash
E=$(mktemp -d "$D/examples.XXXXXXXX")
for name in area sum poly reverse save crew; do
  file=coda/examples/$name.json
  "$P/coda_dis" < "$file" > "$E/$name.coda"
  "$P/coda_asm" < "$E/$name.coda" > "$E/$name.cw"
  "$P/convert" < "$file" > "$E/direct.cw"
  cmp "$E/direct.cw" "$E/$name.cw"
  "$P/coda_dis" < "$E/$name.cw" > "$E/printed.coda"
  cmp "$E/printed.coda" "$E/$name.coda"
done
cmp "$D/area.cw" "$E/area.cw"
cmp "$D/sum.cw" "$E/sum.cw"
```

All comparisons should be silent. The last two check the examples on the
first two pages against the files that the suites read.

| Module | What to look for |
| --- | --- |
| `area` | A call to `twice` with a constant argument |
| `sum` | A jump that updates both inputs of a loop |
| `poly` | The [WASI tests](../../.x/wasi/README.md) run [the Wire v2 module](../../.x/wasi/poly.coda) to check x squared plus two for every integer from -32768 through 32767 |
| `reverse` | Two loops over the same page, one reading and one writing |
| `save` | [Eight results](../arch/aarch64/README.md#one-function) from a function of C0 |
| `crew` | [Threads](../graph/threads.md) that share the work of adding 16,000,000 words |

## Program input

Use `reverse.cw` from [the checks above](#check-the-example-files).
The request ends with a newline. The
[binary module](../.x/spec/wire-v2-binary.md#2-container-layout-and-pipe-protocols)
ends at its trailer, so the next byte is already input to `main`.

```bash
{ echo '100 main'; cat "$E/reverse.cw"; printf Coda; } | "$P/evaluate"
```

Expect `adoC` on the first line and `return` on the second. A newline
between the module and `Coda` would add a byte after `adoC`.

## Threads on Apple silicon

The interpreter answers `inconclusive room` for the 977 pages of `crew`.
On macOS use [the native lowerer](../README.md#a-native-program) with
`crew.cw` from [the same checks](#check-the-example-files). The input digit
counts all threads, including the one that runs `main`.

```bash
"$tools/aarch64_macos" < "$E/crew.cw" > "$E/crew.o"
cc "$E/crew.o" -o "$E/crew"
for n in 1 2 4 8; do
  printf %s "$n" | "$E/crew"
done
```

Each run prints `34359729837768192`.
