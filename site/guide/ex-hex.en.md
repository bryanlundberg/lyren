# Print hex digits

Print two hexadecimal digits for every input byte. Even a line break becomes visible.

:::hint Why two digits for a newline?
A line feed has value 10. Divide by 16 and keep both the quotient and the remainder, even when one is zero.
:::

```lyren
let env.core.bool.(false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := emit (read 0);
    write 10
  )

let emit :=
  | (b : u32) : u32 -> match b with
    | 4294967295 -> 0
    | _ -> (
      let _ := write (digit (b / 16));
      let _ := write (digit (b % 16));
      emit (read 0)
    )

let digit :=
  | (n : u32) : u32 -> match n < 10 with
    | true  -> 48 + n
    | false -> 65 + (n - 10)

```

:::play ex-hex
Open in Playground
:::

## Run it {#section-1}

Keep the newline after `Ok` in standard input. The output is `4F6B0A` followed by one newline. The final `0A` represents the input newline. The call to `write 10` in `main` ends the output line.

## Split a byte into two digits {#section-2}

The byte for `O` is 79. Dividing by 16 gives 4 with 15 left over. The first call to `digit` adds 4 to the code for `0`. The second starts at `A` and moves forward by `15 - 10`, landing on `F`.

## Switch to lowercase {#section-3}

Change `65` to `97`, the code for `a`. Run again with the same input, then remove just the input newline.

:::answer Check your answer
You get `4f6b0a` with the input newline and `4f6b` without it. Both outputs end with a newline. Only digits with values 10 through 15 use the new starting point.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
