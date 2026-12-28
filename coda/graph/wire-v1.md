# Wire v1

[Coda graphs](README.md) · [Wire v2](wire.md)

The tools still read Wire v1, a JSON form of most of what [Coda graphs](README.md)
describes. It has no words for `wait`, `wake` and [trees](roots.md). The compilers write
none of it, and it goes with the last step of
[phase 5](../.x/spec/roadmap.md#the-order-of-phase-5). `coda_dis` prints such a module as
text, and `convert` [translates it](wire.md#the-way-back). The
[crosswalk](../.x/spec/wire-v2-text.md#9-wire-v1-to-wire-v2-mnemonic-crosswalk-and-open-points)
pairs the names that differ. Extensions to Wire v1 keep the version number and the meaning
of existing modules. An older reader refuses `send`, `stop`, the
[wide accesses](README.md#actions), [floats](floats.md), [references](references.md),
[atomic forms](atomics.md) and [threads](threads.md) with `P8`, a memory of more than 255
pages with `P9`, and [start data](data.md) and [imports](imports.md) with `P4`.

## Form

Wire v1 uses JSON with one closed schema. Fields have a fixed order, the one in which
`convert` writes them, so a reader needs only one byte of lookahead. All of them have to
be there. Only `memory` and `room` can be left out, by a module without
[actions](README.md#actions) that need them, and [`data`](data.md) and
[`imports`](imports.md). Numbers are integers without fraction or exponent. Strings hold
no escapes, since no name needs one.

A literal is an instruction of its own here and defines a value, as in
`["const","i32",n]`, or `["const","i64",low,high]` with the two halves. To see how an
instruction is spelled, write it as text and translate it with `coda_asm` and `convert`.

## Refusals

For Wire v1 the reader checks the JSON first and stops at the first fault.
The number after `@` counts the bytes before the one at which it stands.
The verifier then answers with the [`G` codes](README.md#refusals) of the graph.

| Code | Reason |
| --- | --- |
| P1 | Malformed input |
| P2 | A string that is not a name |
| P3 | A number outside the signed 32-bit range, or a charge or room of more than 2147483647 |
| P4 | A missing, unknown or misplaced field, or another version |
| P5 | A second function or export of one name, or at the end a name without a function |
| P6 | More than 128 types or operands in one list |
| P7 | A block or value number above 65,535 |
| P8 | An unknown type, instruction, ending or [feature](features.md), or an empty list of start data, of imports or of needs |
| P9 | A [limit of the graph](README.md#refusals), or one for [signatures](references.md#limits) |
| P10 | A segment of start data that begins before the end of the one before or leaves the memory |
| P11 to P14 | A result, a length or a system call that an [import](imports.md#refusals) cannot have, and the number of a lane or a byte that no [vector](vectors.md#instructions) has |
