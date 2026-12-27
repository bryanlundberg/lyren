# Distinct types

A pitch and a volume can both be 65. Give them distinct types so passing a volume to a pitch function becomes a compiler error.

:::hint Can you swap the two 65s?
Try replacing `play note` with `play loud`. The type names let the compiler catch a mix-up between equal numbers.
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(write)

let pitch  := new u32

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

let play : pitch -> u32 :=
  | (pitch n) -> write n

let level : volume -> u32 :=
  | (volume n) -> match n with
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

## Workshop — add a byline to a post history {#wrappers-byline}

Print a forum history one entry at a time. Follow the post number with the author’s number so a reader can find other posts by the same person. Paste [identifiers.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr) into Playground and run it with empty input. The [test expects](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr) `post 42 by user 7` followed by a newline.

In `main`, the program binds `author` first and prints `reply` first. Find the functions responsible for the prefixes that tell a reader what each number means even if you rearrange the line.

## Decide where to extract the number {#wrappers-formatting}

The pattern `post_id n` in `show_post` extracts the number. The function calls `emit "post "` and then `emit n`. The other function, `show_user`, takes a `user_id` and writes `user ` first. Each function uses the distinction between the types to choose a prefix. Both leave the work of writing digits to the same `emit`.

Try replacing `show_user author` with `show_user reply`. You get E11. Restore the call and change only the prefix inside `show_user` to `"post "`. The program passes Check and prints `post 42 by post 7`. Keep the prefixes alongside the numbers in your output test.

## Reuse a number after printing it {#wrappers-receipt}

Restore the prefix. Suppose you want to repeat the post number at the end of the line. In `let _ := show_post reply;`, replace the wildcard with `last`. Can that value give you 42 again?

The numeric clause of `emit` first prints 4, the quotient of 42 divided by 10. Its final expression adds 48 to the remainder 2 and calls `write 50`. That return value comes back through `show_post`, so `last` holds 50. Insert `let _ := emit " / ";` and `let _ := emit last;` before the final newline. The line ends in ` / 50`.

Wrapping the result as `post_id last` would give it the right type while pointing to a different post. To repeat the post number, replace `emit last` with `show_post reply` after the separator. You get ` / post 42`.

## Exercise — record the editor {#wrappers-editor}

Add `let editor := user_id 9;` to the original example. What would you insert before the newline to append ` edited by user 9` after the author? Will Check catch you if you supply the author in the editor’s place?

Add `let _ := emit " edited by ";` and `let _ := show_user editor;`. Passing `author` to the latter call also checks because both values have type `user_id`. If you only test posts edited by their own authors, the wrong call looks right on paper. Keep an entry edited by someone else and check which words precede 7 and 9.

## Sources {#section-4}

:::sources
[S0 · Types](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
