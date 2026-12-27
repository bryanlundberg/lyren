# Count runs

Count groups of equal bytes on the first line. Each uninterrupted group is one run.

:::hint Why start with 256?
Every input byte lies between 0 and 255. Can the first byte match the initial value of `prev`?
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := decimal (runs 256 0);
    write 10
  )

let runs : u32 -> u32 -> u32 :=
  | prev n -> (
    let b := read 0;
    match b with
      | 4294967295      -> n
      | 10              -> n
      | _ when b = prev -> runs b n
      | _               -> runs b (n + 1)
  )

let decimal : u32 -> u32 :=
  | n -> (
    let _ := match n / 10 with
      | 0 -> 0
      | _ -> decimal (n / 10);
    write (48 + (n % 10))
  )

```

:::play ex-run
Open in Playground
:::

## Run it {#section-1}

Run with `aaabbacca` on standard input. The output is `5` followed by a newline. Read the five runs in order as `aaa`, `bb`, `a`, `cc` and `a`.

## Compare neighbors {#section-2}

The first `a` differs from 256, so the count becomes 1. The next two match `prev`. The first `b` raises the count to 2 and becomes the new neighbor. A line feed ends the count before the comparison.

## Join two runs {#section-3}

Try `aaabbbaaa`. Then replace the middle three letters with `aaa`. How far does the count fall?

:::answer Check your answer
The first run of the program prints `3` and a newline. Changing the middle removes both boundaries, so all nine letters form one run. You get `1` and a newline.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
