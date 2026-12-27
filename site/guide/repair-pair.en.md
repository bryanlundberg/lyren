# Repair a pair

A rectangle stores its dimensions as `(width, height)`. Fix the expression that selects its width.

:::hint Which test hides the mistake?
Imagine swapping the two dimensions of a square. Would the result change?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (width (3, 8) = 3);
    let b := point (width (8, 3) = 8);
    let c := point (width (6, 6) = 6);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let width : (u32, u32) -> u32 :=
  | (w, h) -> h

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-pair
Open in Playground
:::

## Run the rectangle checks {#run}

Run with empty standard input. The output is `F`. The square earns a point, but the other two rectangles both fail.

## Follow the positions {#positions}

For `width (3, 8)`, the first position binds `w` to 3 and the second binds `h` to 8. Trace `width (8, 3)` next. Which name always holds the expected result?

## Select the width {#fix}

Leave the pairs in `main` alone. Change only the result expression in `width` and run again.

:::answer Check your answer
Use `w`. The widths are 3, 8 and 6, so the program prints `P`. Both positions have type `u32`, which is why the original selection also compiled.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
