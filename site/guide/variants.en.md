# Model a purse

Put one gold coin and three silver coins in a purse. In the full dialect you can give each kind of coin a name, put its price in one place and ask the checker to catch a missing price. By the end you will have a receipt and a number you can use in another calculation.

## Name the three coins {#coin}

Open [steps.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/steps.lyr) and copy the first declaration into a working copy. Start with a single coin. Which values could you hand to someone who knows how to price it?

```lyren
let coin := (
  | copper
  | silver
  | gold
)
```

The parentheses group the alternatives of a sum type. Each vertical bar introduces a constructor. Here each name already gives a complete value of type `coin`. You can hand over `silver` without supplying a number. Three silver coins will enter the calculation as a quantity later.

## Give each coin a value {#worth}

Find the declaration of `worth` below `main`. Cover the right side of each clause and try to fill in the prices if one silver buys twenty coppers and one gold buys twenty silvers. Use copper as the unit.

```lyren
let env.core.num.(u32)

let worth : coin -> u32 :=
  | copper -> 1
  | silver -> 20
  | gold   -> 400
```

The signature reads from left to right. Supply a `coin` and get a `u32`, an unsigned 32-bit integer. In `worth gold` the argument selects the last clause. Its answer is 400 because twenty groups of twenty make 400. The position of `gold` in the type declaration tells you nothing about its price.

## Write the receipt {#total}

Now insert the entry point between those declarations. Read the indented steps in order. Before going past the first line of the body, work out the silver part separately.

```lyren
let env.core.effect.(log)

let main :=
  | () ->
    let total := worth gold + worth silver * 3
    log "a purse of ${total}"
    log (spoken total)
    total
```

The clause takes `()`. Inside it, `let` gives the name `total` to the value of the expression on the right. Multiplication groups the three silvers together. They contribute 60, so the purse holds 460 copper units. Putting parentheses around the sum of the two prices would buy three of each and give 1260.

The first `log` inserts the number into the text at `${total}`. The second takes the text returned by `spoken`. Keep the last line even though the number has already appeared on the receipt. It gives the caller the value of the purse.

## Choose a word for the amount {#spoken}

Finish the file with the rule for the second line of the receipt. Try each of 0, 1 and 20 as the argument before tracing the whole purse.

```lyren
let env.core.num.(u32)
let env.core.text.(string)

let spoken : u32 -> string :=
  | 0 -> "nothing"
  | 1 -> "one"
  | _ -> "many"
```

The first two clauses test exact numbers. The wildcard `_` takes whatever remains, so those inputs give `nothing`, `one` and `many`. A lone silver is enough for `many`. The function receives the amount in copper units and has no record of how many coins you put in.

## Check all three lines {#receipt}

With the local toolchain ready, run `lyr exec lyren/compiler/examples/next/steps.lyr` from the repository root. Compare the [recorded run](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L1-L5) with your calculation. The two messages are `a purse of 460` and `many`. The evaluator adds `value 460` for the result of `main`.

If the first number is right and the word is wrong, trace `spoken 460` alone. If the number is already wrong, go back to the two calls of `worth`. Changing the words cannot repair the arithmetic.

## Exercise — recover a missing price {#coverage}

Look at [the incomplete version](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/steps.lyr). It still declares three kinds of coin. Predict what will happen before running `lyr check lyren/compiler/examples/next/reject/steps.lyr`. Will `worth gold` give zero?

The [diagnostic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L6-L10) names `gold` as an uncovered case. N30 points to the start of the clauses of `worth`. Restore `| gold   -> 400` after the silver clause. Writing out the name preserves a useful check. If you later add a fourth kind, the three named clauses will leave that new price visibly missing.

## Exercise — count coins or count copper {#change}

Replace the expression for `total` in your copy with `worth silver`, then with `worth copper * 20`. Predict every line for both purses. Can you tell which purse has more coins from the receipt?

Both give `a purse of 20`, `many` and `value 20`. Once the prices have been added, the two purses look identical to `spoken`. To describe the number of coins, keep a separate count. As a final check, try `worth copper` alone. The word changes to `one` and the result becomes 1.
