# Compression

Smaller forms of bytes, and what they stand for. Each format is a module, as
`env.std.compress.deflate`. The data comes last, so a pipe carries it.

| Function | Answer |
| --- | --- |
| `deflate.decode limit packed` | What a whole stream of RFC 1951 stands for |
| `deflate.explain flaw` | A few words for what is wrong |

Nobody has to trust packed bytes. Unpacking answers with one of these, and it
never stops the program:

| Answer | When |
| --- | --- |
| `means data` | The bytes are whole |
| `wrong cut` | They end too early. Every shorter part of good packed bytes gives this |
| `wrong (damaged at)` | The byte at this index, or one shortly before it, cannot stand there |
| `wrong too_large` | The data is larger than the limit |

The limit is the most bytes that the program is ready to hold. It needs one,
since a thousand packed bytes can stand for a million.

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.std.compress.deflate
let env.std.io.print

let tell : bytes -> u32 :=
  | packed -> match deflate.decode 1000 packed with
    | deflate.means data -> print.line data
    | deflate.wrong why  -> deflate.explain why |> print.line

let main : u32 -> u32 :=
  | _ -> (
    let _ := tell "KT(\xca/NU\xc8,VHDc\x01\x00";
    let _ := tell "KT(\xca/NU";
    tell "\x07"
  )
```

It prints this:

```
a rose is a rose is a rose
the packed bytes end too early
the packed bytes are damaged
```

## What the suite leaves

`lyr test --mutate //std/compress:spec` reports 40
[survivors](../../test/mutation.md#the-report). None of them changes an answer:

| Survivors | Why no case can notice them |
| --- | --- |
| 8 results, as the 0 at the end of `moved`, and the input of `prepare` | Every caller drops them |
| 4 sizes: a room of 321 bytes, 65 and 20 bytes set to 0, 513 short entries | The byte or the entry more is written again before anything reads it |
| 4 changes that leave short entries out | An entry of 0 sends `meaning` to `walk`, which gives the same in more steps |
| 4 changes of a value that `match` takes and no arm reads | The arms ask only their conditions |
| 11 checks, as `cut` in `blocks` and `crossed` in `build` | A later check gives the same answer, since the bits past the end are 0 and a code with too many symbols has no count that fits |
| 7 changes in `low.load` | The slower way gives the same bits, and its fourth byte is past the end |
| 2 changes of the missing code in `lengths` | The code of the lengths is whole, so every pattern has a code |

A code with one symbol keeps the place of an older code in the room. The stream
`one_distance` of the suite has two such codes for that reason. The change that
gives `walk` a wrong start for the short entries counts as `endless` and is
noticed only by its steps.
