# Unwrap a value

A `tickets` value holds a ticket count. Make `unpack` return the number it received inside the wrapper.

:::hint Where does 12 go?
Line up `tickets 12` with the pattern `tickets n`. Which name takes the place of 12?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let tickets := new u32

let main :=
  | () -> (
    let a := point (unpack (tickets 0)  = 0);
    let b := point (unpack (tickets 1)  = 1);
    let c := point (unpack (tickets 12) = 12);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let unpack : tickets -> u32 :=
  | (tickets n) -> 0

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-wrap
Open in Playground
:::

## Run the round trip {#run}

Run with empty standard input. Each check wraps a count, unwraps it and compares it with the original. You see `F` because only zero makes the round trip.

## Read the wrapper pattern {#pattern}

`new u32` gives ticket counts their own type. In `unpack`, the pattern opens the wrapper. The result type after the parentheses tells you to return a plain number.

## Return the stored count {#fix}

Replace only the expression after the arrow in `unpack`. Run the three checks again.

:::answer Check your answer
Use `n`. The pattern binds it to 0, 1 and 12 in turn. All three counts come back unchanged, so the program prints `P`.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
