# Reverse a buffer

Read up to 16 bytes of the first line and reverse them in place. Try ASCII text so each letter occupies one byte.

:::hint Which byte stays put?
In a five-byte word, swap the first and last bytes, then the second and fourth. What remains?
:::

```lyren
let env.core.bool.(false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, put, size)

let main :=
  | () -> (
    let buf := alloc 16;
    let n   := fill buf 0;
    let _   := reverse buf 0 n;
    let _   := show buf 0 n;
    write 10
  )

let fill : bytes -> u32 -> u32 :=
  | buf i -> match i < size buf with
    | false -> i
    | true  -> (
      let b := read 0;
      match b with
        | 4294967295 -> i
        | 10         -> i
        | _ -> (
          let _ := put (buf, (i, b));
          fill buf (i + 1)
        )
    )

let reverse : bytes -> u32 -> u32 -> u32 :=
  | buf lo hi -> match lo + 1 < hi with
    | false -> 0
    | true  -> (
      let last  := hi - 1;
      let saved := get (buf, lo);
      let _     := put (buf, (lo, get (buf, last)));
      let _     := put (buf, (last, saved));
      reverse buf (lo + 1) last
    )

let show : bytes -> u32 -> u32 -> u32 :=
  | buf i n -> match i < n with
    | false -> 0
    | true  -> (
      let _ := write (get (buf, i));
      show buf (i + 1) n
    )

```

:::play ex-buffer
Open in Playground
:::

## Run it {#section-1}

With `straw` on standard input, expect `warts` and a newline. The middle `r` stays put. An empty input produces just a newline.

## Move both ends inward {#section-2}

`fill` returns 5, so `hi` starts one past the last byte. Save the byte at `lo` before overwriting it with the byte at `hi - 1`. The next call skips both positions. Once fewer than two bytes remain, `show` can print the same buffer in index order.

## Fill every slot {#section-3}

Try `abcdefghijklmnopq`. Will the output start with `q` or `p`?

:::answer Check your answer
You get `ponmlkjihgfedcba` and a newline. The byte at index 15 is `p`. At index 16 the capacity check stops `fill` before it reads `q`.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
