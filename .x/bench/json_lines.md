# JSON Lines

[Benchmarks](README.md)

[json_lines.lyr](json_lines.lyr) reads one UTF-8 line at a time from standard
input. It passes each line through [the JSON reader](../../lyren/std/next/json.md)
and looks up `/message/usage`. The two totals count the integer fields
`input_tokens` and `output_tokens`. An absent or non-integer field contributes
zero. A malformed record or a missing path adds one to the skipped count.
The scanner lends each line until the next read. Only the four counters pass
from one record to the next.

## Make the input

Run from the root after [boot](../setup.md). Use `jq` to make 100,000 synthetic
lines. In each group of 40, the first has no usage, the second is malformed
and the other 38 carry two counters and some unrelated fields.

```sh
jq -nr '
  range(100000) as $i |
  if $i % 40 == 0 then
    {"type":"user","message":{"role":"user","content":"ping"}} | tojson
  elif $i % 40 == 1 then "{invalid"
  else
    {type:"assistant", timestamp:"2026-12-25T14:01:30.037Z", message:{
      id:"msg_\($i)", model:"sample", role:"assistant",
      content:[{type:"text", text:"An example with UTF-8 日本語"}],
      usage:{
        input_tokens:(13 + $i % 300), output_tokens:(3 + $i % 60),
        cache_creation_input_tokens:2, cache_read_input_tokens:130
      }
    }} | tojson
  end
' > .work/usage.jsonl
```

The file has 29,002,059 bytes. The expected counts come from the generator.
Each included index `i` contributes `13 + i % 300` and `3 + i % 60`.

```sh
lyr=$(cat .work/boot-path)
"$lyr" build --dialect full .x/bench/json_lines.lyr --out .work/json_lines
printf 'rows=95000 input=15472900 output=3132140 skipped=5000\nvalue ()\n' > .work/want
.work/json_lines < .work/usage.jsonl > .work/got
cmp .work/want .work/got
```

## Read input through Coda on a Mac · 27 December 2026

A program that reads stdin used to miss Coda on Apple silicon, since the lifter only
wrote calls of Linux. It now
[calls the library of macOS](../../coda/lift/README.md#on-macos). Both columns are
`a6e6e5cbb`, the second one with that change. Three pairs alternated which ran first on
an Apple M3 Pro running macOS 27.2.1, with the input above and the expected output each
time.

| Median of 3 | Through `link` | Through Coda |
| --- | ---: | ---: |
| Elapsed time | 3.30 s | 0.16 s |
| Instructions retired | 52.93 billion | 4.46 billion |
| Cycles | 12.26 billion | 0.63 billion |
| Peak memory footprint | 1,606,064 bytes | 1,606,064 bytes |
| Executable size | 679,816 bytes | 116,408 bytes |

## Borrow plain pointer names · 27 December 2026

The JSON reader used to run two replacements for every part of a pointer.
It now notices a tilde as it finds the next slash. With no tilde it passes the
slice straight to the lookup. The [pointer tests](../../tests/next/encoding/json/find.lyr)
include a path with both kinds of escape and a multibyte key.

The same compiler built the program twice with the default native profile on
an Apple M3 Pro running macOS 27.2.1. Only `std/encoding/json.lyr` in the
installed library differed. The first build used that file from `8cca8aa0f`.
After one warm-up per binary, seven pairs alternated which ran first.
`/usr/bin/time -l` measured one process at a time with the same cached input.
Every run matched the expected output above.

| Measurement | Before | Borrowing plain names |
| --- | ---: | ---: |
| Median elapsed time | 4.29 s | 3.92 s |
| Range | 4.25–4.32 s | 3.89–3.93 s |
| Median instructions retired | 61.60 billion | 56.62 billion |
| Executable size | 679,816 bytes | 679,816 bytes |

The timing covers reading, parsing, lookup, addition and printing the totals.
It excludes input generation, compilation and any discovery of files.

## Append each member once, through Coda · 28 December 2026

The reader used to put the items of an array and the members of an object in front of a
list and then turn it round, so it made each cell twice. It now writes each one where
the list ends, through a loan of that place.

`lyr build` made each program twice through Coda on an Apple M3 Pro running macOS
27.2.1. Only `std/encoding/json.lyr` in the installed library differed, and the first
build used the one of `c5cb7a96c`. After one warm-up per binary, nine pairs alternated
which ran first. The host was busy, with a load average from 168 to 188, so the
instructions say more than the cycles. Every run printed the same text.
[documents.lyr](std/documents.lyr) reads one text with 100,000 objects and writes it
again.

| Median of 9 | Before | Appending |
| --- | ---: | ---: |
| `json_lines`, instructions retired | 4.709 billion | 4.207 billion |
| `json_lines`, cycles | 771 million | 670 million |
| `json_lines`, maximum resident set | 2,195,456 bytes | 2,211,840 bytes |
| `documents`, instructions retired | 3.994 billion | 3.744 billion |
| `documents`, cycles | 740 million | 688 million |

The executables have as many bytes as before.

## Read each digit once and ask less for blanks · 28 December 2026

The reader found the end of a number and then had `f64.parse` read the digits of a
fraction again. Now one loop makes a whole number of the digits on both sides of the
point, and the nearest `f64` comes from that. A name brings its mark and the place of its
value along, and only a place with a blank costs a call that skips blanks.

`lyr build` made each program twice through Coda on an Apple M3 Pro running macOS
27.2.1. Only `std/encoding/json.lyr` and `std/encoding/json/names.lyr` differed, and the
first build used those of `b5774a04d`. Nine pairs alternated which ran first, and every
run printed the same text. The load average was above 200, so the instructions say more
than the cycles. [documents.lyr](std/documents.lyr) reads one text with 100,000 objects
and writes it again.

| Median of 9 | Before | After |
| --- | ---: | ---: |
| `json_lines`, instructions retired | 3.489 billion | 3.317 billion |
| `json_lines`, cycles | 556 million | 522 million |
| `documents`, instructions retired | 3.071 billion | 2.977 billion |
| `documents`, cycles | 569 million | 546 million |

An array of 30,000 fractions takes 12 % fewer instructions to read and write, and one of
60,000 whole numbers 4 % fewer. The executables have as many bytes as before.

A program and what it needs of the library share
[65,520 nodes](../../lyren/syntax/README.md#limits-and-cost). The reader takes about 1 %
of them more than before.
