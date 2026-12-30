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
13.6.233.17-node.66. We ran the paired comparisons below first, then
the regular cases in the same process. Each cell gives the median in
milliseconds followed by the middle half of the samples in parentheses.

| Calls | Poll | Poll with Workers | JSPI |
| --- | ---: | ---: | ---: |
| 1 ready | 0.109 (0.100–0.112) | 0.122 (0.114–0.143) | 0.033 (0.028–0.052) |
| 10,000 ready | 22.923 (22.346–24.266) | 26.293 (26.072–27.235) | 13.119 (12.912–13.382) |
| 20 timers | 23.813 (23.310–24.113) | 23.472 (22.846–24.378) | 23.452 (23.404–23.631) |

[JSPI](../../lyren/build/web/jspi.md#coda) lowered this loop to a 151-byte
module. Poll includes the scheduler and fuel checks. With `--workers`,
the [extra exports](../../coda/graph/poll.md#callbacks-on-a-worker-parent)
and three globals add 39 bytes to this loop. These times cannot isolate
the cost of a single suspension or predict the cost of a network request.

### Promise imports through Coda

We compared the stacked emitter at `ef4dbb4a94` with the
[Coda adapter](../../coda/graph/poll.md#promise-callbacks) at `c6b6c7c21a`.
Each pair used the same generated JS and default fuel policy.
The poll module shrank from 166,905 to 29,335 bytes. With `--workers` it
shrank from 166,929 to 29,374 bytes. The compiler can see that this loop
has no tasks to send away. A program that can start a child keeps the
stacked emitter even if the host sets `maxWorkers: 0`.

| Build | Calls | Previous | Current |
| --- | --- | ---: | ---: |
| Poll | 10,000 ready | 974.997 (954.011–1067.336) | 25.118 (23.801–25.700) |
| Poll | 20 timers | 29.991 (28.851–30.616) | 23.588 (23.330–23.876) |
| Poll with Workers | 10,000 ready | 1098.800 (1056.902–1156.429) | 28.806 (26.735–30.866) |
| Poll with Workers | 20 timers | 31.900 (30.241–33.701) | 23.567 (23.365–24.404) |

To repeat the comparison, run the [setup](#reproduce-the-measurements)
through `./x boot` in both checkouts. In Bash at the current root, set
`prior` to the absolute path of the checkout at `ef4dbb4a94`. The
following commands build its copy of the loop and run the comparison.

```bash
old=$(mktemp -d "$prior/.work/wasm-baseline.XXXXXXXX")
(
  cd "$prior"
  lyr=$(cat .work/boot-path)
  src=tests/compiler/wasm/poll/heartbeat.lyr
  "$lyr" build --dialect full --wasm-poll --js "$src" --out "$old/loop.wasm"
  "$lyr" build --dialect full --wasm-poll --workers --js "$src" --out "$old/parent.wasm"
)
node tests/compiler/wasm/poll/bench.mjs "$old/loop" "$old/parent"
```

Pass the paths without extensions. Omit the second for the poll pair
alone. The host checks that `.js`, `.d.ts` and any `.worker.js` match
byte for byte before alternating the previous and current modules.
If a check fails, check the two revisions and rebuild both hosts.

### Repeated callback names

Each poll run keeps the UTF-8 bytes and decoded name of its most recent
callback. An exact match skips copying and decoding the name. Arguments,
results and cancellation signals still belong to individual requests.
On the loop above, 10,000 calls to `next_frame` needed one name decode
instead of 10,000. The parent JS grew by 486 bytes in both builds.

To repeat this pair, use `02ff8e7579` as the current checkout and follow
the previous recipe with `prior` at `cb06f71396`. Replace the last benchmark
command with the following.
Only use a trusted checkout since Node imports the previous JS.

```bash
echo '{"type":"module"}' > "$old/package.json"
node tests/compiler/wasm/poll/bench.mjs --hosts "$old/loop" "$old/parent"
```

This checks that the Wasm, declarations and any child script match
byte for byte. Both drivers get the same Wasm bytes. On the machine
[above](#callbacks) the paired samples gave these times in milliseconds.

| Build | Calls | Previous | Current |
| --- | --- | ---: | ---: |
| Poll | 10,000 ready | 23.946 (22.447–27.765) | 20.348 (20.031–25.951) |
| Poll | 20 timers | 23.162 (23.059–23.221) | 23.169 (23.060–23.401) |
| Poll with Workers | 10,000 ready | 26.570 (26.341–27.585) | 25.174 (24.516–26.434) |
| Poll with Workers | 20 timers | 23.343 (23.043–23.464) | 23.150 (22.912–23.889) |

Alternating names miss on every call. A run with many different callbacks
can pay the comparison cost without saving a decode.

### Interruptible waits

The Worker parent watches for child failures even without a caller signal.
JSPI watches the lifetime of its stack. Both now send completion and
cancellation to the same Promise. Queuing the abort lets a callback that
already rejected report its own error. Plain poll skips this path unless
the caller supplies a signal.

To compare the three hosts, follow the [build recipe](#promise-imports-through-coda)
at `3461f69041` with a trusted checkout at `a0fb286112` as `prior`. Later
child scripts differ and would fail the byte comparison. After building
the two poll hosts, replace the benchmark command with these steps.

```bash
(
  cd "$prior"
  "$(cat .work/boot-path)" build --dialect full --wasm-jspi --js \
    tests/compiler/wasm/poll/heartbeat.lyr --out "$old/stack.wasm"
)
echo '{"type":"module"}' > "$old/package.json"
node tests/compiler/wasm/poll/bench.mjs --hosts "$old/loop" "$old/parent" "$old/stack"
```

On the [same platform](#callbacks), three paired runs gave these medians
for 10,000 ready callbacks. Each column lists the runs in order. The
Worker parent improved in all three pairs. JSPI was slower in the third.
The poll control ran without a signal. No child started.

| Host | Previous medians (ms) | Updated medians (ms) |
| --- | ---: | ---: |
| Poll | 22.258, 20.871, 24.200 | 22.108, 20.990, 22.127 |
| Worker parent | 26.808, 26.163, 26.584 | 24.704, 24.081, 25.226 |
| JSPI | 12.777, 12.730, 13.369 | 11.373, 11.686, 14.135 |

The JS for each host grew by 135 bytes. Wasm, declarations and the child
script matched byte for byte.

### Synchronous JSPI callbacks

A [JSPI callback](../../lyren/build/web/jspi.md#supply-a-host) can return
a number directly. The driver still yields and checks cancellation before
passing the number to Wasm. It registers an abort listener for a Promise
or thenable and skips that step for a number.

Follow the [build recipe](#promise-imports-through-coda) and the
[JSPI comparison](#interruptible-waits) with `e8929bceee` as the trusted
prior checkout. Look for `sync` in the timings and Promise counts.
The `callbacks` control returns the same numbers through ready Promises.
The benchmark skips these JSPI comparisons if the engine lacks JSPI.

On the [same platform](#callbacks), each pair used 10,000 calls. Each
column of medians lists three runs in order. The Promise hook ran
separately after timing and included the sample harness.

| JSPI callback | Previous medians (ms) | Updated medians (ms) | Promises before → after |
| --- | ---: | ---: | ---: |
| Number | 13.787, 11.801, 10.939 | 10.152, 9.428, 9.103 | 73,140 → 20,641 |
| Ready Promise | 17.935, 13.099, 11.078 | 17.610, 12.828, 11.092 | 73,140 → 73,140 |

The numeric callback was faster in all three pairs. The ready Promise
control was slightly slower in the third pair. Node 26.8.2 gave the same
counts. The JSPI driver grew by 155 bytes. The 151-byte Wasm module,
declarations and poll builds matched byte for byte.

### Synchronous poll callbacks

The poll host and the Worker parent queue a microtask for a primitive
reply. Delivering it inline would let a later reply beat an already
fulfilled Promise in a [race](../../tests/compiler/wasm/poll/imports.mjs).
Objects and functions still go through `await` because either can have
a `then` method.

Use the [build recipe](#promise-imports-through-coda) with `5558824a34`
as the trusted prior checkout. Replace the last command with the
[`--hosts` comparison](#repeated-callback-names). The `sync` rows cover
10,000 numeric replies. On the [same platform](#callbacks), three paired
runs gave these medians. The separate Promise counts include the harness.

| Host | Previous medians (ms) | Updated medians (ms) | Promises before → after |
| --- | ---: | ---: | ---: |
| Poll | 18.676, 85.741, 23.207 | 18.556, 36.713, 20.038 | 53,138 → 23,138 |
| Worker parent | 22.090, 22.097, 22.066 | 22.359, 22.147, 22.239 | 93,154 → 63,154 |

Poll timings varied widely and the Worker parent was 0.050–0.269 ms
slower. No child started. Counts for the ready Promise control
(`callbacks`) stayed at 53,138 and 93,154 respectively. Node 26.8.2
reproduced all counts. Each parent script grew by 375 bytes. Wasm,
declarations, the child script and JSPI matched byte for byte.

### UTF-8 replies

Each poll host keeps one spare buffer per run. A reply owns its bytes
until the guest releases it, so two ready replies cannot overwrite each
other. The [tests](../../tests/compiler/wasm/poll/imports.mjs) cover
overlap, shorter writes, empty strings and the 16 KiB reply limit.

Follow the [build recipe](#promise-imports-through-coda) with `9c38a1b54d`
as the trusted prior checkout. Use the current [text loop](../../tests/compiler/wasm/poll/text.lyr)
in both builds. Set `src=$PWD/tests/compiler/wasm/poll/text.lyr` before
changing directories, omit the assignment inside the subshell and replace
the last command with the following.

```bash
echo '{"type":"module"}' > "$old/package.json"
node tests/compiler/wasm/poll/bench.mjs --text "$old/loop" "$old/parent"
```

The `text` rows time 10,000 synchronous replies alternating between
`日` and `Ω🍏`. These are three paired runs on the [same platform](#callbacks).
The first Worker parent pair had a wide spread, with both upper quartiles
above 120 ms. No child started.

| Host | Previous medians (ms) | Updated medians (ms) |
| --- | ---: | ---: |
| Poll | 21.422, 21.178, 21.453 | 21.221, 20.330, 20.188 |
| Worker parent | 34.942, 25.430, 24.993 | 29.103, 23.961, 23.854 |

In a separate run, counting distinct buffers returned by `TextEncoder.encode`
or passed to `encodeInto` gave 10,000 before and two after in each host
on both Node 24 and 26. The second input needs a larger buffer. Each JS
host grew by 649 bytes. Wasm, declarations and the child script matched
byte for byte.

### Reading large replies

The poll host remembers the request selected by the status read until
another selection or release. It checks the ID before reading each byte
and looks up a different request in the map. The guest can still change
requests. In a separate run, counting `get` calls on the pending request
map gave 10,270,000 before and 30,000 after for 10,000 replies of 1 KiB.

Follow the [UTF-8 comparison](#utf-8-replies) and the
[binary transfer recipe](#binary-transfers) with `0fbc88af60` as the
trusted prior checkout. The `text-1k` rows alternate between 1,024 ASCII
characters and 256 apples (`🍏`). Both hosts use
[`fuel: 'per-poll'`](../../lyren/build/web/poll.md#long-running-loops)
for this case because the default shared budget runs out before the end.
The short `text` control and the 1 MiB binary copy keep the default.

These are paired medians in milliseconds on the [same platform](#callbacks).
The fourth pair repeated just the text comparison. No child started.

| Host and workload | Previous | Updated |
| --- | ---: | ---: |
| Poll, 1 KiB | 148.220, 123.213, 120.818, 119.243 | 145.298, 113.671, 112.894, 109.546 |
| Worker parent, 1 KiB | 190.858, 158.089, 153.929, 158.532 | 177.481, 147.398, 143.278, 144.034 |
| Poll, short | 21.881, 20.402, 20.622, 20.264 | 21.878, 20.776, 21.022, 20.481 |
| Worker parent, short | 28.107, 25.110, 24.587, 24.215 | 27.558, 24.776, 24.159, 24.021 |
| Poll, binary | 19.919, 18.454, 19.764 | 18.750, 17.159, 18.959 |
| Worker parent, binary | 28.460, 25.985, 27.058 | 27.226, 24.084, 25.404 |

The long replies and binary copies were faster in each pair. The short
poll control took up to 0.400 ms longer. The first long poll run had a
wide spread, with the updated middle half spanning 134.828–184.372 ms.
Each parent grew by 186 bytes. Wasm, declarations and the child script
matched byte for byte.

### Forwarding requests on the Worker parent

The [shared driver](../../lyren/build/web/poll_machine.js) reads the
parent's callback handler once per instance. The parent forwards each
byte through that local function. The child still rejects these operations.
A [nested run](../../tests/compiler/wasm/poll/rest.mjs) checks that the
parent resumes with its own reply before sending work to a child.

Use `109e141487` as the prior checkout. Run the [binary transfer
comparison](#binary-transfers) for the Worker build three times. For
the other rows use the [default benchmark](#reproduce-the-measurements)
in the order prior, updated, updated, prior, prior, updated. Each
invocation uses a fresh Node process because both scripts
changed and the paired text benchmark requires identical child scripts.

These are medians in milliseconds on the [same platform](#callbacks).
Only the [scopes and mutex](#workers) rows started children.

| Worker build | Previous | Updated |
| --- | ---: | ---: |
| 1 MiB binary copy | 22.026, 22.517, 23.411 | 17.753, 18.546, 18.842 |
| 10,000 replies of 1 KiB | 143.446, 140.882, 160.292 | 114.112, 121.845, 124.730 |
| 10,000 short replies | 23.961, 23.878, 24.675 | 23.254, 42.582, 22.979 |
| 16 scopes, one child | 30.712, 29.844, 38.477 | 29.616, 31.594, 31.164 |
| Mutex, three children | 14.781, 13.930, 14.527 | 13.794, 15.139, 15.066 |

The binary copy was also faster on Node 26.8.2 (24.326 to 19.265 ms).
The second updated short run was slower and the child timings were mixed.
Parent and child scripts each grew by 94 bytes. The single-threaded JS,
Wasm and declarations matched byte for byte.

### Waiting for the next reply

When a poll waits for any reply with no timer and an empty queue, the
first callback can resolve that wait directly. Further replies queue in
settlement order. A direct file read still waits for its own result.

Use the [build recipe](#promise-imports-through-coda) with `a8f835dfaf`
as the trusted prior checkout. Replace the last command with the
[`--hosts` comparison](#repeated-callback-names). After all timings,
the benchmark repeats 10,000 ready calls once per host with V8's
`promiseHooks.onInit` enabled. Counts include the sample harness and
the callbacks. They can vary with the engine.

On the [same platform](#callbacks), three paired runs gave the following
medians. The Promise counts agreed across all three runs.

| Host | Previous medians (ms) | Updated medians (ms) | Promises before → after |
| --- | ---: | ---: | ---: |
| Poll | 20.808, 19.526, 21.698 | 19.122, 18.236, 20.408 | 73,138 → 53,138 |
| Worker parent | 24.119, 23.333, 24.515 | 22.378, 22.533, 23.434 | 113,154 → 93,154 |

The Worker parent took slightly longer on 20 one-millisecond timers in
all three runs (0.008–0.507 ms more per run). No child started. The JS
grew by 511 bytes per parent. Wasm, declarations and the child script
matched byte for byte.

### Overlapping callbacks

The [batch loop](../../tests/compiler/wasm/poll/batch.lyr) joins three
`next_frame` calls at a time. Each callback yields for one microtask.
After 3,000 groups the guest must print `value 8997`. The benchmark checks
9,000 calls, a peak of three in flight and zero child Workers per run.

Use the [build recipe](#promise-imports-through-coda) with `b6ab5b573a`
as the trusted prior checkout. Replace the final command with the
[`--hosts` comparison](#repeated-callback-names). Look for the `batch`
rows. The current compiler emits identical JS for the two loops in
each mode. The benchmark checks this before passing the batch Wasm
to both drivers. If the scripts differ, check the two callback signatures
and rebuild both loops.

An untimed poll can take a queued reply without registering another
abort listener. The driver still counts the reply towards its next event
loop turn and checks for cancellation before resuming. On the
[same platform](#callbacks), the Promise counts included the callback
and harness in a separate run after timing.

| Host | Previous medians (ms) | Updated medians (ms) | Promises before → after |
| --- | ---: | ---: | ---: |
| Poll | 48.430, 34.964, 25.838, 27.797 | 50.423, 31.171, 25.784, 28.213 | 65,823 → 58,328 |
| Worker parent | 56.723, 27.752, 27.798, 31.003 | 51.310, 26.796, 26.922, 31.608 | 101,839 → 70,344 |

The first three pairs also ran the [JSPI control](#interruptible-waits).
Both hosts were slower in the fourth pair. The Promise counts agreed
across all four and in a separate run on Node 26.8.2.
The poll scripts each grew by 384 bytes and the shared scheduling change
added 321 bytes to JSPI. Wasm, declarations and child JS were unchanged.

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

## Binary transfers

The [copy example](../../tests/compiler/wasm/poll/write.lyr) takes a byte
buffer from JS and sends it back. Each byte crosses a synchronous import
in both directions. A closure over the import parameters could make V8
allocate a context on every call. The driver now binds the operands only
when a call suspends. A growable byte buffer replaces the temporary array
of numbers. A callback still gets its own exact-sized copy.

For each trusted checkout, run the [setup](#reproduce-the-measurements)
through `./x boot`, then build both hosts in Bash from its root.

```bash
out=$(mktemp -d "$PWD/.work/copy.XXXXXXXX")
echo '{"type":"module"}' > "$out/package.json"
src=tests/compiler/wasm/poll/write.lyr
lyr=$(cat .work/boot-path)
"$lyr" build --dialect full --wasm-poll --js "$src" --out "$out/poll.wasm"
"$lyr" build --dialect full --wasm-poll --workers --js "$src" --out "$out/workers.wasm"
echo "$out"
```

Set `old` and `new` to the printed directories for `bdafb9c918` and the
updated driver. Run the [benchmark](../../tests/compiler/wasm/poll/bench_bytes.mjs)
from the updated checkout. If the guest bytes differ, check the compiler
revisions before comparing drivers. No child starts in either mode.

```bash
bench=tests/compiler/wasm/poll/bench_bytes.mjs
for mode in poll workers; do
  node "$bench" "$old/$mode" "$new/$mode"
  for host in "$old/$mode" "$new/$mode"; do
    node --expose-gc --trace-gc-nvp "$bench" "$host" > "$host.trace"
    awk '/^begin copies/ {active=1} /^end copies/ {active=0; done=1}
      active {for (i=1; i<=NF; i++) if ($i ~ /^allocated=/) {
        split($i, a, "="); bytes+=a[2]
      }}
      END {if (!done || !bytes) exit 1; printf "%.0f bytes\n", bytes}' "$host.trace"
  done
done
```

Each timing sample copies 1 MiB in 4096-byte chunks. The host retains all
chunks and verifies their contents and buffer sizes after timing. The
output gives the quartiles in milliseconds as [above](#reproduce-the-measurements).
On the [same platform](#callbacks), the medians varied across four paired
runs. Both updated drivers were faster in each pair.

| Mode | Previous medians (ms) | Updated medians (ms) |
| --- | ---: | ---: |
| Poll | 98.273, 50.801, 25.108, 24.647 | 88.480, 31.159, 21.312, 20.662 |
| Worker parent | 29.435, 32.788, 30.406, 31.021 | 28.057, 28.855, 27.839, 27.361 |

With `--expose-gc` the host instead copies 8 MiB three times in one
process per build. The sum of V8's `allocated` fields between the two
forced collections includes the checks. It fell from 3,211,542,200 to
48,925,032 bytes for poll and from 3,215,211,064 to 79,506,152 for the
Worker parent. This measures cumulative V8 heap allocation. It excludes
external buffer storage and says nothing about peak memory.

## Log output

Wasm writes the transcript one byte at a time. Each instance now starts
with a 64-byte buffer and doubles its capacity when full. The host decodes
the used bytes once, including on failure. This avoids the previous array
of numbers and the final copy into a typed array.

Follow the [setup](#reproduce-the-measurements) through `./x boot` at
`4112e118f1` and in the updated checkout. From the updated root, set
`prior` to the absolute path of the earlier trusted checkout. Build the
[log loop](../../tests/compiler/wasm/poll/transcript.mjs) with both drivers.

```bash
out=$(mktemp -d "$PWD/.work/transcript.XXXXXXXX")
echo '{"type":"module"}' > "$out/package.json"
node --input-type=module > "$out/lines.lyr" <<'JS'
import { program } from './tests/compiler/wasm/poll/transcript.mjs'
process.stdout.write(program)
JS
bench=tests/compiler/wasm/poll/bench_bytes.mjs
for mode in poll workers; do
  flags=(--wasm-poll)
  if [ "$mode" = workers ]; then flags+=(--workers); fi
  for version in old new; do
    root=$PWD
    if [ "$version" = old ]; then root=$prior; fi
    "$(cat "$root/.work/boot-path")" build --dialect full "${flags[@]}" --js \
      "$out/lines.lyr" --out "$out/$version-$mode.wasm"
  done
  node "$bench" --transcript "$out/old-$mode" "$out/new-$mode"
done
```

The two hosts use identical Wasm per mode. Each sample checks all
1,047,563 UTF-8 bytes as text and counts 1,025 callbacks. No child starts.
On the [same platform](#callbacks), three paired runs gave these medians
after two warmups and 13 samples per host. Each JS file grew by 469 bytes,
including the child script.

| Mode | Previous medians (ms) | Updated medians (ms) |
| --- | ---: | ---: |
| Poll | 19.442, 19.331, 19.139 | 14.598, 14.793, 14.675 |
| Worker parent | 21.164, 20.412, 20.595 | 16.423, 16.561, 15.463 |

For the [allocation check](#binary-transfers), use `"$out/old-$mode"` and
`"$out/new-$mode"` as the hosts and add `--transcript` after `"$bench"`.
Three transcripts including checks allocated 110,425,048 then 16,355,424
V8 heap bytes for poll and 116,051,776 then 21,934,280 for the Worker
parent. The totals exclude the external storage for the growing buffers.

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
| 1 scope | 2.855 (2.655–3.104) | 15.030 (14.582–16.581) | 1 |
| 16 scopes | 4.564 (4.446–4.864) | 30.307 (29.585–31.642) | 1 |
| Mutex example | 3.047 (2.882–3.125) | 16.178 (15.866–17.365) | 3 |

Local execution won for these small tasks. To decide whether to offload
larger tasks, compare them with the same `maxWorkers: 0` control. See
[task eligibility and memory](../../lyren/build/web/workers.md#which-tasks-leave-the-parent).

### Worker snapshots

The generated parent scans memory at spawn and copies the 4 KiB blocks
that contain data. A dense image uses a full copy. The child restores
all bytes, including zeros, before it resumes. The [compatibility
tests](../../tests/compiler/wasm/poll/compat.test.mjs) check both forms
and reject older Worker scripts before sending memory.

Boot both trusted checkouts as [above](#reproduce-the-measurements). Set
`prior` to the absolute path of the checkout at `85e82412e5`. Run in
the updated checkout.

```bash
out=$(mktemp -d "$PWD/.work/snapshots.XXXXXXXX")
echo '{"type":"module"}' > "$out/package.json"
src=tests/compiler/wasm/poll/scopes.lyr
for version in old new; do
  root=$PWD
  if [ "$version" = old ]; then root=$prior; fi
  "$(cat "$root/.work/boot-path")" build --dialect full --wasm-poll --workers \
    --js "$src" --out "$out/$version.wasm"
done
for n in 1 16 128; do
  node tests/compiler/wasm/poll/bench_bytes.mjs --scopes "$n" "$out/old" "$out/new"
done
```

Each sample checks that one Worker performs all increments and that the
result equals the scope count. Timing includes startup. A separate run
sums the buffers in transfer lists before dispatch. This excludes message
metadata and the shared lock table. The table gives the medians of three
paired runs on the [same platform](#callbacks) in milliseconds.

| Scopes | Previous | Updated | Buffers before → after |
| ---: | ---: | ---: | ---: |
| 1 | 12.763, 12.967, 13.097 | 12.841, 12.960, 12.720 | 1,088 KiB → 40 KiB |
| 16 | 29.958, 29.703, 29.896 | 27.381, 27.277, 27.092 | 17 MiB → 640 KiB |
| 128 | 129.642, 127.032, 126.927 | 121.403, 120.189, 121.671 | 136 MiB → 5 MiB |

One scope was 0.078 ms slower in the first pair. The repeated scopes
were faster in every pair. Node 26.8.2 gave the same buffer sizes and
also improved at 16 and 128 scopes. These tasks use only ten blocks.
Programs with data in every block still pay for the scan. The parent
grew by 1,330 bytes and the child by 516. Wasm, declarations and the
single-threaded driver matched byte for byte.
