# Partial input

Treat two bytes as a single record. Return the larger byte on success and a separate case when input ends too soon.

:::hint What if only one byte arrives?
Give the program just A, without a newline. Which symbol will it print when the second read leads to `missing`?
:::

```lyren
let env.core.bool.(false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)

let result := (
  | complete u32
  | missing
)

let main :=
  | () -> (
    let _ := match first_two () with
                // ^?
      | complete n -> write n
      | missing    -> write 63;
    write 10
  )

let first_two : () -> result :=
  | () -> (
    let a := read 0;
    match a with
      | 4294967295 -> missing
      | _ -> (
        let b := read 0;
        match b with
          | 4294967295 -> missing
          | _          -> complete (larger a b)
      )
  )

let larger : u32 -> u32 -> u32 :=
  | a b -> match a < b with
    | true  -> b
    | false -> a

```

:::play packets
Open in Playground
:::

## Run it {#section-1}

Set standard input to `AZ`. Expect `Z` followed by a line break.

## Make failure visible in the type {#section-2}

The type `result` has two alternatives. Only `complete` carries a number. When the first byte is missing, the function finishes before requesting a second one.

With `AZ`, the two reads yield 65 and 90. The function returns `complete 90`. Only `main` decides how to display that value or what to print for `missing`. Extra bytes are deliberately ignored.

## Try a change {#section-3}

Run with just `A` and no trailing newline. Repeat with `A` followed by a newline. Can a single printed letter count as a complete record?

:::answer Check your answer
Without a newline the second read sees the end of input and you get `?`. With a newline the second byte is 10. The larger of 65 and 10 is 65, so you get `A`. Try extending `result` with an `empty` case to distinguish zero bytes from one.
:::

## Work backwards from the output {#cases}

Try `AZ`, `ZA`, `ZZ` and `AZ!` with no trailing newline. All four produce `Z`. The program takes the larger of the first two bytes, so neither their order nor the trailing `!` affects the result.

Compare `?` with `??` next. The first input gives `missing` and the second gives `complete 63`. Both print `?`. The result type preserves information that the display discards.

## Find the read that failed {#short-read}

Trace the [two reads](#section-2) with an empty input. The first call returns `4294967295`. The outer match selects `missing` and skips the entire branch that binds `b`. With just `A`, the first call returns 65 and the inner match sees the end of input. Both paths reach the same arm in `main`. By then it is too late to tell which read failed.

To finish the `empty` variation, add `| empty` to `result` and change only the outer end-of-input arm to return `empty`. In `main` add `| empty -> write 48` before the `missing` arm. Empty input now prints `0`, a lone `A` prints `?` and `AA` prints `A`. If both short inputs print `0`, inspect the inner arm first.

## Catch a byte that slipped through {#sentinel}

Suppose you remove the inner match and always return `complete (larger a b)`. The test with `AZ` still passes. Try `A` alone. The comparison `65 < 4294967295` is true, so `larger` returns the end marker. The call to `write` [traps on values above 255](/learn/reading/#io).

Why did Check allow the comparison? Both numbers fit in `u32`, the input type of `larger`. The two matches establish a narrower fact. On the path to `complete`, both numbers came from successful byte reads. Restore the inner match before comparing them.

## Locate the missing comma {#frame-end}

The [frame parser](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/frames.lyr) reads a decimal length, a colon, the data and a comma. Count positions from zero in `2:AZ,`. The payload starts at 2 and the comma belongs at 4. In `payload_at`, the three remaining bytes cover two data bytes and one delimiter. The parser prints `AZ` and resumes at 5.

Remove the comma. Only two bytes remain, so the parser reports `frame past the input` at byte 2, where the payload starts. Replace the comma with `!` instead. Now three bytes remain and the parser can inspect byte 4. It reports `no comma` there. The different offsets tell you which check ran first.

## Workshop — investigate a stalled batch import {#batch-import}

Open [Framed input](/playground/?example=frames) and run the supplied input. The first line is `5:hello,5:lyren,` and the second is `12:cut short,` with no trailing newline. The destination has already received the first two records. What should you repair and where should you resume sending?

The first two output lines read `hello` and `lyren`. The third reads `error at byte 20: frame past the input`. Each of the first two records occupies eight bytes, with no newline between them. After `frames` skips the following LF, the third length starts at offset 17. Its payload starts after `12:` at offset 20. Resending from the reported offset would leave out the length field.

## Retry just the repaired record {#batch-retry}

The text `cut short` takes nine bytes including the space. Suppose the sender confirms that this is the entire payload. Replace the input with the single record `9:cut short,`. Expect only `cut short` and a newline. The length now takes one digit, so even a repair in the original batch moves the payload back to offset 19.

Each time `frames` receives a `payload`, it writes the contents immediately. Replaying the whole batch to a destination that appends records would duplicate the first two. If the batch must pass validation as a unit, keep the input, check every record once and walk it again to produce output only after success. The extra pass prevents a late format error from leaving the recipient with a partial batch.

## Can you guess where the next record starts? {#batch-delimiters}

Test the idea of skipping to the next comma after an error against a valid input, `3:a,b,1:X,`. The first payload is `a,b` at offsets 2 through 4. Splitting at the comma at 3 would make you read the next length starting at `b`. Following the length puts the delimiter at 5 and gives two output lines, `a,b` and `X`.

Replace the comma at 3 with one LF. The payload length stays the same, yet the display now spans three lines, `a`, `b` and `X`. Using output lines as a receipt count would mislead you on a retry. Count one record each time the parser takes the `payload` branch.

## Exercise — find the limit that suppresses even the first success {#batch-capacity}

On paper, predict the output for `1:A,` followed by 1020 LF bytes, then by 1021 LF bytes instead. The first record is valid in both cases.

At 1024 bytes total, the next read in `fill` reaches the end of input. The call to `frames` writes `A` and a newline and skips the remaining LFs. With one extra byte, `fill` returns 1025 without storing that byte. The only output from `main` is `input over 1024 bytes` and a newline. Parsing never starts.

## Final exercise — distinguish a short record {#project}

Keep `first_two` and `larger` intact. Print a leading `+` only on success. Write down the expected output for `A`, `AZ` and `??` before changing the program.

Replace the expression after `complete n` with `(let _ := write 43; write n)`. Expect `?`, `+Z` and `+?` respectively. Leave the final newline outside the match because both cases need it.

Continue to [Borrowed slices](/learn/native/) to check for two available bytes before reading either one.

## Sources {#section-4}

:::sources
[S0 · Patterns](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[Frame parser](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/frames.lyr)
:::
