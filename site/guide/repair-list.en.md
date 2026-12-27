# Count a list

Make `count` return the number of elements in a list. Every element counts, including zero.

:::hint How long is a list containing only 7?
Compare `[7]` with `[0]`. Should changing the value change the length?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (count [] = 0);
    let b := point (count [7] = 1);
    let c := point (count [0, 0, 3] = 3);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let count :=
  | ([] : [u32]) : u32 -> 0
  | [x, ..rest]        -> x + count rest

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-list
Open in Playground
:::

## Run the length checks {#run}

Run with empty standard input. You see `F`. The empty list passes. So does `[0, 0, 3]`, because its sum happens to equal its length.

## Separate the first item {#head}

The pattern `[x, ..rest]` takes one element off the front. For `[7]`, the rest is empty. Adding `x` to the length of that empty list gives 7.

## Count each item once {#fix}

Keep the empty case and the call on `rest`. Change the addition in the second clause and run again.

:::answer Check your answer
Use `1 + count rest`. Each nonempty list contributes one before the results are added up. The lengths are 0, 1 and 3, so the program prints `P`.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
