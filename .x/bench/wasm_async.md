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

The measurements used macOS arm64, Apple M5, Node 24.24.0 and V8
13.6.233.17-node.66. We ran the paired comparison below first, then
the regular cases in the same process. Each cell gives the median in
milliseconds followed by the middle half of the samples in parentheses.

| Calls | Poll | Poll with Workers | JSPI |
| --- | ---: | ---: | ---: |
| 1 ready | 0.109 (0.102–0.158) | 2.274 (1.993–2.505) | 0.048 (0.043–0.059) |
| 10,000 ready | 24.996 (23.858–27.692) | 1060.815 (996.962–1087.796) | 14.268 (13.660–14.489) |
| 20 timers | 24.151 (23.678–24.792) | 34.154 (32.303–34.819) | 23.347 (23.110–24.065) |

[JSPI](../../lyren/build/web/jspi.md#coda) lowered this loop to a 151-byte
module. Poll includes the scheduler and fuel checks. With `--workers` the
module still includes the B0 dispatcher and takes 165,997 bytes. These
times cannot isolate the cost of a single suspension or predict the cost
of a network request.

### Promise imports through Coda

We compared the stacked emitter at `01ba792a3c` with the
[Coda adapter](../../coda/graph/poll.md#promise-callbacks) at `ebdce71ed8`.
Both used the same generated JS, the default fuel policy and no
Workers. The biggest change was in the loop that never waits for a timer.

| Calls | Previous, 165,684 bytes | Current, 29,814 bytes |
| --- | ---: | ---: |
| 10,000 ready | 935.036 (908.170–1012.184) | 24.755 (23.530–26.594) |
| 20 timers | 27.994 (27.496–28.631) | 23.063 (22.880–23.535) |

To repeat the comparison, run the [setup](#reproduce-the-measurements)
through `./x boot` in both checkouts. In Bash at the current root, set
`prior` to the absolute path of the checkout at `01ba792a3c`. The
following commands build its copy of the loop and run the comparison.

```bash
old=$(mktemp -d "$prior/.work/wasm-baseline.XXXXXXXX")
(
  cd "$prior"
  "$(cat .work/boot-path)" build --dialect full --wasm-poll --js \
    tests/compiler/wasm/poll/heartbeat.lyr --out "$old/loop.wasm"
)
node tests/compiler/wasm/poll/bench.mjs "$old/loop"
```

Pass the path without the extension. The host checks that both `.js` and
`.d.ts` match byte for byte before alternating `previous` and `current`.
If either check fails, check the two revisions and rebuild both hosts
before comparing the modules.

### Where the ready loop spends CPU time

To profile the poll build alone, use the [setup above](#reproduce-the-measurements)
through `./x boot`. Each run uses the generated host, the default fuel
policy and a fresh instance. If a count or result fails, rerun the
benchmark above and check the callback rows before reading the profile.

```bash
set -euo pipefail
out=$(mktemp -d .work/poll-profile.XXXXXXXX)
"$(cat .work/boot-path)" build --dialect full --wasm-poll --js \
  tests/compiler/wasm/poll/heartbeat.lyr --out "$out/loop.wasm"
(
  cd "$out"
  echo '{"type":"module"}' > package.json
  node --cpu-prof --cpu-prof-interval=200 --cpu-prof-name=loop.cpuprofile \
    --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { run } from './loop.js'

const wasm = readFileSync('loop.wasm')
for (let i = 0; i < 3; i++) {
  let calls = 0
  const imports = { async next_frame(n) { calls++; return Number(n < 9999) } }
  assert.equal(await run({ wasm, imports }), 'value 9999\n')
  assert.equal(calls, 10000)
}
JS
)
```

In `$out/loop.cpuprofile`, count the leaf frame of each sample, grouping
by function name across callers. To see the old dispatcher, run the
setup and profile at `f83b340044`. On that revision with the host above,
12,251 of 12,677 samples (96.6%) ended in Wasm. Of the Wasm samples,
4,692 (38.3%) ended in function 8, the poll dispatcher, and 2,110 (17.2%)
in function 2, which pushes an operand. These are self samples. Counting
the entire stack under `poll` would also include synchronous JS imports.

The [B0 emitter] uses an indirect call per instruction, combining some
frame operations. The [driver](../../lyren/cli/poll.lyr) now sends this
loop through Coda, which removes that dispatcher. Function numbers in
the old profile apply only to that build. Neither profile measures time
asleep.

[B0 emitter]: ../../lyren/compiler/backends/wasm/README.md#translation-and-checks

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
| 1 scope | 2.477 (2.392–2.847) | 14.700 (14.189–15.111) | 1 |
| 16 scopes | 4.601 (4.377–4.683) | 29.749 (29.367–30.046) | 1 |
| Mutex example | 2.528 (2.493–2.577) | 14.161 (13.957–14.491) | 3 |

Local execution won for these small tasks. To decide whether to offload
larger tasks, compare them with the same `maxWorkers: 0` control. See
[task eligibility and memory](../../lyren/build/web/workers.md#which-tasks-leave-the-parent).
