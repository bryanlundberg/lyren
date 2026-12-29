# Promise callbacks and Worker startup

[Benchmarks](README.md) · [Choose a Wasm interface](../../lyren/build/wasm.md#choose-an-interface)

The [Node host](../../tests/compiler/wasm/poll/bench.mjs) times complete
calls to `run`. It checks every result and counts the actual Worker threads.
A poll program with `--workers` still handles Promises on its parent thread.

## Reproduce the measurements

Use Bash at the repository root on Apple silicon with the Xcode command
line tools or on Linux x86-64. Use Node 24 or later. Leave `LYREN` unset to
use the driver from this checkout. Run without other benchmarks.

```bash
set -euo pipefail
./x boot
node tests/compiler/wasm/poll/bench.mjs
```

The host builds the full-dialect examples with `--js` in a private directory
under `.work`. It prints the platform and the byte counts for Wasm, JS and
the separate Worker script, then tab-separated timings. Without JSPI it
reports that omission on stderr and still checks both poll builds. An
unexpected result, callback count or thread count fails the run.

Each group rotates the first case. After two warmups per case, the host
sorts 13 times and reports the fourth, seventh and tenth in milliseconds.
Each time starts immediately before `run` and ends when it resolves. This
includes the engine's WebAssembly compilation call, instantiation, guest
execution, callbacks and any Worker startup and termination requests.
The same Node process can reuse compiled code. The host reads files and
imports JS before timing, and waits for Worker exits between samples.

## Callbacks

The [loop](../../tests/compiler/wasm/poll/heartbeat.lyr) calls `next_frame`
until the host returns zero. For N calls the counter must end at N − 1.
The callback returns a ready Promise or waits for a JS timer requesting
one millisecond on every call. Each driver uses its default scheduling.
The Worker build allows one child here. No case in this table starts one.

These measurements used `0f4b2bb30f` with the callback validation and
Worker startup checks on macOS arm64, Apple M5, Node 24.24.0 and V8
13.6.233.17-node.66. Rebuilding on `a6f86fa0c6` gave byte-identical Wasm,
scripts and declarations for all five builds. Each cell gives the median in
milliseconds followed by the middle half of the samples in parentheses.

| Calls | Poll | Poll with Workers | JSPI |
| --- | ---: | ---: | ---: |
| 1 ready | 2.214 (1.977–2.365) | 2.375 (2.324–2.534) | 0.065 (0.060–0.079) |
| 10,000 ready | 1173.006 (1125.763–1298.300) | 1172.527 (1129.611–1300.922) | 14.135 (13.370–24.134) |
| 20 timers | 33.350 (32.281–36.206) | 33.734 (32.779–37.097) | 23.628 (23.305–23.916) |

The gap was largest for ready Promises. The two builds take different
paths through the compiler. [JSPI](../../lyren/build/web/jspi.md#coda)
lowered this loop to a 151-byte module. The 165,684-byte poll module
includes the scheduler. These times cannot isolate the cost of a single
suspension or predict the cost of a network request.

## Workers

Both columns use the same Worker-enabled Wasm within each row.
[Scopes](../../tests/compiler/wasm/poll/scopes.lyr) gets its count from
one host call. Each scope spawns one increment and awaits it. The next
scope starts from that answer. With a limit of one, a single Worker
handles all 16 increments in a run. Every job still copies a snapshot.
The [mutex example](../../tests/compiler/wasm/poll/workers.lyr) runs a
local scope and then a scope of four. Both must read 31 from the lock.

| Work in one run | Local, limit 0 | With Workers | Threads started |
| --- | ---: | ---: | ---: |
| 1 scope | 2.279 (2.247–2.336) | 13.039 (12.737–13.202) | 1 |
| 16 scopes | 4.383 (4.259–4.594) | 29.186 (29.062–29.374) | 1 |
| Mutex example | 2.523 (2.488–2.536) | 13.756 (13.631–13.845) | 3 |

Local execution won for these small tasks. To decide whether to offload
larger tasks, compare them with the same `maxWorkers: 0` control. See
[task eligibility and memory](../../lyren/build/web/workers.md#which-tasks-leave-the-parent).
