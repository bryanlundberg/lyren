# What a program asks of the host

`next_coda` lowers the effect `io` in [Program mode](README.md) and these requests:

| In the source | In the module |
| --- | --- |
| `print`, `print_error`, `write_output` and `write_error` of [`env.std.host`](../std/next/host.md), and any [operation](../elaborate/host.md) `give_text` or `give_bytes` | A call of `rt_give`, which answers 0 or the number of the error |

[host.lyr](host.lyr) has the imports and the calls and [host_rt.lyr](host_rt.lyr) the functions
behind them. A function stands in the module only if something calls it.

## The effect

`io` changes neither the inputs nor the results of a function, since an operation answers an
error as a value. So a row may have it like `log`, and nothing is made for it. The order of
the calls is that of the source, because no pass of Coda moves or drops a call of an import,
a `write` or a `send`.

The host stands behind `main` alone. In Library and World mode a row with `io` stays
`unsupported effects`, as does one with `fs.read`, `fs.write`, `process`, `clock`, `random`,
`net` or an operation of the program in every mode. Any other operation with `io`, as
`pour_input`, is an `unsupported expression` at its declaration. An operation that a handler
of the program answers is one too.

## Who writes what waits

What `log`, `print` and `println` of `env.std.io` write waits in the buffer that every Coda
program has. `rt_give` keeps nothing itself. It gives its bytes to the system at once, and the
buffer goes out in front of them, on whichever stream they are. So the order of the calls is
that of the bytes, and a program learns whether the system took them.

| The program | The buffer |
| --- | --- |
| Returns from `main`, or fails | Goes out in front of the value, or of the line on the error output |
| Gives an `exit` | Goes out in `rt_exit` |
| Traps, or runs out of stack | Goes out before the status, see [how a program ends](../../coda/system/README.md#how-a-program-ends) |

## What a failed write reports

- `rt_give` writes until all bytes are out. It answers the number of the system for an
  error, 5 if the system takes nothing and 9 for a stream other than 1 and 2, as the
  [generator](../generate/program_host.lyr) does.
- On macOS a pipe that nobody reads is the error 32, which `env.std.host` calls `closed`. On
  Linux the signal ends the program, as it ends a generated one that comes through Coda.
- Output that waits and gets lost ends the program with status 1. The generator says `The
  output could not be written` then, and a Coda program says nothing.

`send` of Coda leaves the reason out on macOS, and a module with one leaves the signal of a
closed pipe as it is. So an `M` behind the `P` of the request asks for a module that calls
`write`, `__error` and `memcpy` of C instead, as the `M` of the
[lifter](../../coda/lift/README.md#on-macos) does. Such a module has no `send` at all.

## For texts made at run time

A text is one address, of its length and its bytes, and these functions ask for nothing else.
So `print "${n}"` needs only the text. `rt_give` reads its bytes during the call, so a text may end right
behind it.
