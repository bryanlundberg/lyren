# Distinct types

A pitch and a volume can both be 65. Give them distinct types so passing a volume to a pitch function becomes a compiler error.

:::hint Can you swap the two 65s?
Try replacing `play note` with `play loud`. The type names let the compiler catch a mix-up between equal numbers.
:::

```lyren
let env.core.(
  effect.(fail, log),
  failure.(out_of_range),
  io.(print, println),
  num.(u8, u32),
  result.(err, ok),
  text.(str, string),
)

let pitch := (
  | note_of u32
)

let volume := (
  | volume_of u32
)

let main :=
  | () -> (
    let note := note_of 65;
    let loud := volume_of 65;
    play note;
 // ^?
    println (level loud)
  )

let play : pitch -> () / log, fail out_of_range :=
  | (note_of n) -> (
    let data := [u8 n];
    match str.from_utf8 data[0..1] with
      | ok s  -> print "${s}"
      | err _ -> print "�"
  )

let level : volume -> string :=
  | (volume_of n) -> match n with
    | _ when n < 64 -> "-"
    | _             -> "+"

```

:::play wrappers
Open in Playground
:::

## Run it {#section-1}

Run the example in the full dialect. Expect `A+` followed by a line break.

## Introduce and remove a wrapper {#section-2}

The type `pitch` has one constructor, `note_of`. The expression `note_of 65` wraps a number. The pattern `note_of n` in `play` takes the number out and calls it `n`.

The other 65 goes into `volume_of`. Only `level` needs that value. It chooses the sign by comparing the number with 64. The compiler can tell the two roles apart even when the numbers agree.

## Try a change {#section-3}

Pass `loud` to `play` and check the program. Then undo that edit and lower only the volume to 63.

:::answer Check your answer
The checker reports N30 because `play` expects a `pitch` and receives a `volume`. With the original call and volume 63 the result is `A-`.
:::

## Test the threshold in the output {#boundary}

Keep the note at 65 and change the volume to 63, 64 and 65 in turn. Expect `A-`, `A+` and `A+`. The guard `n < 64` excludes 64 itself, so the sign changes between 63 and 64.

Now hold the volume at 64 and try `note_of 66`. Only the first character changes to `B`. You can identify which value controls each character.

## What the type guarantees {#limits}

Try `note_of 256`. The constructor takes a `u32`, so the number fits. Inside `play`, the conversion `u8 n` fails. The largest byte is 255. The signature of `play` names this possibility with `fail out_of_range`.

One byte can stand alone as UTF-8 only for ASCII. The call to `str.from_utf8` checks that byte. For 65 the result holds the text A. For 255 the error clause prints the replacement character `�`. The example prints text, so it cannot send an invalid UTF-8 byte unchanged.

## Follow the output {#writes}

Trace [the original run](#section-1). The pattern in `play` exposes 65, and the `ok` clause prints A. The other 65 fails the test `n < 64`, so `level` returns `"+"`. Only the surrounding `println` writes that sign and the newline.

Try `volume_of 256` with the original note. You get `A+` and a newline. The comparison uses the full number, and only the note goes through the conversion to a byte.

## Give a pitch another name {#alias}

Insert `let key := note;` after the binding of `note` and use `play key`. The new name still holds a pitch and the output stays the same.

Change the binding to `let key := 65;`. Now the check fails. A bare `play 65` fails too. Work backwards from the parameter of `play` to the constructor that produced its argument.

## Catch a mix-up before construction {#raw-values}

Suppose the input gives pitch 66 followed by volume 63. What happens if you wrap the first number as a volume and the second as a pitch?

The program checks. Pitch 63 prints `?` and volume 66 gives `+`. You get `?+` where you wanted `B-`. Use two different numbers on opposite sides of 64 to test the input order. Two equal values would hide this bug.

## Workshop — add a byline to a post history {#wrappers-byline}

Print a forum history one entry at a time. Follow the post number with the author’s number so a reader can find other posts by the same person. Open the S0 example [identifiers.lyr](/playground/?example=identifiers) in Playground and run it with empty input. The [test expects](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr) `post 42 by user 7` followed by a newline.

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
[Lyren · Declarations](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/declarations.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
