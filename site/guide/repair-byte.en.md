# Repair a byte

Turn a number from 0 to 9 into the ASCII byte for the corresponding digit. Fix one expression in `digit`.

:::hint Where does the sequence start?
Substitute 0 for `n`. Which part of the expression survives the addition?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (digit 0 = 48);
    let b := point (digit 5 = 53);
    let c := point (digit 9 = 57);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let digit :=
  | (n : u32) : u32 -> 49 + n

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-byte
Open in Playground
:::

## Run the three checks {#run}

Leave standard input empty and run the program. Each true comparison earns one point. Three points print `P` (80). Any lower score prints `F` (70), which you see now.

## Find the offset {#offset}

The byte for `5` is 53. Subtract 5 to find the start of the digit sequence. Try the same calculation with `9` and 57. Do you get the same starting byte?

## Repair the digit expression {#fix}

Keep the tests in `main` intact. Change the expression after the arrow in `digit` and run again.

:::answer Check your answer
Use `48 + n`. The three results are 48, 53 and 57, so the program prints `P`. The original expression shifted every digit up by one byte.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
