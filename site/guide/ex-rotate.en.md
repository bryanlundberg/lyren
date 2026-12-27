# Rotate letters

Move each lowercase ASCII letter forward three places. After `z`, start again at `a`.

:::hint Will both letters in Zz move?
Only bytes from 97 through 122 reach the expression with `% 26`.
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> rotate 3

let rotate : u32 -> u32 :=
  | shift -> (
    let b := read 0;
    match b with
      | 4294967295 -> 0
      | _ -> (
        let _ := write (turn b shift);
        rotate shift
      )
  )

let turn : u32 -> u32 -> u32 :=
  | b shift -> match b with
    | _ when b < 97  -> b
    | _ when b < 123 -> 97 + ((b - 97 + shift) % 26)
    | _              -> b

```

:::play ex-rotate
Open in Playground
:::

## Run it {#section-1}

Run with `xyz! Zoo` and a newline. You get `abc! Zrr` and a newline. The punctuation, space and capital letter stay in place.

## Wrap at the end {#section-2}

Subtracting 97 puts `x` at position 23. Adding 3 gives 26. The remainder after division by 26 is zero, so adding 97 takes you back to `a`.

## Undo the rotation {#section-3}

Feed the output back as input and change `rotate 3` to `rotate 23`. Predict the first three letters.

:::answer Check your answer
The result is `xyz! Zoo` and a newline. The two shifts add up to 26, one complete trip through the alphabet.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
