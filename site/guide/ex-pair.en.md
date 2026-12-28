# Swap neighbors

Read the first line two bytes at a time. Print each pair in reverse order.

:::hint What happens to an odd byte?
Look for the two arms that write `a` when the second read reaches a line feed or the end of input.
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := pairs ();
    write 10
  )

let pairs : () -> u32 :=
  | () -> (
    let a := read 0;
    match a with
      | 4294967295 -> 0
      | 10         -> 0
      | _ -> (
        let b := read 0;
        match b with
          | 4294967295 -> write a
          | 10         -> write a
          | _ -> (
            let _ := write b;
            let _ := write a;
            pairs ()
          )
      )
  )

```

:::play ex-pair
Open in Playground
:::

## Run it {#section-1}

With `ABCDE` on standard input, expect `BADCE` and a newline. Within each of the pairs `AB` and `CD`, the two bytes change places. The last `E` stays put.

## Stop between reads {#section-2}

The first read saves a byte in `a`. Only a second data byte lets the program write `b` before `a` and start another pair. If that read finds a newline, the waiting `a` is written once and `main` ends the line.

## Give the last byte a partner {#section-3}

Try `ABCDEF` without a trailing newline. Then use the original output `BADCE` as input.

:::answer Check your answer
The new pair `EF` becomes `FE`, giving `BADCFE`. Swapping `BA` and `DC` internally a second time restores `ABCDE`. Both results end with a newline.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
