# A number with a proof

Suppose a function works only for even numbers. It can test its input and then has to say what happens when the test fails. Or it can ask the caller for a proof that the number is even. The checker reads the proof before anything runs, so there is no failure to handle.

## The whole program {#program}

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)
let env.core.universe.(type)

// A number, its half, and a proof that the two belong together.
let even : type 0 := (n : nat, (half : nat, n = 2 * half))

let six : even := (6, (3, refl))

// Twice a number is even. The function gives the proof along with the result.
let double : nat -> even :=
  | n -> (2 * n, (n, refl))

// One proof for every number.
let twice_is_sum : ∀ (n : nat) -> 2 * n = n + n :=
  | n -> refl
```

Save it as `number.lyr` and check it.

```sh
lyr check --dependent number.lyr
```

The command prints nothing. Every line has been accepted.

## Read the type from left to right {#type}

A value of type `even` has three parts. First comes a number `n`, then a number `half`, and last a proof of `n = 2 * half`. The third type mentions the two values in front of it. A type that depends on a value like this is called a *dependent type*.

For `six` the checker puts 6 and 3 into the third type and gets `6 = 2 * 3`. It computes the right side, and what remains is `6 = 6`. The word `refl` proves exactly this kind of claim, that a value equals itself.

## Try an odd number {#odd}

Replace `six` by this line and save the file as `seven.lyr`.

```lyren
let seven : even := (7, (3, refl))
```

```text
seven.lyr:8:29  error[E37] Argument type mismatch. Expected (7 = 6), found (7 = 7).
  | let seven : even := (7, (3, refl))
  |                             ^
  = help: Check the argument against the domain after substituting earlier inputs.
```

The claim was `7 = 2 * 3`, which the checker shows after computing it as `7 = 6`. What `refl` can prove here is `7 = 7`, and that is a different claim. Try 4 for the half and the message says `7 = 8`. No choice works, so there is no value of type `even` that starts with 7.

## Let a function write the proof {#double}

`double` takes any number and returns an even one. It knows the half, since that is its input, so the third part has to prove `2 * n = 2 * n`. Both sides are the same although nobody knows `n` yet, and `refl` is enough.

A caller of `double` gets the proof along with the number and has nothing to test. `twice_is_sum` makes a promise for every number in the same way. The checker brings sums and products of unknown numbers into one order, so `2 * n` and `n + n` end up as the same expression. A claim such as the formula for `0 + 1 + … + n` needs more than that, namely induction.

## Now write odd {#exercise}

Which type holds the odd numbers, and what does a function look like that turns any `n` into an odd number?

:::answer Check your answer
Only the claim in the third part changes.

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)
let env.core.universe.(type)

let odd : type 0 := (n : nat, (half : nat, n = 2 * half + 1))

let seven : odd := (7, (3, refl))

let next : nat -> odd :=
  | n -> (2 * n + 1, (n, refl))
```
:::

## Sources {#sources}

:::sources
[number.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/site/guide/examples/proofs/number.lyr) ·
[Dependent checker](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/README.md) ·
[How it compares numbers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/numbers.md)
:::
