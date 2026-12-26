# Ordered guards

Read one byte and decide whether it is an ASCII digit. The order of the guards lets you test one boundary at a time.

:::hint Which branch handles empty input?
The end of the stream is 4294967295. Look for the branch that handles it before comparing byte values.
:::

```lyren
let main :=
  | () -> (
    let _ := write (classify (read 0));
                 // ^?
    write 10
  )

let classify :=
  | (b : u32) : u32 -> match b with
    | 4294967295          -> 45
    | _ when b < 48       -> 63
    | _ when b < 58       -> 68
    | _                   -> 63

```

:::play guards
Open in Playground
:::

## Run it {#section-1}

Set standard input to `7`. Expect `D` followed by a line break.

## Trace the first match {#section-2}

The character `7` is byte 55. It skips the first two arms, satisfies `55 < 58` and produces 68, the code for D. At that point the earlier guard has already ruled out everything below 48.

When input ends, `read 0` returns 4294967295. This sentinel lies outside the byte range. The first arm maps it to a hyphen. Never send the sentinel directly to `write`.

## Try a change {#section-3}

Try `/`, `0`, `9` and `:` separately. Now swap the two guarded lines and try `/` again.

:::answer Check your answer
The original answers are `?`, `D`, `D` and `?`. The slash has value 47, so the swapped test `47 < 58` accepts it too early. Restore the lower bound first.
:::

## What does the zero in read mean? {#read}

Enter `7A` as standard input. Each `read 0` takes the next byte and advances the input by one. S0 ignores the value of the argument. The zero specifies neither an index nor a byte count.

Insert `let _ := read 0;` just before the first write. The extra read consumes `7`, so the next read gets `A`. The output changes from `D` to `?`.

## Tell an empty stream from a blank line {#empty}

Remove the extra read and clear the input completely. When no byte remains, `read` returns `4294967295`, the largest `u32`. This is the end-of-file marker, or EOF. The first case prints `-`.

Now enter just a newline. Its value is 10, so `10 < 48` succeeds and you get `?`. This experiment distinguishes two inputs that can look identical in the editor.

## Why does only 9 fail? {#upper-bound}

Suppose `7` still gives `D` but `9` gives `?`. In the [boundary experiment](#section-3), keep the lines in their original order and change `b < 58` to `b < 57`. Walk through the last two digits.

- `8` is 56. It passes the lower boundary and `56 < 57` succeeds.
- `9` is 57. It reaches the same guard, but `57 < 57` fails. The final wildcard returns 63.
- `:` is 58. It also reaches the wildcard, just as it did before.

Restore 58, the first value you want to exclude. Test both `9` and `:`. Raising the limit to 59 would fix the digit while accidentally admitting the colon.

## Read twice and predict both marks {#two-reads}

In the original program, repeat the binding `let _ := write (classify (read 0));` on the next line. Keep just one final `write 10`. Enter `7` without pressing Return. Will the second mark repeat the first?

The first read takes 55. Both guards inspect that same 55, so reaching the second guard costs no extra byte. The next call to `read` finds EOF and the output is `D-`. Add a newline to the input and it becomes `D?` because the [second byte is now 10](#empty). Empty input gives `--`. Neither read finds a byte.

## Keep the digit you recognized {#echo-digit}

Go back to one read. Replace only `68` with `b`. Which inputs can now reach `write` unchanged? The EOF arm has already returned 45, and the first guard has handled values below 48. The successful second guard leaves precisely 48 through 57.

With `0` the program writes 48 and you see `0`. With `7` it writes 55 and you see `7`. If you return `b - 48` instead, the latter becomes the number 7. That fits in a byte but loses the [ASCII offset](/learn/hello/#decimal-digits) needed to display the digit. Keep `b` for display and subtract 48 when you need the number for arithmetic.

## Sources {#section-4}

:::sources
[S0 · Guards](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#guarded-literals-in-revision-6) ·
[S0 · I/O](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
