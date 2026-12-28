# Functions and cases

Encode two Boolean values as visible marks. Each clause covers one possible input.

:::hint Which symbol comes first?
Start with `signal true`. Follow the matching clause and see which character the byte 43 prints.
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let _ := write (signal true);
                 // ^?
    let _ := write (signal false);
    write 10
  )

let signal : bool -> u32 :=
  | true  -> 43
  | false -> 45

```

:::play functions
Open in Playground
:::

## Run it {#section-1}

Leave standard input empty. Expect `+-` followed by a line break.

## Read a clause from the pattern {#section-2}

The first argument in `signal true` selects the first clause. It returns the byte for `+`. A second call selects the clause for `false` and returns the byte for `-`.

The line above the clauses is the signature. `bool -> u32` says that the function takes a `bool` and gives a `u32`, so the clauses need no types. The function gets a name with `:=`, just like the local bindings in `main`.

## Try a change {#section-3}

Change both calls to pass `false`. Then replace the first argument with `1` and run Check. Is that a Boolean?

:::answer Check your answer
Two false inputs give `--`. Check reports E11. A decimal literal such as `1` has type `u32` in S0. There is no implicit conversion to `bool`. Use a comparison such as `signal (1 = 1)` instead.
:::

## Substitute one call at a time {#substitute}

Replace only the expression inside the parentheses of `write (signal true)` with `43`. Run again and compare the first character. Substitute `45` for `signal false` too. The program now looks like the first lesson.

Restore both calls and change only the result of the `true` clause in `signal` to `65`. The output becomes `A-`. You changed how a character is chosen while leaving both output operations alone.

## Read a nested call from the inside out {#call-types}

Start with the original `signal` and try `write (signal (43 < 45))` in place of the first call to `write`. Both numbers are `u32`. The comparison produces `true`, the [matching clause](#section-2) returns 43, and the outer call prints `+`. Reverse the two numbers. Now `45 < 43` gives `false`, so the first character becomes `-`.

Suppose you shorten this to `write (43 < 45)`. The comparison still works. The problem is where its result goes. `write` takes a `u32`, and you have a `bool`. Putting `signal` back supplies the missing step from a decision to a printable byte.

## The order of clauses and their results {#clause-order}

Return to the two original calls. Move the entire `false` clause above the `true` clause. Before running, point to the line that handles the first call. It is now the second line. Only one of the two patterns can match `true`, so the output stays `+-`.

Now exchange just the numbers after the arrows. The first call still finds `true`, but that line returns 45. The second finds `false` and returns 43. You get `-+`. If you had tested only two identical arguments, you would have seen what happened to just one of the clauses.

## Track down an extra plus sign {#extra-mark}

Restore the example and replace `43` in the `true` clause with `write 43`. Check the result type before running. The [return value of a write](/learn/hello/#two-writes) is still a `u32`, so the annotation fits. What prints?

The inner call prints `+` and returns 43. The waiting `write` in `main` receives 43 and prints `+` again. The `false` clause still returns 45 without printing anything, giving `++-` before the newline. To fix the duplication, restore `43`. Removing both outer writes would lose the minus sign too.

## Exercise — use a result twice {#predict}

Insert `let mark := signal false;` before the first write. Replace each of the first two bindings with `let _ := write mark;`. How many calls to `signal` happen? How many marks appear?

Binding `mark` evaluates `signal` once. Two writes use that result, so you see `--` before the newline.

## Workshop — label a message from its body or its length {#functions-preview}

Build an inbox preview. Some messages have arrived in full. For others, only the length has arrived. Label an empty message `zero` and one with data `some bytes`. If a label changes as soon as the body arrives, a reader might think the contents have changed. How can both forms of input produce the same label?

Paste [clauses.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/clauses.lyr) into Playground and leave standard input empty. Both calls to `print` in `main` start at position 0, the beginning of each label. The [test expects](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr) `zero` on the first line and `some bytes` on the second. Each label returned by `describe` includes its own trailing newline.

## Narrow the clauses by type and choose the wording by length {#functions-domain}

The argument in `describe "lyren"` has type `bytes`, a sequence of bytes. The compiler can select the `(text : bytes)` clause from that type. Here `text` holds the entire body. The 5 returned by `size text` has type `u32`, so the next call to `describe` uses the two numeric clauses. The 5 misses 0 and reaches the wildcard, which gives `some bytes`.

Why does calling the same name again avoid measuring the body forever? Both numeric clauses return a label directly. Change the second call in `main` to `print (describe 5) 0` to simulate receiving just the length. Compare the second line of output.

## Give a single byte its own label {#functions-singular}

To make short messages easy to spot, insert `| (1 : u32) : bytes -> "one byte\n"` between the numeric 0 and wildcard clauses. Try `"X"` and `1` as the two arguments to `describe`. Both lines now say `one byte`. You changed the wording in one place.

This design treats all bodies of equal length alike. A body containing a single space gets the same label as `"X"`. If a message made entirely of spaces should count as empty, make that decision while you can still examine the contents. A preview that has only the length could defer that decision.

## Exercise — receive the digit zero {#functions-zero-text}

Keep the new clause and pass `"0"` and `0` to `describe` in turn. Which labels appear? If you delete the numeric wildcard clause, will these two calls alone pass Check?

The labels are `one byte` and `zero`. The quoted digit is a one-byte body. The number 0 supplies the length directly. Removing the wildcard gives [E53](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/clauses/README.md#diagnostics-and-negative-replay). A length of 2, for instance, has nowhere to go. The checker requires coverage of every possible value of the input type.

[Next](/learn/guards/), use input to make the choice.

## Sources {#section-4}

:::sources
[S0 · Source](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
