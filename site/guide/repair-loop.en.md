# Repair an accumulator

Make `sum n total` add the numbers from `n` down to 1 to the starting total. Fix one expression in the recursive call.

:::hint What should the first step add?
Start at `sum 4 0`. When the countdown reaches 3, which number should already be in the total?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (sum 0 7 = 7);
    let b := point (sum 1 0 = 1);
    let c := point (sum 4 0 = 10);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let sum : u32 -> u32 -> u32 :=
  | n total -> match n with
    | 0 -> total
    | _ -> sum (n - 1) (total + 1)

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-loop
Open in Playground
:::

## Run the countdown {#run}

Run with empty standard input. You see `F`. The first test keeps the starting 7 and the second adds 1 correctly. The last call gives 4 instead of 10.

## Trace the running total {#trace}

The first argument drops by one each time. The second grows by one, so it counts steps. For a sum starting at 4, the successive totals should be 4, 7, 9 and 10.

## Update the second argument {#fix}

Keep the countdown and the zero case intact. Change only the addition and run again.

:::answer Check your answer
Use `total + n` in `sum (n - 1) (total + n)`. Each step adds the current number. The last call reaches `sum 0 10`, and the three checks print `P`.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
