# Fix an argument

Convert a duration in hours and minutes to a total in minutes. One call in `minutes` passes the wrong argument.

:::hint What needs converting?
In `minutes 2 15`, which number is already in minutes?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (minutes 0 7  = 7);
    let b := point (minutes 1 0  = 60);
    let c := point (minutes 2 15 = 135);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let minutes : u32 -> u32 -> u32 :=
  | hours extra -> convert extra + extra

let convert : u32 -> u32 :=
  | hours -> hours * 60

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-call
Open in Playground
:::

## Run the duration checks {#run}

Run with empty standard input. Each correct total earns one point. You see `F` until all three totals agree with the tests in `main`.

## Trace one hour {#units}

For `minutes 1 0`, write down the values of `hours` and `extra`. Follow the argument into `convert`. Why does the multiplication give zero for a whole hour?

## Pass the right quantity {#fix}

Change only the argument to `convert`. Predict the result for two hours and fifteen minutes before running again.

:::answer Check your answer
Use `convert hours + extra`. Multiplying 2 by 60 gives 120, then adding 15 gives 135. The first two calls return 7 and 60. All three pass and you see `P`.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
