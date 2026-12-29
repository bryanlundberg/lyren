# Functions and cases

Choose a mark for each Boolean value. A function chooses the text and its caller decides where the line ends.

:::hint Which symbol comes first?
Follow `signal true` to the clause whose pattern matches `true`. Which call adds a newline?
:::

```lyren
let env.core.(
  bool.(bool, false, true),
  io.(print, println),
  text.(string),
)

let main :=
  | () -> (
    print (signal true);
        // ^?
    println (signal false)
  )

let signal : bool -> string :=
  | true  -> "+"
  | false -> "-"

```

:::play functions
Open in Playground
:::

## Run it {#section-1}

Expect `+-` followed by a line break. As in [the first lesson](/learn/hello/), the program runs in the full dialect.

## Read a clause from the pattern {#section-2}

The signature `bool -> string` says that `signal` takes a Boolean and returns text. Each line beginning with a bar is a clause. The pattern before the arrow tells you which input selects that clause.

The call `signal true` returns `"+"`. The outer call to `print` writes that text. Then `signal false` returns `"-"` and `println` writes it and ends the line.

## Try a change {#section-3}

Pass `false` to both calls. Then replace the first argument with `1` and press Check in Playground. Is a number a Boolean?

:::answer Check your answer
Two false inputs give `--`. The checker rejects `signal 1` with N30 because the argument must be a `bool`. Restore `true` before continuing.
:::

## Substitute one call at a time {#substitute}

Replace `print (signal true)` with `print "+"`. Compare the first character. Now replace `println (signal false)` with `println "-"`. The two calls to `signal` are gone and the output stays the same.

Restore both calls and change only the result of the first clause to `"A"`. The output becomes `A-`. Which line determines the second character?

## Read a nested call from the inside out {#call-types}

Try `print (signal (43 < 45))`. The comparison gives `true`, the matching clause returns `"+"` and the outer call prints it. Reverse the numbers and the first character becomes `-`.

Shorten the expression to `print (43 < 45)`. Check now reports a type error. The comparison gives a Boolean where `print` needs text. Putting `signal` back supplies that conversion.

## The order of clauses and their results {#clause-order}

Restore the program and move the entire `false` clause above the `true` clause. The first call now matches the second line. Only one pattern matches `true`, so the output stays `+-`.

Now exchange just the strings after the arrows. The first call still finds `true`, but that line returns `"-"`. The second finds `false` and returns `"+"`. You get `-+`.

## Track down an extra plus sign {#extra-mark}

In the original program insert `print "+";` before the first call in `main`. You get `++-`. Which call should you change if you want one mark per input even when both inputs change?

Remove the fixed mark and leave the two calls that use `signal`. Try the same test with two false inputs. A stray fixed plus would give `+--`.

## Exercise — use a result twice {#predict}

Replace the body inside the parentheses of `main` with `let mark := signal false; print mark; println mark`. How many calls to `signal` happen? How many marks appear?

Binding `mark` evaluates `signal` once. Both output calls read the result, so you see `--` before the newline.

## Workshop — label a message from its body or its length {#functions-preview}

Build an inbox preview. Some messages have arrived in full. For others, only the length has arrived. Label an empty message `zero` and one with data `some bytes`. If a label changes as soon as the body arrives, a reader might think the contents have changed. How can both forms of input produce the same label?

For this workshop switch to the S0 example [clauses.lyr](/playground/?example=clauses) in Playground and leave standard input empty. Both calls to `print` in `main` start at position 0, the beginning of each label. The [test expects](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr) `zero` on the first line and `some bytes` on the second. Each label returned by `describe` includes its own trailing newline.

## Narrow the clauses by type and choose the wording by length {#functions-domain}

The argument in `describe "lyren"` has type `bytes`, a sequence of bytes. The compiler can select the `(text : bytes)` clause from that type. Here `text` holds the entire body. The 5 returned by `size text` has type `u32`, so the next call to `describe` uses the two numeric clauses. The 5 misses 0 and reaches the wildcard, which gives `some bytes`.

Why does calling the same name again avoid measuring the body forever? Both numeric clauses return a label directly. Change the second call in `main` to `print (describe 5) 0` to simulate receiving just the length. Compare the second line of output.

## Give a single byte its own label {#functions-singular}

To make short messages easy to spot, insert `| (1 : u32) : bytes -> "one byte\n"` between the numeric 0 and wildcard clauses. Try `"X"` and `1` as the two arguments to `describe`. Both lines now say `one byte`. You changed the wording in one place.

This design treats all bodies of equal length alike. A body containing a single space gets the same label as `"X"`. If a message made entirely of spaces should count as empty, make that decision while you can still examine the contents. A preview that has only the length could defer that decision.

## Exercise — receive the digit zero {#functions-zero-text}

Keep the new clause and pass `"0"` and `0` to `describe` in turn. Which labels appear? If you delete the numeric wildcard clause, will these two calls alone pass Check?

The labels are `one byte` and `zero`. The quoted digit is a one-byte body. The number 0 supplies the length directly. Removing the wildcard gives [E53](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/clauses/README.md#diagnostics-and-negative-replay). A length of 2, for instance, has nowhere to go. The checker requires coverage of every possible value of the input type.

[Next](/learn/guards/), choose a mark for the first byte with ordered guards.

## Sources {#section-4}

:::sources
[Lyren · Output](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/30-execution.md#output) ·
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
