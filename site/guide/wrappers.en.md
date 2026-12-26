# Distinct types

A pitch and a volume can both be 65. Give them distinct types so passing a volume to a pitch function becomes a compiler error.

:::hint Can you swap the two 65s?
Try replacing `play note` with `play loud`. The type names let the compiler catch a mix-up between equal numbers.
:::

```lyren
let pitch := new u32

let volume := new u32

let main :=
  | () -> (
    let note := pitch 65;
     // ^?
    let loud := volume 65;
    let _    := play note;
    let _    := level loud;
    write 10
  )

let play :=
  | (pitch n : pitch) : u32 -> write n

let level :=
  | (volume n : volume) : u32 -> match n with
    | _ when n < 64 -> write 45
    | _             -> write 43

```

:::play wrappers
Open in Playground
:::

## Run it {#section-1}

Leave standard input empty. Expect `A+` followed by a line break.

## Introduce and remove a wrapper {#section-2}

The declaration `let pitch := new u32` introduces a distinct type. The expression `pitch 65` constructs a value. The pattern `pitch n` binds the number inside it to `n`.

The two functions use their numbers differently. `play` writes its byte as a letter. `level` writes a sign based on a threshold. The compiler can check the distinction even when the numbers are equal.

## Try a change {#section-3}

Pass `loud` to `play` and check the program. Then undo that edit and lower only the volume to 63.

:::answer Check your answer
The wrong wrapper triggers E11. With the original call and volume 63 the result is `A-`. A wrapper separates roles. It still admits any `u32`, including numbers too large for a byte.
:::

## Test the threshold in the output {#boundary}

Keep `note` at 65 and change only `loud` to 63, 64 and 65 in turn. Expect `A-`, `A+` and `A+`. The guard `n < 64` excludes 64 itself, so the sign changes between 63 and 64.

Now hold the volume at 64 and try `pitch 66`. Only the first character changes to `B`. You can identify which value controls each character.

## What does the type guarantee? {#limits}

The expression `pitch 256` keeps pitch and volume distinct. It still reaches `write 256` inside `play` and traps. A wrapper around `u32` separates roles while preserving the underlying range.

For external data, check `n < 256` before constructing a pitch and decide what to return on failure. [Partial input](/learn/packets/) shows how to give failure its own result.

## Follow the three writes {#writes}

Trace [the original run](#section-1) one call at a time. In `play`, the pattern exposes 65 and `write 65` both prints `A` and returns 65. The binding `let _ := play note` discards the returned number. The byte has already gone to the output.

In `level`, the other 65 fails the test `n < 64`. The selected arm writes 43 and returns 43. The final `write 10` adds the newline. If you see `+A` instead of `A+`, check the order of the calls. Swapping those two bindings preserves every argument type and reverses the first two bytes.

Now try `volume 256` with the original note. Unlike [the pitch experiment](#limits), this run finishes with `A+` and a newline. The guard compares 256 with 64, then sends only 43 to `write`. To predict a trap, trace the value all the way to the byte output.

## Give a pitch another name {#alias}

Try `let key := pitch` beside the type declarations and construct the note with `key 65`. The [S0 alias rule](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#uniform-definitions-in-revision-7) gives `key` the same identity as `pitch`. The call to `play` still works and prints `A`.

Change only that declaration to `let key := new u32`. Now `play note` fails with E11. A bare `play 65` fails too. Work backwards from the parameter of `play` to the constructor that produced its argument. Use an alias for another spelling of the same role and `new` when crossing roles should require an explicit decision.

## Catch a mix-up before construction {#raw-values}

Suppose an input supplies pitch 66 followed by volume 63. Predict the output if you wrap the first number as a volume and the second as a pitch, then pass both wrappers to the right functions.

The program checks. The pitch is now 63, so the first byte is `?`. The volume is 66, so the [threshold](#boundary) gives `+`. You get `?+` where you wanted `B-`. Both numbers even pass the byte range check. Use two different numbers on opposite sides of 64 to test the input order. The original pair of 65s would hide this bug.

## Sources {#section-4}

:::sources
[S0 · Types](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
