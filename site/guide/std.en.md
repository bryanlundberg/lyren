# Using std

Turn `Hé` into six hexadecimal digits and read it back. Then unpack compressed bytes, which can fail in more ways.

## Find the module behind the import {#dialect}

Open [read.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/read.lyr). It says `let env.std.encoding.hex`. The definition of `hex.encode` depends on the dialect of the file that calls it.

The directory of the file decides the dialect. The [configuration for tests/next](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/.config.lyr) selects the full dialect. Its [hex module](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/encoding/hex.lyr) takes a choice of letter case followed by bytes. A program in S0 with the same import gets [another module](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/encoding/hex.lyr) until the library has moved.

A module that has moved has one version. `env.std.compress.deflate` is [one of them](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/compress/deflate.lyr), and its [configuration](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/compress/.config.lyr) says `dialect := full`.

Keep the files in place for the first run. The [driver](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md) consults the enclosing configuration unless you explicitly select a dialect.

## Run the round trip {#run}

After [building the toolchain](/learn/boot/), use Bash at the root of the checkout. The first command reads the path of the driver that the build produced.

```text
lyr=$(cat .work/boot-path)
"$lyr" exec tests/next/encoding/hex/read.lyr
```

Compare the first four lines with the [recorded run](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/transcript.txt). The evaluator and the native program log the same lines.

```text
48c3a9
Hé
[48c3a] ends within a byte at offset 5
[48 c3 a9] has no hexadecimal digit at offset 2
```

The transcript ends this run with `value ()` and status zero. The last two messages came from the program itself. It handled both failures and returned normally.

## Follow the bytes through the call {#bytes}

Here is the entry point from the full example. The helper `read` appears below.

```lyren
let env.core.effect.(log)
let env.core.text.(str)
let env.std.encoding.hex

let main :=
  | () -> (
    log (hex.encode hex.lower (str.bytes "Hé"));
    log (read "48C3a9");
    log (read "48c3a");
    log (read "48 c3 a9")
  )
```

Read the first call from the inside out. `str.bytes` lends the UTF-8 bytes of the string. In hex, `H` contributes `48` and `é` contributes `c3 a9`. Each byte contributes two digits. The spaces here mark boundaries on paper. The encoder writes all six digits together.

Try changing `hex.lower` to `hex.upper` on paper. The first line becomes `48C3A9`. The second call already mixes upper and lower case and recovers the same text. Letter case affects the spelling alone.

## Turn a failure into a message {#failure}

```lyren
let env.core.effect.(attempt)
let env.core.mem.(alloc)
let env.core.result.(err, ok)
let env.core.text.(str, string)
let env.std.encoding.hex

let read : str -> string / alloc :=
  | digits ->
    let text := with attempt hex.problem
      hex.text digits
    match text with
      | ok found -> found
      | err why  -> "[${digits}] ${hex.message why}"
```

The signature of `hex.text` lists `alloc` and `fail problem`. The handler `with attempt hex.problem` gives the match an `ok` or an `err`. Both arms produce a string, so only `alloc` remains in the signature of `read`.

Count from zero in the input digits. In `48c3a`, the final `a` is at position 4 and needs a partner at 5. In `48 c3 a9`, the reader finds a space where the next digit should be, at 2. The [test cases](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/cases.lyr) also try `0x66`. The reader accepts the first zero and stops at the `x` at 1.

## Reproduce a type error {#check}

In the same shell, check the deliberately invalid [text.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/text.lyr).

```text
"$lyr" check tests/next/encoding/hex/text.lyr
```

Expect N30 and exit status 1. The function receives `text : str` and passes it directly to `hex.encode hex.lower`. Repair the expression with `hex.encode hex.lower (str.bytes text)`. This mistake is visible before execution. Changing the characters in the string cannot fix the type of the argument.

## Unpack compressed bytes {#binary}

The next example holds three packed texts of its own.

```text
"$lyr" exec tests/next/compress/page.lyr
```

[page.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/compress/page.lyr) gives each of them to this function.

```lyren
let env.core.array.(vec)
let env.core.effect.(attempt, fail)
let env.core.failure.(oom)
let env.core.io.(println)
let env.core.mem.(alloc, arena, mut)
let env.core.result.(err, ok)
let env.core.text.(bytes, str, string)
let env.std.compress.deflate
let env.std.compress.deflate.(flaw)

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
```

The first text is `a rose is a rose is a rose`. The second one is the same without its last bytes, and the third one is no packed text at all. The program says so and goes on. Compare its lines with the [recorded run](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/compress/transcript.txt).

The number in `deflate.into 1000` is the most bytes that the program takes. A thousand packed bytes can stand for a million, so the function asks for that number. If the data is longer, the error is `too_large`.

`deflate.into` gives bytes and not a text. `str.from_utf8` checks them, and only then does the program have a `str`.

## Exercise — keep a valid prefix {#exercise}

A vec already holds the byte `0a`. Append the digits `0b0` with `hex.into`. There is room for another byte. Which offset will the error report? What will `hex.encode hex.lower (vec.view xs)` show afterwards?

## Solution — count completed pairs {#solution}

The first pair adds `0b`. The last zero needs a digit at offset 3 of the new input. The vec now holds two bytes, so encoding it gives `0a0b`. If there is room, retrying the entire corrected input on this same vec will append a second copy of `0b`.

Check the `vecs` function in [cases.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/cases.lyr) or run `"$lyr" exec tests/next/encoding/hex/cases.lyr`. The [reader contract](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/encoding.md) explains which changes survive a failure. If the caller needs all or nothing, decode into a fresh vec and use it only on success.

Continue with [CSV and text tables](/learn/std-data/) to handle whole rows. The [standard library map](/learn/library/) covers more full-dialect modules.
