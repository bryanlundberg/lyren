# Native trimmer checks

Use the [workspace cases](../../../tests/compiler/workspace/build.lyr) and
the checks below with the same native filter. Compare output bytes as well
as exit status. A failed read can leave output from earlier chunks.

## Chunk boundaries

To check the end of the stream, send 65,534 copies of `a` followed by
`/` to [trim](../native/trim_main.lyr). The slash ends the first chunk. At EOF the
[scanner](../trim/trim.lyr) must return it in the output span of the
empty final chunk. Expect all 65,535 bytes and exit zero. Repeat with a NUL
after the slash. Expect only the 65,534 copies of `a` and exit one.

A block with no output can still need more input. Send `//`, then 65,533
copies of `x`, followed by LF and `b`. Expect just LF and `b` and exit
zero. Change that LF to a NUL. Expect no output and exit one, even though
the first full block was a comment.

Check all four output remainders with `abcde`, `abcdef`, `abcdefg` and
`abcdefgh`. Append `//x` without LF to each input. Only the letters
before the slashes should appear, in order, with exit zero. Repeat with
65,528 copies of `a` before each input to put the tail near the chunk
boundary. A partial word must never include bytes of the comment.

Check the two-byte path in the body of a line. After `ab`, try each
byte from 94 through 127 followed by LF. Expect the entire input.
Repeat with byte 128 instead. Expect exit one and no output. A closing
`]` still changes grouping. In `a :=\n  [abc]\nnext\n  name`, expect
`a:=\n  [abc]\nnext\nname` (replace each `\n` with LF).

An incomplete input pair can end the stream or fill the chunk.
Send 65,533, 65,534, 65,535 and 65,536 copies of `a` to the trimmer.
Expect the original bytes each time. Append a byte of value 255 to
each input and repeat. All four must exit one. The first two write
nothing and the last two write exactly 65,535 copies of `a`.

## A large joined input

Join [generate.files](../../generate/generate.files) with the packed
workspace tools. From the repository root run
`bash .x/join.sh --tools "$tools" lyren/generate/generate.files`.
Feed the entire join to the native trimmer in one process. The filter
used to exhaust its fuel before the last chunk.

For a reference, divide the same join at the start of a top-level
`let` after its midpoint, outside any open group. Keep the preceding LF
in the first part. Trim each part separately and concatenate the replies
without inserting a separator. Repeat with a split after the first third.
Both references and the single run must agree byte for byte and exit zero.

## Space retained between reads

Compare `trim_output` with the `trim_block` compatibility interface in
[the full module](../trim/trim.lyr). Use separate native callers with
the default S0 arena. Allocate one 65,536-byte buffer, fill offsets
1 through 65,535 with `a` and start at `initial ()`. Pass stop 65,536
and EOF false. Require a continuation and 65,535 output bytes. Reuse
the scanner and the same buffer without copying it. All bytes remain
`a`, including the last input byte.

After 0, 1, 8 and 22 calls, find the largest final `alloc` that succeeds
in a fresh run. Write its size modulo 256 and retry with one more byte.
The extra byte must fail. With the current native lowering, `trim_block`
leaves 24 fewer bytes per call for that allocation. The stream path
must leave the same space as at zero calls. Repeat with stop 2 and
24,000 calls to separate allocation growth from per-byte fuel use.
