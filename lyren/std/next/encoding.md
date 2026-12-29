# Bytes as texts

[Library modules of the next dialect](README.md)

A mail, a link or a configuration holds text alone. The modules here spell any bytes
with a few harmless characters and read them again.

For an XML document see [reading and writing XML](xml.md), including the
difference between literal text, quoted attribute values and references.

## Numbers in bytes

`env.std.encoding.binary` reads and writes the numbers of a file or of a network. A
format says which byte of a number stands first, so every function takes that order.

```text
$ cat page.lyr
let env.std.encoding.binary

let main :=
  | () -> (
    let data := bytes "\x12\x34\x56\x78";
    log (shown (binary.u32_at binary.big    0 data));
    log (shown (binary.u32_at binary.little 0 data));
    log (shown (binary.u32_at binary.big    1 data))
  )

let shown : option u32 -> string :=
  | some n -> "${n}"
  | none   -> "the bytes end first"
$ lyr exec page.lyr
305419896
2018915346
the bytes end first
value ()
```

| Function | Answer |
| --- | --- |
| `u16_at order at data`, `u32_at`, `u64_at` | The number in the two, four or eight bytes from an offset on, or `none` where the bytes end first |
| `put_u16 order n xs`, `put_u32`, `put_u64` | Puts the bytes of a number behind those that a vec has, or fails with `no_room` |

- `little` keeps the lowest byte first, as x86-64, Arm64 and WebAssembly do. `big` keeps
  the highest one first, as network protocols do.
- A reader never reads past the bytes. An offset near the largest number gives `none`
  as well, since the guard takes the width from the length and adds to the offset only
  after that.
- A writer puts one byte at a time. What it put before the room ended stays in the
  vec, so truncate the vec to drop a number that is there in part.

```text
u32_at order 0 (the bytes that put_u32 order n puts) = some n
u32_at big at data = u32_at little at (the same four bytes in the other order)
```

A [program](../../../tests/next/encoding/binary/binary_laws.lyr) tries four laws on 12
numbers in both orders: the readers give what the writers put, the bytes of `big` are
those of `little` turned around, `little` puts the lowest byte first, and a reader
gives `none` exactly where too few bytes are left.

The [cases](../../../tests/next/encoding/binary/cases.lyr) and the
[edges](../../../tests/next/encoding/binary/edges.lyr) have numbers and bytes that
Python's `int.from_bytes` and `to_bytes` give. The edges read next to the end of the
bytes and next to the largest offset, and refuse each byte of a writer in turn. The
[transcript](../../../tests/next/encoding/binary/transcript.txt) runs both with the
evaluator and as a native program, and ends with the error for a text in the place of
the bytes.

## Hexadecimal digits

`env.std.encoding.hex` spells each byte as two digits, as
[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648#section-8) does under the name base16.

```text
$ cat read.lyr
let env.std.encoding.hex

let main :=
  | () -> (
    log (hex.encode hex.lower (str.bytes "Hé"));
    log (read "48C3a9");
    log (read "48c3a");
    log (read "48 c3 a9")
  )

let read : str -> string / alloc :=
  | digits ->
    let text := with attempt hex.problem
      hex.text digits
    match text with
      | ok found -> found
      | err why  -> "[${digits}] ${hex.message why}"
$ lyr exec read.lyr
48c3a9
Hé
[48c3a] ends within a byte at offset 5
[48 c3 a9] has no hexadecimal digit at offset 2
value ()
```

| Function | Answer |
| --- | --- |
| `encode letters data` | The text of some bytes, with `lower` or `upper` letters |
| `text source` | The text whose bytes `source` spells |
| `into xs source` | Puts the bytes behind those of the vec `xs` |
| `fold step made source` | What `step` makes of the bytes, one after another |
| `byte_at at source` | The byte whose two digits stand at an offset |
| `digit letters n` | The digit of the lowest four bits of `n` |
| `message` | What a problem is in words |

All but `encode`, `digit` and `message` fail with a `problem`, which has the offset `at`
and what is wrong there:

| `what` | Text |
| --- | --- |
| `unfinished` | It ends behind the first digit of a byte |
| `stray` | Something else stands in the place of a digit |
| `no_text` | `text` alone: the bytes are no UTF-8. The digits of the first wrong byte stand at `at` |
| `no_room` | `into` alone: the provider of the vec gives no more room |

- Digits count in either case. A blank, a line end, a `:` between two bytes and a `0x`
  in front do not belong to the format, so a program takes them off itself, with
  `text.replace` or `text.drop_start "0x"`.
- Bytes that are no text go into a vec of the caller, whose arena says how much a
  stranger may send. `vec.view xs` lends them as `bytes`, which `fs.write` takes.
  `bytes` own nothing, so no function here can give new ones back.
- `fold` stops at the first problem. The steps before it have run, and `into` leaves
  their bytes in the vec.
- `digit` and `byte_at` are for formats that hide a byte in a text, as `%2F` or `\x2f`.

```text
fold step made (encode letters data) = what step makes of the bytes of data
text (encode letters (str.bytes t)) = t
encode lower data = ascii.lower (encode upper data)
```

[cases.lyr](../../../tests/next/encoding/hex/cases.lyr) has the texts of the standard
and the damaged ones, and [long.lyr](../../../tests/next/encoding/hex/long.lyr) takes
300,000 bytes there and back as a native program. A native program with 256 MiB spells at most
1.3 MB in one run, since each digit takes one of its texts. The
[transcript](../../../tests/next/encoding/hex/transcript.txt) ends with the error for a
text in the place of the bytes.

## Quoted bytes

[`env.std.encoding.quote`](encoding/quote.lyr) puts any bytes between double quotes
on one ASCII line. For example, the bytes 97, 10 and 0 become `"a\n\x00"`.
A tab, line feed, carriage return, double quote and backslash become `\t`, `\n`,
`\r`, `\"` and `\\`. Other printable ASCII bytes stand for themselves. Every
other byte takes `\x` and two lowercase hexadecimal digits.

| Call | Result |
| --- | --- |
| `quote.width data` | The byte count including both quotes, as a `u64` |
| `quote.encode data` | A string of that length |
| `quote.into row at data` | `some stop` after writing the same bytes to the mutable slice from `at` up to but excluding `stop`, or `none` without writing if they do not fit |
| `quote.decode data` | `ok` with a vec of the original bytes, or `err at` at the first invalid byte |

Both inputs to the [round trip](../../../tests/next/encoding/quote/cases.lyr) are
byte slices. Use `str.bytes (string.view text)` to read the string that `encode`
returns. The reader accepts either case of hex digit. A missing byte gives the
length of the input. Anything after the closing quote fails at its first byte.
Only `encode` and `decode` allocate and can fail with `oom`.

The [S0 suite](../encoding/texts_spec.lyr) keeps the same spellings, error offsets
and write at offset one. Its writer stops the program on a short destination.

## Base64

`env.std.encoding.base64` spells three bytes with four signs, as
[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648#section-4) does, so a text grows by a
third and not to twice its size.

```text
$ cat read.lyr
let env.std.encoding.base64

let main :=
  | () -> (
    log (base64.encode base64.standard (str.bytes "Hé?!~~"));
    log (base64.encode base64.url (str.bytes "Hé?!~~"));
    log (read "SMOpPyF+fg==");
    log (read "SMOpPyF+fg");
    log (read "SMOp PyF+fg==")
  )

let read : str -> string / alloc :=
  | signs ->
    let text := with attempt base64.problem
      base64.text base64.standard signs
    match text with
      | ok found -> found
      | err why  -> "[${signs}] ${base64.message why}"
$ lyr exec read.lyr
SMOpPyF+fg==
SMOpPyF-fg
Hé?!~~
[SMOpPyF+fg] ends too early at offset 10
[SMOp PyF+fg==] has no sign of its form at offset 4
value ()
```

| Form | Signs beside letters and digits | Last group |
| --- | --- | --- |
| `standard` | `+` and `/` | Always four signs, with `=` for those that no byte needs |
| `url` | `-` and `_`, which a link and the name of a file may have | As short as it comes |

| Function | Answer |
| --- | --- |
| `encode form data` | The text of some bytes |
| `add form data page` | Puts it into a [builder](builder.md) |
| `text form source` | The text whose bytes `source` spells |
| `into form xs source` | Puts the bytes behind those of the vec `xs` |
| `message` | What a problem is in words |

`text` and `into` fail with a `problem`, which has the offset `at` and what is wrong
there:

| `what` | Text |
| --- | --- |
| `stray` | Something else stands in the place of a sign, or something follows the last group |
| `unfinished` | It ends within a group |
| `loose_bits` | The last sign of the text has bits that no byte takes. An encoder leaves them 0 |
| `no_text` | `text` alone: the bytes are no UTF-8, from the one that starts in the sign at `at` on |
| `no_room` | `into` alone: the provider of the vec gives no more room |

- Each row of bytes has one text in each form, so two texts that differ mean different
  bytes. That is why `loose_bits` and missing fillers are problems.
- A line end is a `stray`. A mail breaks its lines after 76 signs, so join them first.
- `into` puts up to 768 bytes into the vec at once and leaves there what came before
  the problem.

```text
into form xs (encode form data) puts data behind xs
text form (encode form (str.bytes t)) = t
```

The [cases](../../../tests/next/encoding/base64/cases.lyr) have the texts of the RFC and
the damaged ones. They also read each whole alphabet as the values 0 through
63 in order. Each alphabet has a constant 256-entry `u32` inverse table. A sign
with value k has entry k. `0xffffffff` rejects every other byte, including
non-ASCII bytes at the beginning of a character, so packing four entries needs
no subtraction. Because every emitted sign and `=` filler is ASCII, the writer
appends each run directly into the builder without re-validating UTF-8.
[long.lyr](../../../tests/next/encoding/base64/long.lyr) spells each
part of a row of 45 bytes in both forms and gets it back, and compares the texts with
those of Python. [signs.lyr](../../../tests/next/encoding/base64/signs.lyr)
checks each position against the alphabets of RFC 4648. It tries every
last sign for loose bits and checks the bytes and error offsets around
the end of a 768-byte run. The reader decodes four groups into scratch
space and appends only the prefix before the first bad or padded group.
It uses the same packed words to locate that group, so no complete group
has to be decoded again. The reader loads eight signs together and the writer
stores eight together so native code can share address checks. Once the input
or the output has room for fewer than four groups, the writer finishes up to
three whole triples in a separate loop. They still go into the same append.
A refusal of the final padded group leaves those triples in the builder.
The tests put a bad sign at each of the 16 positions with more input behind it. When a
block has a bad sign, [cases.lyr](../../../tests/next/encoding/base64/cases.lyr)
checks that the reader tries to append the complete groups before reporting
the sign, even when the vec has no room for those groups. The
[transcript](../../../tests/next/encoding/base64/transcript.txt) runs them.

## Blocks with a label

`env.std.encoding.pem` has the form in which certificates and keys stand in a file,
which RFC 7468 defines. A block is a line with `-----BEGIN` and a label, the bytes in
Base64 with 64 signs to a line, and a line with `-----END` and the same label.

```text
$ cat page.lyr
let env.std.(encoding.base64, encoding.hex, encoding.pem)

let main :=
  | () -> (
    let made := pem.encode "GREETING" (str.bytes "hello, world");
    log made;
    let whole := "a note\n${made}the rest";
    match pem.find (string.view whole) with
      | some (label, body, rest) -> log "${label}: ${read body}, then ${rest}"
      | none -> log "no block"
  )

let read : str -> string / alloc :=
  | body ->
    let room := arena 64
    let xs : vec u8 := mut (vec.empty_in room ())
    let read := with attempt base64.problem
      pem.into xs body
    match read with
      | ok _  -> hex.encode hex.lower (vec.view xs)
      | err _ -> "no Base64"
$ lyr exec page.lyr
-----BEGIN GREETING-----\naGVsbG8sIHdvcmxk\n-----END GREETING-----\n
GREETING: 68656c6c6f2c20776f726c64, then the rest
value ()
```

| Function | Answer |
| --- | --- |
| `encode label data` | The text of one block |
| `add label data page` | Puts a block behind what a builder has |
| `find text` | `some (label, lines, rest)` for the first whole block, or `none` |
| `into xs lines` | Puts the bytes of the lines of a block behind those that a vec has, or fails with the problem of `base64` |

- `find` passes what stands before a block, as the notes that people put around a
  certificate. It passes a start without its end too, and a start or an end that is
  no whole line. Lines with another start in them are no block, and the search goes on
  from that start. Call it again with the rest for the next block.
- A text of many starts without an end costs the square of its length, since `find`
  looks for the end again from each start.
- `into` takes lines that end with a line feed or with a carriage return and a line
  feed, and blanks at the ends of a line. Each line holds whole groups of four signs,
  as every writer makes them. After a line with a filler only blank lines may come.
- The offset of a problem counts from the start of the lines.
- The headers of RFC 1421, as `Proc-Type`, are not read. `into` reports their first
  sign that is none of Base64.
- The label of `encode` is the caller's. One with a line feed or five hyphens makes a
  text that `find` reads otherwise.

```text
find (encode label data) = some (label, lines, "") and into gives data for lines
```

A [program](../../../tests/next/encoding/pem/pem_laws.lyr) tries five laws on 8 blocks
with three labels. Among them: each line but the last has 64 signs, and `find` gives
two blocks after each other.

The [cases](../../../tests/next/encoding/pem/cases.lyr) use signs that Python's `base64`
gives. The [transcript](../../../tests/next/encoding/pem/transcript.txt) runs them with
the evaluator and as a native program, and ends with the error for bytes in the place
of a text.

## Texts inside of HTML

`env.std.encoding.html` writes a text so that a page shows it and reads none of it as
markup.

```text
$ cat page.lyr
let env.std.encoding.html

let main :=
  | () -> (
    log (html.encode       "1 < 2 && \"x\" > y");
    log (html.encode_value "1 < 2 && \"x\" > y");
    log (html.entity       60);
    log (html.entity       39)
  )
$ lyr exec page.lyr
1 &lt; 2 &amp;&amp; \"x\" &gt; y
1 &lt; 2 &amp;&amp; &quot;x&quot; &gt; y
&lt;
&#39;
value ()
```

| Function | Answer |
| --- | --- |
| `encode text` | The text for the content of an element, with an entity for `&`, `<` and `>` |
| `encode_value text` | The text for the value of an attribute in quotes or in apostrophes, with `&quot;` and `&#39;` too |
| `entity code` | What stands for one character: a name for these four, and a number as `&#39;` for any other |

- A value belongs between quotes or apostrophes. Without them a blank ends it.
- `encode` is not for the content of `script` and `style`. A browser reads no entity
  there, and a quote or a backslash that stays can end a text of the script.
- `entity` gives `&#65533;`, the replacement character, for a number whose reference a
  reader takes for another character or for none. These are the controls except tab,
  line feed, form feed and carriage return, the numbers from 127 to 159, the halves of
  a pair of UTF-16, the numbers that Unicode keeps free, and all past 1114111.
- The S0 library leaves an apostrophe in a value and numbers every code.
- `encode` writes an entity again: `&amp;` becomes `&amp;amp;`. Encode a text once.
- Nothing here reads entities. A reader needs the table of their names.
- The four characters are one byte each, so a character of more bytes stays whole.

```text
encode_value t = encode t, if t has no quote and no apostrophe
encode t = t, if t has none of & < >
```

A [program](../../../tests/next/encoding/html/html_laws.lyr) tries seven laws on 10
texts and 16 numbers. Among them: the length of `encode t` follows from the characters
of `t`, and the entities of two characters that a reader takes differ.

The [cases](../../../tests/next/encoding/html/cases.lyr) have the texts that Python's
`xml.sax.saxutils.escape` gives, and the numbers that its `html.unescape` reads as the
same character. The
[transcript](../../../tests/next/encoding/html/transcript.txt) runs them with the
evaluator and as a native program, and ends with the error for bytes in the place of a
text.

## Texts inside of a URL

`env.std.encoding.percent` writes a text for any part of a URL, as RFC 3986 does in its
section 2.1. Letters, digits and `-`, `.`, `_`, `~` stay. Every other byte is `%` and
two hexadecimal digits.

```text
$ cat page.lyr
// The program of the page: a name goes into a query, and two queries are read.
let env.std.(encoding.hex, encoding.percent)

let main :=
  | () -> (
    let name := percent.encode "caf\u{e9} & tea/2";
    log "https://example.org/search?q=${name}";
    log (read "caf%C3%A9%20%26%20tea%2f2");
    log (read "100%")
  )

let read : str -> string / alloc :=
  | source ->
    let text := with attempt hex.problem
      percent.text source
    match text with
      | ok found -> found
      | err why  -> "${source} ${hex.message why}"
$ lyr exec page.lyr
https://example.org/search?q=caf%C3%A9%20%26%20tea%2F2
café & tea/2
100% ends within a byte at offset 4
```

| Function | Type | Answer |
| --- | --- | --- |
| `encode t` | `str -> string` | The text for a URL, with capitals in the digits |
| `into xs t` | `mut {r} (vec u8) -> str -> () / alloc, state r, fail hex.problem` | Puts the bytes that `t` stands for behind those of `xs` |
| `text t` | `str -> string / alloc, fail hex.problem` | The text that `t` stands for |

- A problem is the one of `hex`, and `hex.message` says it in words. Its offset is
  that of the wrong digit in the text. For bytes that are no text it is the offset in
  the bytes.
- A `%` without two digits behind it is a problem. Python's `unquote` leaves it as it
  is.
- A `+` stays a `+` in both directions. The forms of HTML write a blank that way, and
  a URL does not.
- `encode` writes every reserved character with a `%`, also `/` and `:`. Encode the
  parts of a URL one by one and put the marks between them.
- `encode` takes a text. Nothing here writes bytes that are no text.
- The time of `encode` grows with the length of the text.
  [long.lyr](../../../tests/next/encoding/percent/long.lyr) writes and reads 300,000
  bytes as a native program. The evaluator has a limit on the bytes of texts and stops
  far below that.

```text
text (encode t) = t
encode (x + y) = encode x + encode y
```

A [program](../../../tests/next/encoding/percent/percent_laws.lyr) tries five laws on
10 texts. The [cases](../../../tests/next/encoding/percent/cases.lyr) have the texts
that Python's `urllib.parse.quote` gives with no safe character. The
[transcript](../../../tests/next/encoding/percent/transcript.txt) runs them with the
evaluator and as a native program, and ends with the error for bytes in the place of a
text.
