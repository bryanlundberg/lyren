# Mail

[Library modules of the full dialect](README.md)

## Quoted-printable

[`env.std.encoding.mime.quoted`](encoding/mime/quoted.lyr) reads and writes
quoted-printable as used in [the letter example](../examples/letter.lyr).
Both sides of a transfer may contain bytes outside UTF-8.

| Call | Result |
| --- | --- |
| `encode data input` | An ASCII string that decodes to the original bytes |
| `encode lines input` | The same with LF and CR LF written as CR LF |
| `fold step initial input` | The result of visiting the decoded octets in order |
| `size input` | The decoded length in bytes, without storing the result |
| `into out input` | Append the decoded bytes to a mutable byte vec |

The writer leaves printable ASCII except `=` alone. A tab or space can also
stand as it is unless it ends the input or precedes a hard break. Other bytes
take three columns, an equals sign and two uppercase hexadecimal digits.
The writer reserves column 76 for a soft break. It never splits an escape.

The reader accepts either case for a digit. It drops literal trailing tabs
and spaces but keeps encoded ones. It preserves hard line endings. An equals
sign followed by optional spaces and tabs and then LF or CR LF contributes
nothing. A space before such a sign stays. Thus `a=20` has two bytes and
`a ` has one.

The step takes its accumulator, the input byte offset and the decoded byte.
A raw byte above 127 passes through. A broken escape, bare CR or other
unexpected control fails with `malformed at`. A refused vec append fails
with `no_room at`. Both offsets point to the start of the spelling.
Earlier appends and effects of the callback stay in place. Only `into`
needs a provider for a growing vec.

The [cases](../../../tests/next/encoding/mime/quoted.lyr) use spellings from
the [S0 suite](../encoding/mime/spec.lyr), check all 256 bytes in a round
trip and exercise both failures after a valid prefix.
