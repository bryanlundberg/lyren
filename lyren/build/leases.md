# B0 worker leases

The [one-shot worker](distributed.md#delegate-a-b0-compilation) can return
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
publishes. The lease changes neither the worker protocol nor the cache key.

The [client](worker.lyr) samples [its own clock](native/README.md) before
dispatch and again after verifying the reply and staging any stored result.
This second sample decides admission. The command still waits for the child.
A stalled child can block the lane. Installation can finish after admission.
Killing a child, renewing a remote lease and managing a queue are separate
operations.

## Recover a local decision

Place `--lease-store DIR` just after `--lease-ms N`. Use an existing,
absolute, private directory on a local filesystem. Start with a fresh
directory for each run and generation. Only trusted participants with the
same policy may share it. To try a restart after boot, run this in Bash
from the repository root.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/lease-store.XXXXXXXX")
mkdir "$trial/store"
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

The [coordinator](coordinator.lyr) keys a directory by the digest of the
entire [worker request](distributed.md#delegate-a-b0-compilation). The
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

After boot, run both groups of examples against the same transition
function. Separate units bound the dependent checker's conversion work.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/lease-proof.XXXXXXXX")
for example in commit renew; do
  cat tests/dependent/{commit_machine,cache_lease}.lyr \
    "tests/dependent/lease_$example.lyr" > "$trial/$example.lyr"
  "$lyr" check --dependent "$trial/$example.lyr" || exit 1
done
cat lyren/std/proof/{numbers,words}.lyr tests/dependent/lease_clock.lyr \
  > "$trial/clock.lyr"
"$lyr" check --dependent "$trial/clock.lyr"
```

Expect three successful checks. [Commit examples](../../tests/dependent/lease_commit.lyr)
expire attempt 1 at tick 2. Its delayed answer cannot displace attempt 2.
[Control examples](../../tests/dependent/lease_renew.lyr) cover renewal,
cancellation, rollback, restart and stale requests. The `takeover` proof
quantifies over every prior reading, attempt, deadline and new duration.
Small tick values bound the examples only. In the temporary `commit.lyr`, replace
`if_current a.0 r.0` with `if_current a.0 a.0`. Expect E38. Replacing the
live proof with `refl` must give E37. A capacity error is inconclusive.

[lease_clock.lyr](../../tests/dependent/lease_clock.lyr) checks the arithmetic
of [lease_live](lease.lyr). For normalized seconds and nanoseconds, forward
seconds and the CLI duration bound, the split sum and carry fit in u32.
Both accepting branches imply strictly less than the mathematical deadline.
Both remaining cases imply expiry. The native comparison rejects a visible
clock regression, including seconds wrap. It assumes a single clock origin
and an interval shorter than a full cycle of the host's u32 seconds. Trace
milliseconds wrap much sooner and never decide admission.

The [native fixture](tests/handoff.lyr) runs the checks, changes one
premise at a time and demands E37 or E38. It uses actual native comparison
results to select inequalities over unbounded nanoseconds for the checker.
It also stops a private driver after staging and after commit. The checker
replays the observed attempt numbers with abstract ticks and a symbol for
the byte-checked image. Two clients exercise the same request concurrently.
These tests leave host clock correctness, the compiler, storage atomicity,
concurrency and eventual progress outside the proof.
