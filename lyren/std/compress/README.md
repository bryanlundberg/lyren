# Compression

[deflate.lyr](deflate.lyr) · [huffman.lyr](huffman.lyr) · [Suite](spec.lyr) · [Standard library](../README.md)

Smaller forms of bytes, and what they stand for. `env.std.compress.deflate` unpacks
DEFLATE of RFC 1951, the form inside of gzip, zlib, ZIP and PNG.

```text
$ cat page.lyr
// The program of the page: what three packed texts of a server stand for.
let env.core.array.(vec)
let env.core.effect.(attempt, fail)
let env.core.failure.(oom)
let env.core.io.(println)
let env.core.mem.(alloc, arena, mut)
let env.core.result.(err, ok)
let env.core.text.(bytes, str, string)
let env.std.compress.deflate
let env.std.compress.deflate.(flaw)

let main :=
  | () -> (
    tell (bytes "KT(\xca/NU\xc8,VHDc\x01\x00");
    tell (bytes "KT(\xca/NU");
    tell (bytes "\x07")
  )

let tell : bytes -> () / alloc, fail oom, log :=
  | packed -> (
    let room := arena 1000;
    let xs   := mut (vec.empty_in room ());
    match with (attempt flaw) (deflate.into 1000 xs packed) with
      | ok ()   -> println (text_of (vec.view xs))
      | err why -> println "${deflate.explain why}"
  )

let text_of : bytes -> string :=
  | data -> match str.from_utf8 data with
    | ok text -> "${text}"
    | err at  -> "no text from byte ${at} on"
$ lyr exec page.lyr
a rose is a rose is a rose
the packed bytes end too early
the packed bytes are damaged
value ()
```

| Name | Type | Meaning |
| --- | --- | --- |
| `into limit xs packed` | `() / alloc, fail oom, fail flaw, state r` | Puts what a whole stream stands for behind the bytes of the vec `xs` |
| `stream limit xs start data` | `u32 / alloc, fail oom, fail flaw, state r` | The same for a stream that starts at a byte of the data. The answer is the index of the byte behind it. |
| `explain flaw` | `str` | A few words for what is wrong |

Nobody has to trust packed bytes. Whatever they are, unpacking ends, and it never stops
the program. It fails with one of these:

| Flaw | When |
| --- | --- |
| `cut` | The bytes end too early. Every shorter part of good packed bytes gives this |
| `damaged at` | The byte at this index, or one shortly before it, cannot stand there |
| `too_large` | The data is larger than the limit |

- The limit is the most bytes that the program is ready to take. It needs one, since a
  thousand packed bytes can stand for a million.
- After a failure `xs` has what it had before.
- `into` takes bytes behind the end of the stream as damage. A format that frames a
  stream, as gzip does, takes `stream` and reads on behind it.
- A raw stream has no checksum, so damage can go unnoticed. The formats around it have
  [one](../checksum/README.md).

## How it works

A stream is a row of blocks, and each has codes of its own, in which a frequent symbol
takes few bits. [huffman.lyr](huffman.lyr) makes such a code from the lengths of the
symbols alone. A table gives the meaning of the next nine bits at once, and only a longer
code is followed bit by bit.

The reader has one number for its place, the index of a bit, and looks at eight bytes
from there on. The unpacked bytes are the window for the copies, so nothing is held
twice. Each step takes a bit at least, so the number of bits bounds the steps, and the
type of `into` has no `diverge`.

## How it is tested

The [suite](spec.lyr) has streams of zlib and some made by hand, for each kind of block
and each flaw. It takes every shorter part of four streams and changes every bit of four
others, one at a time, and the answers are those of zlib.

Beside the suite, 18,000 streams that zlib had packed at all levels, most of them cut or
changed afterwards, gave the same answers as Python's `zlib` and the same places of the
damage as the S0 version before. For 693 KB that stand for 2 MB of words the program
takes 24 ms on an Apple M5 Pro, where the S0 version took 51 ms.

The [transcript](../../../tests/next/compress/transcript.txt) runs the program above with
the evaluator and as a native program.
