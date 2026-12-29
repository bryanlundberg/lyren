# Mail

[Library modules of the full dialect](README.md)

## Header fields

[`env.std.encoding.mime.fields`](encoding/mime/fields.lyr) reads through
the first empty line. It accepts CR LF and LF. The
[letter example](../examples/letter.lyr) uses the index behind that empty
line to keep the body, including any later empty lines.

- `parse joined text start` returns `ok (pairs, after)` or `err problem`.
  Both indices count bytes from the start of the original text. The names
  and values are owned strings in input order. A space or tab begins a
  continuation. It contributes one separating space between nonempty pieces.
  Use `refused` instead of `joined` for HTTP.
- `value_of key pairs` gives the first match, even an empty value.
  `values_of key pairs` gives all matches. ASCII case in names is immaterial.
- `fold mode step initial bytes start` works on arbitrary bytes. The step
  receives the accumulator and one physical line. Use `start..colon` for
  the name and `first..last` for the trimmed value. Both ranges exclude the
  end. An empty name range means continuation. The step can observe a valid
  prefix before a later error. Success gives the accumulator and body index.
- A problem has `at`, the first unexpected byte offset, and `flaw`.
  `no_end` means the input may be incomplete. Use `explain` for a message.
- `encode pairs` writes one CR LF per field and a final empty line. A bad
  token or a control character other than a tab in a value gives `err index`
  with the zero-based field number. The writer does no line wrapping.

The [field tests](../../../tests/next/encoding/mime/fields.lyr) include
non-UTF-8 input, duplicates, missing terminators and refused output.

## Media types

[`env.std.encoding.mime.media`](encoding/mime/media.lyr) reads a single
Content-Type or Content-Disposition value. `parse text` gives `ok it` with
`it.name` and `it.parameters`, or `err at` with the first wrong byte offset.
A malformed suffix rejects the entire field. Parameters keep their order.
Empty sections between semicolons are skipped.

`parameter key it` gives the first value with that name, ignoring ASCII
case. In `attachment; filename="a;b.csv"`, the semicolon is part of the
filename. A backslash inside quotes escapes the next character. Names are
lowercased, values keep their spelling and extended parameters such as
`filename*` stay separate.

`text_of it` quotes empty values and values outside the token alphabet.
Use `fields.encode` to check the complete line before writing it.
The [media tests](../../../tests/next/encoding/mime/media.lyr) include the
reference examples from the [S0 suite](../encoding/mime/spec.lyr).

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
