# Programs that rest

[Files](files.md)

With the line `poll` in front of a module, `compile_wasi` makes a WebAssembly module for a host
that runs the program piece by piece, such as a page that waits for a timer.
[`lyr build --wasm-poll`](../../lyren/build/web/poll.md) asks for it and says what a host has to
do. This page says how the program and the compiler agree.

```sh
{ echo poll; cat module.cw; } | compile_wasi > program.wasm
```

The module of the request exports `main : () -> ()` and may use `read` and `write`. It imports
nothing and gives no name to anything else outside. The result has

| Name | Kind | Signature | Meaning |
| --- | --- | --- | --- |
| `env.wait` | import, if the module has a `read` | (i32, i32) → () | The seconds and nanoseconds until the next call |
| `env.write` | import, if it has a `write` | (i32) → () | One byte of output |
| `poll` | export | (i32) → i32 | Run `main` once. The input is 0 at first and then the last answer |

## What the program says

`main` runs once for each call, and the memory keeps what it stores. So a program that waits
returns, and finds in its memory where it has to go on. It tells its host the rest with the two
actions that each module of Coda has:

| `main` does | `poll` answers |
| --- | --- |
| No `read` | 0. The program is done |
| One `read`, then eight `write` | A ticket for the next call. The bytes are the seconds and the nanoseconds, the high byte of each first. They go to `env.wait` in place of `env.write` |
| Two `read` | −1. The program failed. What it writes behind the second one is output again |

Each `read` answers 0. The [runtime of such a
program](../../lyren/generate/turns.md#a-program-that-rests) does all this in a few lines.

## What the module holds

[poll_host.lyr](poll_host.lyr) writes three functions behind those of the module: `read`,
`write` and `poll`. They have three globals:

| Global | Contents |
| --- | --- |
| Ticket | What the next call has to bring, as an `i64`. It is −1 while one runs, after the end and behind a trap, and no `i32` without a sign is that number |
| Reads | How often `main` has used `read` in this call |
| Time | The eight bytes behind one `read` |

So a second call for one ticket traps, and so does a call from `env.write` or `env.wait`, for
the ticket is gone before `main` starts. A program without `read` never waits. It has only the
first global, and each `write` is a call of the host.

If the module has a `room`, each call starts with all of it, since the last one has returned
from every function.

## Promise callbacks

The Lyren driver uses a private `control` request for a [resting
program](../../lyren/generate/turns.md#a-program-that-rests) with Promise
imports. The module still exports only `poll`. It imports `env.control`
and `env.write` with the same [operations](../../lyren/build/web/promises.md#control-operations)
as the stacked implementation. Applications can use either generated JS
or a custom host without selecting the emitter.

The compiler and the runtime use the following internal encoding. A
`read` opens a command and returns the previous reply. A `write` of 0
signals failure and 2 closes a reply. Other commands have a byte for the
operation and two little-endian words. Commands 253 and 254 transfer
[byte runs](../../lyren/compiler/backends/wasm/README.md#poll-module).
Ordinary output goes to `env.write`. Command 1 saves a wait. Only after
`main` returns does the adapter call `control(1, seconds, nanos)`, renew
the budget if the result is 1 and issue the next positive ticket.

The driver lifts this program with `ES`, preserving `spend` for the
[five-billion-instruction budget](../../lyren/build/web/poll.md#long-running-loops).
The adapter requires `read`, `write` and `spend`. It answers
`unsupported control` if any is absent. Direct file calls can still
wait within a function and use the stacked emitter.

### Callbacks on a Worker parent

For `--workers`, the [driver](../../lyren/cli/poll.lyr) asks the generator
for `W` first. Only that program records whether any task can leave.
If all tasks stay local, the driver tries `R` with the private `worker`
request. This keeps the checked machine and its budget for callbacks,
timers and programs that finish on the first poll. A refusal keeps the
original `W` program, as does a task that might leave.

This request uses the control adapter and preserves the
[Worker exports](../../lyren/build/web/workers.md#supply-a-host).
It requires memory and adds three independent mutable globals for the
snapshot fields. No operation 3 can occur, so these globals start at
zero and the guest never reads them. The live ticket, pending reply and
fuel remain private. Without memory the compiler answers `unsupported memory`.

The Worker adapter requires `write` and `spend`. If optimization removes
the last `read`, the module still imports `env.control` at index 0 and
writes directly to `env.write` at index 1. The snapshot globals then
follow the ticket. The first poll finishes without calling `env.control`.

## Refusals

A module with imports is `unsupported import`. All others are those of [a
command](README.md#compile-a-module).

## What it brings

Before, each such module held an interpreter for the machine code of the program and the
[machine of a test](../../lyren/generate/runtime_poll.lyr) in full. On 2026-12-28, 460 programs of
the tests write the same both ways. Times are those of Node.js 22.24:

| For all 460 | Before | Now |
| --- | ---: | ---: |
| Bytes | 70,609,585 | 3,116,694 |
| Milliseconds to compile the modules | 1,068 | 61 |
| Milliseconds to run them | 1,187 | 12 |

A program that waits once and prints a number takes 2,577 bytes, before 98,135. One that does
nothing takes 311, before 59,941.

In 80 of them the program itself and what it reaches had this to spare:

| What | Bytes less |
| --- | ---: |
| Addresses that [start from one another](webassembly.md#addresses-that-lie-close-together) | 3 percent |
| [Checks](webassembly.md#checks-that-the-engine-makes) of sums of sums | 4 percent |
| Frames that [nobody counts](../lift/README.md) | 14 percent |
| Masks of bytes that are small | 2 percent |
