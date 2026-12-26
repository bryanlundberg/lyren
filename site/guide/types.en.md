# Dependent types

A type can refer to a value. Lyren’s separate dependent checker uses that relationship to verify a statement about a number or the length of a collection.

## A number and a proof {#section-1}

```lyren
let own_double : (n : nat, 2 * n = n) := (0, refl)
 // ^?
```

The first component names a natural number `n`. The type of the second component depends on that choice. Choose zero and the remaining goal is `2 * 0 = 0`. Both sides compute to zero, so `refl` works.

Try `(1, refl)` on paper. The second component would need to establish `2 = 1`. The first component has the correct type, yet the pair fails. Compare this with S0 where a numeric equality expression computes a Boolean.

## Lengths in the result type {#section-2}

```lyren
let pair : vec u32 2 := cons (7, cons (8, nil))
let one  : vec u32 1 := cons (9, nil)
let six  : vec u32 6 := doubled pair one
 // ^?
```

This excerpt uses the definitions in `numbers.lyr`. The function `doubled` joins the two vectors in both orders and appends the results. Its length is `2 * (n + m)`. For lengths 2 and 1, that expression reduces to 6. A declaration promising 5 cannot pass.

## Check without running {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" check --dependent lyren/compiler/examples/dependent/logic.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/numbers.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/reject/logic.lyr
```

Run the commands from the repository root after boot. The first two succeed silently. The last file contains the failed proof for 1. The dependent checker is separate from the full dialect’s ordinary checking path and the browser S0 compiler.

## Reduce the expression in the type {#reduce}

For `doubled pair one`, one concatenation has length `2 + 1` and the reverse has length `1 + 2`. Joining them gives 6. Swapping the inputs preserves the length but changes the first element from 7 to 9.

Predict the type of `doubled pair pair` next. Reduce `2 * (2 + 2)` to get `vec u32 8`. A proof of length alone still leaves the order of the elements open.

## Who chooses the number? {#witness}

Compare [the pair](#section-1) with `below` in [logic.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/logic.lyr). In `own_double` the author supplies a number and a proof about it. Finding one suitable number completes the pair. The failure at 1 tells you why that choice matters.

In `below` the caller supplies `n`. The function promises `n < n + 1` for every natural number. At 0 the goal is `0 < 1`, and at 4 it is `4 < 5`. These checks illustrate the claim. The definition has to work with `n` still unknown.

Could you make the same promise for `2 * n = n`? A caller could supply 1 and demand a proof of `2 = 1`. The [rejected example](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/reject/logic.lyr) gives exactly that counterexample.

## Locate a missing element {#count-cons}

Read `pair` in [the vector example](#section-2) from the inside out. The empty vector `nil` has length 0. The inner `cons` puts 8 in front of it, giving length 1. The outer `cons` puts 7 first, giving length 2. Neither 7 nor 8 enters the length calculation.

Imagine deleting the outer `cons` and keeping `cons (8, nil)`. The first mismatch is already at `pair`, which promises 2. Changing only `six` cannot fix it. If the shorter input was intentional, give `pair` length 1 too. Now both inputs have length 1, so `doubled` produces four elements in order, `8, 9, 9, 8`.

## Check the length before choosing inputs {#symbolic-length}

Open [the definition of doubled](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/numbers.lyr). Call the lengths of `xs` and `ys` in that file `m` and `n`. Each `append` adds its two lengths. The outer call therefore gives `(m + n) + (n + m)`. Count the terms. There are two copies of each variable, exactly as in `2 * (n + m)`. The checker can [normalize these sums and products](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/numbers.md#normal-form) before either length is known.

Try the mistaken formula `2 * m + n`. An empty second vector hides the mistake because both formulas give `2 * m`. Use [the original inputs](#reduce) instead. With `m` equal to 2 and `n` equal to 1, the shorter formula gives 5. It counts the 9 in only one of the two concatenations.

## Sources {#section-4}

:::sources
[Logic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/logic.lyr) ·
[Numbers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/numbers.lyr) ·
[Dependent checker](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/README.md)
:::
