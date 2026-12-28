# Using std

Turn `Hé` into six hexadecimal digits and read it back. Then use the same import in an S0 program that needs the original bytes.

## Choose the example before the import {#dialect}

Open [read.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/read.lyr) and [packed.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/examples/packed.lyr). Both say `let env.std.encoding.hex`. Which definition of `hex.encode` should you look up?

Start with the location of the caller. The [configuration for tests/next](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/.config.lyr) selects the full dialect. Its [hex module](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/encoding/hex.lyr) takes a choice of letter case followed by bytes. The examples under `lyren/std/examples` use S0. Their [hex module](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/encoding/hex.lyr) takes just the bytes and writes lowercase digits.

Keep the files in place for the first run. The [driver](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md) consults the enclosing configuration unless you explicitly select a dialect. Moving an S0 example outside the workspace can put it in the full dialect even if you keep every line intact.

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

## Decode a compressed response in S0 {#binary}

The second example holds its own sample response. Redirect standard input from `/dev/null` so the program sees end of file immediately.

```text
"$lyr" exec lyren/std/examples/packed.lyr < /dev/null
```

The [S0 example](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/examples/packed.lyr) starts with two strings of digits joined by `copy.concat`. It recovers the compressed bytes with this binding.

```lyren
let env.std.encoding.hex

let packed := match hex.decode digits with
  | hex.means data -> data
  | hex.wrong _    -> ""
```

The program splits the bytes after the first ten, wraps both pieces as HTTP chunks and reads the response. Only after decompression do we see `Tea is served from two to four. Tea is served.` Check the [output](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/examples/transcript.txt) for `packed.lyr`.

The empty fallback is convenient for fixed sample data. For user input, keep the offset in `hex.wrong at`. The [S0 tests](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/encoding/spec.lyr) show why. An empty string is also a valid encoding of zero bytes.

## Exercise — keep a valid prefix {#exercise}

Back in the full dialect, a vec already holds the byte `0a`. Append the digits `0b0` with `hex.into`. There is room for another byte. Which offset will the error report? What will `hex.encode hex.lower (vec.view xs)` show afterwards?

## Solution — count completed pairs {#solution}

The first pair adds `0b`. The last zero needs a digit at offset 3 of the new input. The vec now holds two bytes, so encoding it gives `0a0b`. If there is room, retrying the entire corrected input on this same vec will append a second copy of `0b`.

Check the `vecs` function in [cases.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/cases.lyr) or run `"$lyr" exec tests/next/encoding/hex/cases.lyr`. The [reader contract](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/encoding.md) explains which changes survive a failure. If the caller needs all or nothing, decode into a fresh vec and use it only on success.

Continue with [CSV and text tables](/learn/std-data/) to handle whole rows in S0. The [standard library map](/learn/library/) covers more full-dialect modules.
