# Reorder clauses

Pack up to eight books in boxes of four. An empty order needs no box. Fix the order of the clauses in one `match` expression.

:::hint Which clauses accept zero?
Start at the top and stop at the first match. Does the search reach the literal 0?
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (boxes 0 = 0);
    let b := point (boxes 4 = 1);
    let c := point (boxes 5 = 2);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let boxes :=
  | (n : u32) : u32 -> match n with
    | _ when n < 5 -> 1
    | 0            -> 0
    | _            -> 2

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-order
Open in Playground
:::

## Run three orders {#run}

Leave standard input empty and run. You see `F`. Four books need one box and five need two. Check the remaining order by hand.

## Spot the overlap {#overlap}

Zero satisfies `n < 5`. The first clause returns 1 immediately, even though a later clause names zero explicitly.

## Give the exception priority {#fix}

Move one whole clause inside `boxes`. Keep each result with its pattern and run again.

:::answer Check your answer
Use `match n with | 0 -> 0 | _ when n < 5 -> 1 | _ -> 2`. Zero now gets its own clause. The other orders still use one and two boxes, so you see `P`.
:::

## Sources {#sources}

:::sources
[S0 · Revision 7](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
