# A single byte

Make the S0 compiler write the letter L. The two numbers in this program have very different jobs.

:::hint What if you change 76 to 77?
M follows L in ASCII. Change just the first number, then run the code. Does the line break stay?
:::

```lyren
let env.s0.io.(write)

let main :=
  | () -> (
    let _ := write 76;
          // ^?
    write 10
  )

```

:::play hello
Open in Playground
:::

## Run it {#section-1}

Leave standard input empty. Expect `L` followed by a line break.

## Where `write` comes from {#names}

The first line, `let env.s0.io.(write)`, takes the name `write` from the module `env.s0.io`. Each S0 program of this guide imports all names that it uses, so the top of the file tells you where they come from. Open [io.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/s0/io.lyr) to read the type of `write`, `u32 -> u32`, and what it does.

Types come the same way, as in `let env.core.num.(u32)`. The words and signs of the grammar, such as `let`, `->` and `:=`, need no import.

## Return values and output {#section-2}

The `()` on the left is the unit input of `main`. The arrow leads to a sequence. Its first step writes one byte. In ASCII, 76 stands for the capital letter L.

`write` also returns the byte it wrote. The pattern `_` discards that result, and the semicolon advances to the next step. Byte 10 starts a new line. The runtime discards the final result of `main`.

## Try a change {#section-3}

Replace `write 76` with just `76`. Predict what will stay on the screen. Then make the program print `Ly` on one line.

:::answer Check your answer
Only the line break survives. Restore `write 76` and insert `let _ := write 121;` before the last expression. The lowercase y has byte value 121.
:::

## Find three values on the screen {#first-run}

Open the example in Playground and run it unchanged. Find the `L` in the output, the `76` in the source and the `10` returned by the final expression. That third value never appears as a printed number.

`write 76` sends one byte. To display the number `76`, send the characters `7` and `6` in order. Replace the first binding in `main` with `let _ := write 55;` and insert `let _ := write 54;` immediately after it. Keep the final newline and run again.

## The missing newline {#missing-newline}

Go back to the [original run](#section-1). Replace only the last expression with `10`. Both versions return 10 from `main`. How could you tell them apart if the output panel shows an `L` in each?

Put another letter after the disputed step. Turn the final `10` into `let _ := 10;` and follow it with `write 77`. You get `LM` on one line. Now change the binding to `let _ := write 10;`. The bytes are 76, 10, 77, so `M` starts the second line. Neither version ends with a newline. The second letter makes the position of the line break visible.

## Follow a byte through two writes {#two-writes}

Restore the original program. Change the first binding in `main` to `let letter := write 76;` and insert `let _ := write letter;` before `write 10`. By the time `letter` gets its value, one `L` has already appeared. Reading the name supplies 76 to the second call, which prints another `L`.

Can you keep the name and print just one `L`? Use `let letter := 76;` and leave the second call in place. Changing the second binding to discard its result would achieve nothing. It already does that, as in [the original sequence](#section-2).

## Calculate the two digits {#decimal-digits}

In [the experiment with 76](#first-run) you supplied 55 and 54 yourself. To calculate them, start the body with `let n := 76;`. Follow it with `let _ := write (48 + n / 10);` and `let _ := write (48 + n % 10);`, then finish with `write 10`.

Division gives the whole quotient 7 and `%` gives the remainder 6. ASCII digits start at 48 for `0`, so adding 48 gives exactly 55 and 54. Try `n` equal to 7. The quotient is 0, so you get `07`.

Why does 100 produce `:0`? The quotient 10 takes you past `9` to byte 58. This recipe prints two decimal digits for 0 through 99. A third digit needs another step.

## Find the output limit {#byte-limit}

Temporarily replace the last expression with `write 256`. The value fits in an S0 `u32`, but one output byte can only hold 0 through 255. The expression has the right type and still traps at runtime. Restore `write 10` and check that the program finishes again.

## Workshop — check a seating plan with a second program {#hello-seating}

Give each seat a letter. Put a space between seats in the same row and a newline at the end of each row. This tiny venue has A and B in front and C behind them. Before you send the plan to the printer, check that the program receiving it can see two rows and three seats.

Use [count.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/count.lyr) as your inspector. Paste its source into Playground in another tab. First give it two lines of standard input, `one two` and `three`. Press Return after the last line too. The [recorded test result](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr) is `2 3 14`. The columns count newlines, words and bytes, in that order. The first line takes eight bytes including the space and newline. The second takes six.

## Write out the seats {#hello-seat-bytes}

In the original tab, make five lines in the form of the first program’s `let _ := write 76;`. Use 65, 32, 66, 10 and 67 in order. Keep the final `write 10`. The 32 supplies a space. Sketch the seats on paper and draw a circle wherever a space or newline goes. Three letters and three circles give you six bytes.

Run the program and transfer the output, including its final newline, to standard input in the other tab. Expect `2 3 6`. What if every seat needs a two-letter name? Keep the spaces and you still have three words. The lines `AA BB` and `CC` give `2 3 9`.

## Exercise: a wider aisle and the number of seats {#hello-aisle}

Duplicate only the line that writes a space. The inspector reports `2 3 7`. Find `place_of` in `count.lyr`. It classifies space, tab and newline as `gap`. The function `word_start` adds one only when a gap gives way to a word. However many spaces precede B, the counter adds just one seat when B arrives.

Now replace both spaces with a single comma, byte 44. You can still see two seats in `A,B`, yet the result is `2 2 6`. The comma belongs to the same class as the letters, so one word stretches from A through B. A change of separator needs agreement from the reader too.

## Exercise — make a different plan with the same totals {#hello-seat-check}

Return to the original six bytes. Can you move one seat to the back row while preserving the order of the letters and all three totals? What extra check should the printer perform?

Exchange the 32 in position two with the 10 in position four. The front row now reads `A` and the back row reads `B C`. The totals still read `2 3 6`. To check the number of seats per row, send each row separately, including its newline. The original plan gives `1 2 4` followed by `1 1 2`. After the move those results come in reverse order.

In [Functions and cases](/learn/functions/), a function chooses which byte to send.

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md#supported-dialect)
:::
