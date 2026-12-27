# Fix a boundary

A tray holds up to eight cups. Make `fits` return 1 if every cup fits and 0 otherwise.

:::hint Which tray is exactly full?
Try the middle test by hand. Is 8 strictly less than 8?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (fits 7 = 1);
    let b := point (fits 8 = 1);
    let c := point (fits 9 = 0);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let fits :=
  | (n : u32) : u32 -> match n with
    | _ when n < 8 -> 1
    | _            -> 0

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-guard
Open in Playground
:::

## Test both sides of the limit {#run}

Run with empty standard input. You see `F`. Seven cups fit and nine overflow, so those two tests already earn a point each.

## Trace the full tray {#limit}

When the guard after `when` is false, the last arm returns 0. Follow that path for eight cups. Which number is the first one that should take this path?

## Include the last cup {#fix}

Change just the guard. Run again with all three tests in place.

:::answer Check your answer
Use `n < 9`. Both 7 and 8 pass the guard, while 9 reaches the last arm. The score is 3 and the output is `P`.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
