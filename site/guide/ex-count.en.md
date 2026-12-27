# Count lines

Count each line that ends with a line feed (LF), including empty lines.

:::hint Look between the colors
There are two consecutive line feeds after `red`. How many times does the arm for 10 run there?
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := decimal (lines 0);
    write 10
  )

let lines :=
  | (n : u32) : u32 -> match read 0 with
    | 4294967295 -> n
    | 10         -> lines (n + 1)
    | _          -> lines n

let decimal :=
  | (n : u32) : u32 -> (
    let _ := match n / 10 with
      | 0 -> 0
      | _ -> decimal (n / 10);
    write (48 + (n % 10))
  )

```

:::play ex-count
Open in Playground
:::

## Run it {#section-1}

Keep the three input lines, `red`, an empty line and `blue`, including the final newline. The output is `3` followed by a newline.

## Carry the count forward {#section-2}

Each LF passes `n + 1` to the next call. Other bytes pass `n` unchanged. At end of input, `4294967295` returns the count. For a count of 12, `decimal` prints the quotient 1 before the remainder 2.

## Leave the last line open {#section-3}

Remove only the newline after `blue`. Then clear the entire input. What does each run print?

:::answer Check your answer
The first run prints `2` and a newline. Both LFs after `red` still count. Empty input prints `0` and a newline because the first read already reaches the end.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
