# Partial input

Treat two bytes as a single record. Return the larger byte on success and a separate case when input ends too soon.

:::hint What if only one byte arrives?
Give the program just A, without a newline. Which symbol will it print when the second read leads to `missing`?
:::

```lyren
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

let first_two :=
  | () : result -> (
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

let larger :=
  | (a b : u32) : u32 -> match a < b with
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

## Final exercise — distinguish a short record {#project}

Keep `first_two` and `larger` intact. Print a leading `+` only on success. Write down the expected output for `A`, `AZ` and `??` before changing the program.

Replace the expression after `complete n` with `(let _ := write 43; write n)`. Expect `?`, `+Z` and `+?` respectively. Leave the final newline outside the match because both cases need it.

Continue to [Borrowed slices](/learn/native/) to check for two available bytes before reading either one.

## Sources {#section-4}

:::sources
[S0 · Patterns](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[Frame parser](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/frames.lyr)
:::
