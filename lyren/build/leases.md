# B0 worker leases

The [native worker](distributed.md#delegate-a-b0-compilation) can return
a valid image too late. Place `--lease-ms N` immediately after its absolute
path. Use a positive decimal of at most nine digits. Each unresolved B0
compilation gets its own interval. Omit the option to leave the wait and
admission behavior unchanged.

After boot, run this in Bash from the repository root.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/lease.XXXXXXXX")
cp -R lyren/build/tests/packages "$trial/client"
(cd "$trial/client" && "$lyr" --b0-worker "$lyr" --lease-ms 60000 \
  --build-trace "$trial/build.jsonl" task check)
cat "$trial/build.jsonl"
```

Expect the program's `A` and, if the checked reply arrived within a minute,
`worker.accepted`. A late valid reply produces `worker.expired` and then
`worker.fallback`. The client runs local C0 on the same prepared unit. A
failed child or invalid reply goes directly to fallback. Only the client
publishes. Lease metadata travels with the request and reply. It stays
out of cache keys, stored decisions, checkpoints and build products.
The [WASI worker](wasi_worker.md) uses the same lease and store but
refuses failed or expired dispatches without a local retry.

The [client](worker.lyr) samples [its own clock](native/README.md) before
dispatch and again after verifying the reply and staging any stored result.
The final sample decides admission. Installation can finish after admission.
A stalled native child can block the lane. The
[WASI launcher](wasi_worker.md#runtime-limits) arms a timer from the
remaining budget before starting the runtime.
Renewing a remote lease and managing a queue are separate operations.

## Identify one dispatch

With `--lease-ms`, the driver sends a 40-byte tag before the ordinary
[worker request](distributed.md#delegate-a-b0-compilation). Both sides
use the same `--b0-stdio` command. The tag contains the following bytes
in order.

| Bytes | Meaning |
| --- | --- |
| 0–19 | ASCII `lyren-b0-attempt-v1` and LF |
| 20–23 | Nonzero little-endian u32 attempt number, starting at 1 |
| 24–39 | Fresh 16-byte nonce from the coordinator's `/dev/urandom` |

The nonce distinguishes independent runs that issue the same number.
Without a store, each dispatch uses number 1 and a new nonce. If the
coordinator cannot read all 16 bytes it runs C0 locally. No worker clock,
path, store identifier or absolute deadline is sent.

Let `K` be the lowercase hex SHA-256 digest of the ordinary request,
excluding the tag. The worker echoes the tag, then writes the lowercase
hex SHA-256 digest of `tag || K || image`, then the image. The client
checks the exact tag and recomputes the digest before staging anything.
Changing just the echoed tag invalidates the binding. A tag mismatch
produces `worker.mismatch` followed by `worker.fallback`. A short or
damaged reply can go directly to fallback. A leased dispatch never
retries with the tag removed. Older workers can still handle unleased
requests. A worker that rejects the tagged format causes local fallback.

These checks detect delayed and mixed-up replies under the assumption
of fresh nonces. They cannot establish worker identity or honesty. A
trusted relay must forward the entire frame unchanged in both directions.

## Recover a local decision

The controller runs `lyr --init-leases DIR KEYFILE` once per generation.
Use fresh absolute paths under private directories on a local filesystem.
Give trusted clients the store path and place `--lease-store DIR` just
after `--lease-ms N`. Keep the key file outside the store and workspace.
To try a restart after boot, run this in Bash from the repository root.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/lease-store.XXXXXXXX")
"$lyr" --init-leases "$trial/store" "$trial/operator.key"
for client in writer reader; do
  cp -R lyren/build/tests/packages "$trial/$client"
  (cd "$trial/$client" && "$lyr" --b0-worker "$lyr" --lease-ms 60000 \
    --lease-store "$trial/store" --build-trace "$trial/$client.jsonl" \
    build //app:run)
  cat "$trial/$client.jsonl"
done
cmp "$trial/writer/.work/dev/app/run.b0" "$trial/reader/.work/dev/app/run.b0"
```

Expect `lease.claimed` and `lease.committed` from the writer, then
`lease.replayed` without a worker call from the reader. The images must
match. Local, checkpoint and shared hits still skip dispatch altogether.

The [coordinator](coordinator.lyr) keys a directory by the stable digest
`K`. A fresh dispatch for the same request keeps that directory. The
driver takes an exclusive lock on this directory before reading `state`
and holds it through dispatch and publication. Only the lock holder can
write. A caller for the same request waits, even if the deadline passes.
Other requests have independent locks. The worker never inherits the lock
across exec. Its reply channel belongs to one attempt.

* The body of `state` is a nonzero little-endian u32 attempt number, followed
  by the complete B0 image only when committed. A 64-byte lowercase hex
  SHA-256 digest precedes the body. Hash ASCII `lyren-b0-lease-v1`, LF,
  the 64-byte request digest in hex and the body in order.
* Before dispatch, publish the attempt number and create an `issued` marker
  if absent. Each write closes `state.next` before renaming it over `state`.
  Check the deadline under the lock after staging a verified reply. Only
  a live attempt can publish that image. A local fallback never writes it.
* On restart, ignore any staging file. Revoke an unfinished attempt and
  claim its successor with a new local time origin. No clock value is
  persisted. Recheck a committed image and return it unchanged, even if
  the first client stopped before acknowledging the result.
* Refuse corrupt state, missing state after issuance or attempt exhaustion.
  Keep the directory stable. Deleting both files or rolling back the store
  loses the evidence of issuance. The checksum cannot authenticate writers.

This covers process interruption on one host with working advisory locks
and atomic same-directory rename. There is no flush for power loss, remote
preemption, multi-host failover or cleanup policy. The single decision is
for a worker request. Client builds can each install the same result.

## Control access

Initialization creates a 32-byte random key file (mode 0600), then the
store (0700). Both creations are exclusive. The 128 bytes of `authority`
are two lowercase hex SHA-256 digests. The second hashes the raw key.
The first hashes ASCII `lyren-b0-authority-v1`, LF and the second digest
in hex. The checksum detects accidental damage. Keep the store private
to trusted coordinators. Anyone able to write it can replace these bytes.

Only the controller needs the key file. A build validates the public
record at startup and compares all 128 bytes under the store lock before
claim, replay, commit or local fallback. The worker protocol carries
neither the file path nor key bytes. A native child still runs with the
client's filesystem permissions. A worker that can read the file can
exercise control. Isolate untrusted workers from both paths using a
separate account or sandbox before connecting them to a trusted relay.
For a trusted compiler that needs only streams, the [WASI worker](wasi_worker.md)
withholds all host directories from the guest.

Missing or corrupt authority fails closed. An older store or a directory
created with `mkdir` cannot be adopted. Initialization may leave a key or
an incomplete directory after interruption. Start with two fresh paths.
If a key is lost, quiesce clients before retiring that generation.

## Stop a generation

From another process, run `lyr --stop-leases DIR cancel KEYFILE` to cancel
pending leases, or `lyr --stop-leases DIR policy-change KEYFILE` before
switching policy. A missing key or a verifier mismatch fails even for a
repeat stop. Both commands permanently close that generation. Repeating
the same reason succeeds. A different reason fails and preserves the
first one. Use a fresh store and key to start again.

After boot, run this in Bash from the repository root.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/lease-stop.XXXXXXXX")
"$lyr" --init-leases "$trial/store" "$trial/operator.key"
cp -R lyren/build/tests/packages "$trial/writer"
(cd "$trial/writer" && "$lyr" --b0-worker "$lyr" --lease-ms 60000 \
  --lease-store "$trial/store" build //app:run)
"$lyr" --stop-leases "$trial/store" policy-change "$trial/operator.key"
cp -R lyren/build/tests/packages "$trial/blocked"
if (cd "$trial/blocked" && "$lyr" --b0-worker "$lyr" --lease-ms 60000 \
    --lease-store "$trial/store" --build-trace "$trial/blocked.jsonl" \
    build //app:run); then
  echo 'unexpected replay' >&2
  exit 1
fi
grep lease.policy_changed "$trial/blocked.jsonl"
test ! -e "$trial/blocked/.work/dev/app/run.b0"
```

Expect `B0 lease policy changed.` and a `lease.policy_changed` event.
Cancellation reports `lease.cancelled`. The original image remains intact.

The stop command takes the store lock exclusively, checks the key and writes
`stopped` with the exact reason and no newline. An empty, unreadable or
invalid record also prevents use. Keep this file for the life of the
store. A client takes the request lock first and a shared store lock for
claim or replay. It releases the store lock while waiting for the worker
and staging its response. It reacquires the shared lock before checking
the stop record and sampling the deadline, then holds it through rename.
The stop command never needs the request lock.

If a stop wins, the pending worker cannot commit. The driver discards
staged bytes and fails the request. It also checks for a stop before
starting a local fallback after a failed worker. If commit or replay wins
first, that decision stands. Later clients cannot replay from the closed
store. A [managed WASI guard](wasi_worker.md#interrupt-a-running-guest)
also watches for the stop and interrupts its own runtime child. The
controller never signals or waits for workers. Trusted native workers
can keep running. A stop cannot undo an authorized installation,
interrupt local C0 or invalidate local, shared or checkpoint hits.
Operators must signal a policy change explicitly. A new policy must also
select suitable inputs, tools and cache permissions.

## Checked transitions

[commit_machine.lyr](../../tests/dependent/commit_machine.lyr) uses the
existing dependent dialect. To describe a machine, supply pending state
`s`, events `e`, results `r`, and a predicate `permit x msg y` over the
current state, event and proposed result. A step has this type.

```text
∀ (x : s) (msg : e) -> change s (y : r, permit x msg y)
```

A step can remain pending or supply a result with its evidence. The
runner counts publications and owns the terminal state. By induction on
any finite event history, `once` proves that the count equals zero while
pending and one once committed. `terminal` proves that every later event
leaves the winner and count unchanged. These laws apply to any step with
this type. Each machine must still choose a sufficient predicate.

[cache_lease.lyr](../../tests/dependent/cache_lease.lyr) fixes a run, node
and generation. Its predicate requires an actual held lease, the recorded
finish for this exact receipt, a nondecreasing coordinator reading, a
reading strictly before expiry and the current attempt number. The receipt
represents a result already checked for this action. A finish includes no
worker timestamp. The clock domain is an index of `instant`. A reading
tagged `remote` cannot discharge the `coordinator` requirement.

| Pending state and event | Coordinator decision |
| --- | --- |
| Ready, claim | Assign the next number and record the local deadline. |
| Held, any observation at or past expiry | Revoke and advance the number. Retry needs a new claim. A delayed timer cannot let a finish slip through. |
| Held, timely renewal of this attempt | Keep the later of the current and proposed coordinator deadlines. Duplicates and reordering cannot accumulate extensions or shorten a lease. |
| Held, matching cancellation | Revoke and advance the number. |
| Held, timely finish of this attempt | Require the evidence above and commit once. |
| Clock regression | Revoke any held lease and retain the last reading. |
| Restart | Revoke any held lease, retain the next unused number and reset the time origin. |
| Other observations | Advance the reading and retain the assignment. |

The model assumes a single serialized decision per event, a durable next
number and winner, and coordinator-approved durations within the run
budget. A new clock origin requires restart. Never transfer a raw deadline
between hosts or restore it across a boot. Recheck the current attempt
and time inside the coordinator's commit transaction after staging bytes.
An independent worker clock may schedule a renewal request locally. It
cannot decide expiry. The native driver supports local recovery only with
the store enabled. It has no renewal channel.

## Replay the checks

After boot, check the examples against the same transition function.
Separate units bound the dependent checker's conversion work. The policy
proof needs only the definitions before the sample histories.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/lease-proof.XXXXXXXX")
for example in commit renew reply; do
  cat tests/dependent/{commit_machine,cache_lease}.lyr \
    "tests/dependent/lease_$example.lyr" > "$trial/$example.lyr"
  "$lyr" check --dependent "$trial/$example.lyr" || exit 1
done
{
  cat tests/dependent/commit_machine.lyr
  sed '/^let initial :/,$d' tests/dependent/cache_lease.lyr
  sed '/^let deliver :=/,$d' tests/dependent/lease_reply.lyr
} > "$trial/base.lyr"
cat "$trial/base.lyr" tests/dependent/lease_guest.lyr > "$trial/guest.lyr"
"$lyr" check --dependent "$trial/guest.lyr" || exit 1
cat "$trial/base.lyr" tests/dependent/lease_policy.lyr > "$trial/policy.lyr"
"$lyr" check --dependent "$trial/policy.lyr" || exit 1
for example in authority interrupt; do
  sed '/^let chain :=/,$d' "$trial/policy.lyr" > "$trial/$example.lyr"
  cat "tests/dependent/lease_$example.lyr" >> "$trial/$example.lyr"
  "$lyr" check --dependent "$trial/$example.lyr" || exit 1
done
cat lyren/std/proof/{numbers,words}.lyr tests/dependent/lease_clock.lyr \
  > "$trial/clock.lyr"
"$lyr" check --dependent "$trial/clock.lyr"
```

Expect eight successful checks. [Commit examples](../../tests/dependent/lease_commit.lyr)
expire attempt 1 at tick 2. Its delayed answer cannot displace attempt 2.
[Control examples](../../tests/dependent/lease_renew.lyr) cover renewal,
cancellation, rollback, restart and stale requests. The `takeover` proof
quantifies over every prior reading, attempt, deadline and new duration.
Small tick values bound the examples only. In the temporary `commit.lyr`, replace
`if_current a.0 r.0` with `if_current a.0 a.0`. Expect E38. Replacing the
live proof with `refl` must give E37. A capacity error is inconclusive.

[lease_reply.lyr](../../tests/dependent/lease_reply.lyr) adds two equalities
to the evidence for a commit. The received attempt and nonce must match
the local dispatch. Even when both match, the original machine must permit
the finish. This rules out a matching pair for a revoked assignment.
The proof assumes a checked binding to this request and image. It treats
nonces as abstract values and assumes no uniqueness theorem about the host.

[lease_guest.lyr](../../tests/dependent/lease_guest.lyr) adds evidence
that the echoed request key matches. A native retry requires evidence
that the backend is trusted. `recover isolated` reduces to refusal.
The positive control admits the current ticket with time remaining.
`finish_guest` wraps that admission with evidence of a successful exit
and both stream lengths below the first disallowed length. A failed
exit or either stream reaching that length refuses the same ticket.
The model assumes faithful status and length readings, framing, fresh
streams and an open store. The [WASI tests](wasi_worker.md#checks)
cover host behavior.

[lease_policy.lyr](../../tests/dependent/lease_policy.lyr) wraps that
reply machine. Publication requires evidence for a running generation
and the exact delivery. `stop_live` closes any pending state. By induction
on any finite sequence of subsequent deliveries and stops, `never_reopens`
retains the first reason with zero publications. `winner_stays` preserves
a prior commit. The store lock implements the assumed ordering. The proof
does not model filesystem calls or the admission of unrelated cache hits.

[lease_authority.lyr](../../tests/dependent/lease_authority.lyr) gates
the policy machine's stop operation. A grant carries evidence that the
presented verifier equals the generation's verifier. For any ledger and
either reason, `worker_cannot_stop` preserves the ledger without a key and
`other_generation` preserves it whenever comparison reports a mismatch.
`check_self` proves by induction that a verifier matches itself.
`controller_decision` then recovers the policy machine's exact transition
for every matching key, ledger and reason, including a previous winner.
The model assumes faithful native comparison and represents verifiers
by equality classes. It does not prove key secrecy or process isolation.

[lease_interrupt.lyr](../../tests/dependent/lease_interrupt.lyr) checks
the guard's decision after each wait. A signal carries evidence of the
exact positive child PID, an outstanding wait and a stop marker or lookup
failure. A completed wait or wait error cannot authorize a signal.
Reporting an interruption requires a successful second wait on that child.
`exit_race` covers a reply that beats the guard's next lookup after a stop.
The proof assumes an exclusive waiter, faithful host results and a stable
directory. It does not verify machine code or bound interruption latency.

[lease_clock.lyr](../../tests/dependent/lease_clock.lyr) checks the arithmetic
of [lease_live](lease.lyr). For normalized seconds and nanoseconds, forward
seconds and the CLI duration bound, the split sum and carry fit in u32.
Both accepting branches imply strictly less than the mathematical deadline.
Both remaining cases imply expiry. The native comparison rejects a visible
clock regression, including seconds wrap. It assumes a single clock origin
and an interval shorter than a full cycle of the host's u32 seconds. Trace
milliseconds wrap much sooner and never decide admission.

For a live interval, `armed` proves the remaining millisecond count is
positive. `covers_remaining` and `rounds_less_than_one` bound the interval
from the sample to the rounded deadline. It covers the exact time left
with less than one millisecond of excess. They assume the forward
whole-second difference and normalized fractional readings. They make
no claim about scheduling or signal delivery. The native fixture checks
both inequalities on actual timer arguments, including one nanosecond
remaining and the largest command-line duration.

The [native fixture](tests/handoff.lyr) runs the checks, changes one
premise at a time and demands E37 or E38. It uses actual native comparison
results to select inequalities over unbounded nanoseconds for the checker.
It also stops a private driver after staging and after commit. The checker
replays the observed attempt numbers with abstract ticks and a symbol for
the byte-checked image. It feeds an expired reply to the next attempt
and to another run with the same number. The checker sees the actual
attempt numbers and whether the 16-byte nonces agree. A separate test
changes only the tag on an old reply. Two clients exercise the same
request concurrently. The [control fixture](tests/lease_control.lyr)
tries to stop from the worker, then independently closes a generation
while a worker holds back a valid reply or a failure. Neither case may
install a product after the stop. For each stop reason the test waits
for four managed runtimes to finish writing their replies. All four must
report interruption and leave their attempts uncommitted. The final
marker, products and checkpoint manifest must all be absent.
These tests leave host clock correctness, the compiler, storage atomicity,
concurrency and eventual progress outside the proof.

The [lease simulator](lease_simulation.md) checks every transition in a
bounded model against these rules and replays schedules by number.
