# Classify a letter

Turn the first line of ASCII input into a row of marks. Use `U` for uppercase letters, `L` for lowercase letters and a dot for everything else.

:::hint Where does the underscore belong?
Its byte value is 95. Compare it with the last uppercase letter `Z` (90) and the first lowercase letter `a` (97).
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> scan (read 0)

let scan : u32 -> u32 :=
  | b -> match b with
    | 4294967295 -> write 10
    | 10         -> write 10
    | _ -> (
      let _ := write (label b);
      scan (read 0)
    )

let label : u32 -> u32 :=
  | b -> match b with
    | _ when b < 65  -> 46
    | _ when b < 91  -> 85
    | _ when b < 97  -> 46
    | _ when b < 123 -> 76
    | _              -> 46

```

:::play ex-letter
Open in Playground
:::

## Run it {#section-1}

Run with `Az9_B` on standard input. Expect `UL..U` followed by a newline. The two dots line up with `9` and `_`.

## Follow the guards in order {#section-2}

For `A`, the test `b < 65` fails and `b < 91` succeeds. That leaves exactly 65 through 90 for the arm that returns 85, the byte for `U`. The next guard catches the punctuation between uppercase and lowercase letters before it can reach the arm for `L`.

## Test the edges {#section-3}

Replace the input with `@AZ[az{`. Predict the marks. Then change `b < 91` to `b < 90`. Which letter loses its mark?

:::answer Check your answer
The original prints `.UU.LL.` and a newline. With the smaller bound, `Z` reaches the guard `b < 97` and gets a dot. The result is `.U..LL.` and a newline.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
