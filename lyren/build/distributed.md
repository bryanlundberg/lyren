# Distributed builds and resuming a build

This proposal extends [shared B0 reuse](shared_cache.md) for
[#3948](https://github.com/ubugeeei-prod/lyren/issues/3948). A second machine
can finish a build from any set of complete, independently checked outputs.
A worker can produce one missing output. A trace can explain why it ran.
All three operations refer to the same action graph.

Try the [B0 handoff](#save-and-resume-b0), [local worker](#delegate-a-b0-compilation),
[local trace](#trace-a-local-build) and [Lyren model](#check-the-model).
The coordinator, network transport, distributed checkpoints and trace
exporter are proposals. The directory handoff preserves existing cache protocols.

## Save and resume B0

One job can now build a binary and another can run a task that needs it.
Use the same packed tools, stable inputs and a **trusted producer**. A digest
detects damage. Anyone who can replace the manifest and files can supply
executable code. Keep both private, including every parent directory, and
give consumers read-only access. Use a fresh absolute directory name
outside the workspace inputs and outputs, with an existing parent.

After `./x boot`, run this example in Bash at the repository root.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/handoff.XXXXXXXX")
for job in producer consumer; do
  cp -R lyren/build/tests/packages "$trial/$job"
done
(cd "$trial/producer" && "$lyr" --save-checkpoint "$trial/b0" build //app:run)
(cd "$trial/consumer" && "$lyr" --build-trace "$trial/resume.jsonl" \
  --resume-checkpoint "$trial/b0" task check)
cmp "$trial"/{producer,consumer}/.work/dev/app/run.b0
cat "$trial/resume.jsonl"
```

Expect `Built`, then `Restored` and the program's `A`. The trace shows
`checkpoint.hit`, `action.restored` and `step.passed`. Repeat the consumer
command with a fresh trace path. Expect `action.exact` and no checkpoint
object read. To pass a checkpoint between jobs, transfer the entire sealed
directory through a trusted channel after the producer exits successfully.
Each job keeps its own checkout and `.work`.

The [driver](checkpoint.lyr) accepts ordinary cache options first, then
optional `--b0-worker FILE` and `--build-trace FILE`, then one checkpoint option.

- `--save-checkpoint DIR build` can select a label or build the workspace
  in parallel. It exports only complete S0 binary and suite images (B and T).
  It bypasses local product reuse for these actions to capture their full
  inputs. A separately enabled trusted shared cache can still supply an
  exact match. A local comparison that ignored unused bodies cannot issue
  a result for the new key. An existing destination, no eligible images
  or an export error fails the command. Local outputs can survive a failed
  export. Retry with a fresh directory.
- `--resume-checkpoint DIR` accepts `build`, `test`, `task` and `ci`. It
  checks the inventory once, then follows the ordinary local checks. Only
  an unresolved B0 action can read a checkpoint object. A valid hit follows
  the normal locked product installation path. A miss keeps the ordinary
  shared lookup, if enabled, and local compilation. A resumed build does
  not populate the shared cache from a checkpoint hit. A test still runs
  under the ordinary [report policy](shared_results.md).

### Local directory format

The writer creates a new directory with mode 0700. For each eligible action,
it writes the raw image to a new 0600 file named by the [B0 action digest](shared_cache.md#action-key-and-directory-format).
After closing the file the worker opens the checkpoint directory separately
and holds an exclusive lock on it for one fixed-size write to the parent's
private descriptor. This serializes updates to the shared file position while
leaving object creation parallel. The parent waits for a successful build,
writes `pending` and renames it to `manifest` on the same filesystem.
Partial directories without a valid manifest supply no results.

The manifest has three consecutive parts.

1. The ASCII bytes `lyren-b0-checkpoint-v1` followed by LF.
2. SHA-256 of that header including LF followed by all rows.
3. From 1 to 4,096 rows in completion order. A row is the action digest
   followed by SHA-256 of that action digest's ASCII bytes and the raw image.
   Every digest uses 64 lowercase hexadecimal bytes. Rows have no separators.

The reader bounds the length and checks the version, framing and checksum.
It indexes the checked rows once before starting workers. Each bucket
links every row assigned to it, including duplicates. A lookup compares
the complete 64-byte action in each candidate. For each unresolved
action, it requires exactly one matching row, derives
the path from its own computed key, and checks the captured image against
the row before installation. A missing, empty, oversized (over 16 MiB) or
damaged image affects only that action. The [native test](tests/checkpoints.lyr)
damages one object and removes another, then checks the two keys actually
sent to a recording index and compares all three outputs with clean builds.
A full manifest with one duplicated action and thousands of rows sharing
a prefix must miss only on the duplicate.

This version assumes a stable local filesystem with atomic rename. It
does not promise persistence across power loss or implement remote leases,
retention, task completion records or a full graph checkpoint. Replan in
the consumer and satisfy all ordering dependencies again.

The [native test](tests/handoff.lyr) stops a private driver before the object
write, after the close, after the row, before the rename and after the rename.
Only the last case restores the image. The other four consumers rebuild it.

## Delegate a B0 compilation

Use `--b0-worker FILE` with the absolute path to a **trusted executable**.
The [driver](worker.lyr) can call another copy of itself. After boot, run
this example in Bash from the repository root.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/worker.XXXXXXXX")
cp -R lyren/build/tests/packages "$trial/client"
for run in cold warm; do
  (cd "$trial/client" && "$lyr" --b0-worker "$lyr" \
    --build-trace "$trial/$run.jsonl" build //app:run)
  cat "$trial/$run.jsonl"
done
```

Expect `worker.accepted` then `action.built` on the first run. The second
has `action.exact` and no worker event. The option applies to `build`, `test`,
`task` and `ci`. Add [`--lease-ms N`](leases.md) immediately after the worker
path to reject replies at or after the client's monotonic deadline.
The controller first runs [`lyr --init-leases DIR KEYFILE`](leases.md#control-access).
Clients can then add [`--lease-store DIR`](leases.md#recover-a-local-decision)
to serialize identical requests and recover committed results on one host.
Only the controller needs the file for [`--stop-leases DIR cancel KEYFILE` or
`--stop-leases DIR policy-change KEYFILE`](leases.md#stop-a-generation).
Only a binary or suite that still needs C0 after the enabled
reuse checks can start a worker. Linking, specialization, suite expansion,
diagnostics, publication and execution of tests stay with the client.

For filesystem isolation, replace `--b0-worker FILE` with
[`--b0-wasi WASMTIME MODULE`](wasi_worker.md). The WASI guest has no
preopened directory. The [runtime limits](wasi_worker.md#runtime-limits)
bound output and arm a timer for the remaining lease (default 120 s).
With a lease store, a [guard](wasi_worker.md#interrupt-a-running-guest)
also interrupts its runtime child when the controller stops the generation.
A failed dispatch stops the build.

With `--b0-worker`, the client invokes `FILE --b0-stdio` once per attempt. Both sides use the
same packed C0 compiler. The worker needs no checkout. It inherits the
current directory and process permissions, with an empty environment.
The protocol discloses the complete prepared S0 unit. There is no sandbox,
authentication, forced timeout or network transport. A stalled child can block a
lane. A dishonest child can supply arbitrary code. Use only tools you would
trust to build the program directly.

1. Standard input contains ASCII `lyren-b0-worker-v1`, LF, the 64-byte
   `c0_wide` identity and the exact nonempty C0 input through EOF (at most
   16 MiB of source). The worker checks the version and compiler identity.
2. On success standard output contains SHA-256 of the request digest
   followed by the image, then the raw [B0 image](../bootstrap/b0/README.md).
   Both digests are 64 lowercase hex bytes. The inner digest covers all
   input bytes, including the header. There are no separators in the reply.
3. With a lease, [prefix both frames with the dispatch tag](leases.md#identify-one-dispatch)
   and include it before the request digest when computing the reply digest.
   The request key still covers precisely the bytes in step 1.
4. The client requires a zero exit status, recomputes the binding and checks
   B0 framing. A missing executable, failed child, stale or malformed reply
   or oversized input sends the same captured unit to local C0. Only the
   local diagnostic reaches the user on failure. The worker path and trace
   never enter an action key.

## One build across two jobs

The [workspace tasks](../../.config.lyr) put `stage` before both `smoke`
and `bootstrap`. Run `./x check --explain` after boot to see these edges.
An ordering dependency need not be a byte dependency. Record both kinds.
A job must satisfy the ordering edge even if it never reads the compiler
image. Only observed inputs enter a consumer's action key.

```mermaid
flowchart LR
  P["Job A · plan and capture"] --> S["stage · build compiler"]
  S --> M["Commit checkpoint"]
  M --> R["Job B · replan and validate"]
  R --> X["smoke · build example"]
  R --> Y["bootstrap · prepare suite"]
  X --> T["Run example"]
  Y --> U["Run or verify suite"]
  T --> J["Report according to task policy"]
  U --> J
```

Job A can leave after committing `stage`. Job B checks that the compiler
was produced for its own request. If so, it satisfies that edge and can
build the example and the suite in parallel. If only the example changes,
the compiler and the suite can still match. A suite image establishes
only that compilation succeeded.
Run the example locally. Run the suite unless an independently eligible
report passes validation.

Keep the [task driver's](README.md#native-workspace-driver) barriers,
ordered reporting and first failure. Keep [CI's](../ci/README.md) distinct
failure and cancellation rules. Do not turn an interrupted test, a failed
step or an arbitrary `run` into a completed prerequisite.

## Ownership and identity

The driver evaluates and validates the [plan](plan.md#plan-a-build) locally.
It owns diagnostics, local product locks and installation. A coordinator
owns one run's dependency counters, leases and durable decisions. Initially
run it in the driver with a transactional journal. Workers see only their
assigned immutable inputs and upload candidate outputs to a staging area.
The cache stores committed action results and content objects. An optional
collector receives traces separately.

Use these logical records. A digest denotes canonical bytes in a specified
domain. A reference conveys no permission.

| Record | Fields and purpose |
| --- | --- |
| Plan | Version, requested roots, pinned configuration and lock observations, ordered nodes, data and ordering edges, declared outputs. Bind a checkpoint to this graph. |
| Node | Stable logical target, stage and output role, prerequisites and execution requirements. A plan row number is local to one plan. |
| Action | Stage schema, ordered observed inputs, tool identities, options, relevant platforms and output contract. Its digest selects reusable work. |
| Object | Kind, codec version, byte length and digest. Check all four before decoding. |
| Assignment | Run, node, generation, attempt, action key, input root, execution class, limits and expiry. Authorizes one attempt. |
| Result | Exact action key, ordered named objects and trusted production evidence for the captured inputs. Only successful complete results qualify. |
| Checkpoint | Immutable manifest of plan identity, producing policy, and committed node-to-result references. Its content digest is the handoff handle. |
| Trace context | Optional causal metadata carried beside a request. Has no role in validation or publication. |

Keep the run, generation, attempt, worker, checkout path, checkpoint ID
and trace IDs out of semantic keys. Replanning after an unrelated edit
can reuse an unchanged action. Separate the planning host, the worker
platform and the product target. Match pinned tool bytes and platform
requirements before dispatch. A Mac worker running an emitter for Linux
does not thereby qualify to execute the Linux product.

## Where a build can stop

Start with complete B0 outputs. Then permit the following cuts separately.
Each row describes a product and what a new driver must establish.

| Boundary | Handoff rule |
| --- | --- |
| Configuration and discovery | Re-evaluate locally. An old graph can suggest nodes to inspect. It cannot establish that a newly added file is irrelevant. |
| S0 program or suite image | Use the full [B0 action](shared_cache.md#action-key-and-directory-format) for modes B and T. Check the exact toolchain and all framed inputs. |
| B0 to optimized Coda | Preserve the [lift request, passes and tool identities](shared_results.md). Require a complete checked module. Pass it to the requested writer with its own options. |
| Full dialect to optimized Coda | Use the complete input module with the separate optimizer key. Never substitute a lift result based on its filename. |
| Suite to report | Apply the existing [S0 report rules](shared_results.md#when-to-save-a-test-report), including the actual image, filter, runner, purity and complete test coverage. Replay only validated success. |
| Lowering and native linking | Initially execute locally. A missing SDK, invalid module or unsupported target cannot license another target's binary. |

The [optimizer](optimize.lyr) can return a continuation or take a fallback.
Neither satisfies a module checkpoint. Restart an interrupted optimization
at its nearest complete input. A later protocol could expose a continuation
only after specifying its complete state, compatibility and replay law.
Keep compiler arenas, process handles, partial files, credentials and the
entire mutable `.work` tree outside checkpoints.

The current directory also holds Coda modules and reports. HTTP v1 serves
only B0. Keep those formats and trust boundaries intact. Put new control
messages and other result domains in a separate versioned service. An
existing read-only cache URL never opts a caller into uploading inputs.

Keep the [Blacksmith disk](../../.github/CONTRIBUTING.md#shared-b0-builds-on-blacksmith)
as a cache of public results seeded by trusted main builds. Pull requests
can read their disposable clones. Two jobs cannot coordinate through writes
to separate clones. Use a run-scoped artifact or an authorized object store
for the handoff. A pull request must never publish into main's namespace.

## Build just the missing work

1. Validate the reachable graph before issuing work. Freeze the exact
   captured bytes used by the action. Include ordered directory membership,
   negative lookups, selected variants, tool closure, relevant environment
   and all observed dependency outputs. Keep planning and execution keys
   separate. Follow [query identity](../.x/spec/34-artifacts.md#query-identity)
   for new domains. Retain the existing encoding for existing domains.
   A worker must be able to reconstruct the same input from its input
   root, including empty files and absences, without rereading a checkout.
2. Try the exact local key and then, only where permitted, the
   [unused-body check](tests/cache_inline.md#reuse-after-an-unused-body-edit).
   A local hit issues no remote request for that action. A hit under a
   different old key cannot create an entry or checkpoint for the new key.
3. For unresolved nodes with known keys, try revalidated checkpoint entries
   and then batch the remaining exact keys using the
   [lookup rules](shared_cache.md#batch-reads). Preserve the mapping from
   every claimant to its own action. Several keys can share one downloaded
   blob, but each needs its own authorization and validation.
4. On a miss, enqueue a node once its required predecessors have succeeded.
   If a key depends on an unknown predecessor digest, resolve that predecessor
   first. Compare the resulting digest before invalidating consumers. A
   changed upstream action with identical observed bytes can leave a
   downstream key intact. A cache hit never waives an ordering edge.
5. Coalesce identical in-flight work only within a trust domain. Give each
   waiter its own generation check. Cancel a shared attempt only when all
   waiters have left. Transfer only missing objects. Materialize final
   deliverables and inputs of local actions. Let remote consumers fetch
   other verified objects directly from the store.

Estimate the critical path from declared dependencies. Among ready actions
prefer the longest remaining path, using stable plan order to break ties.
Check worker capabilities, memory, CPU slots and per-run limits. Compare
queue, missing input upload, execution, output transfer and verification
cost with local execution. Keep small actions local when the estimate is
unfavorable or unknown. Timing can choose placement only. It cannot choose
compiler passes, semantic budgets or whether a test passed.

## Dispatch and commit

Use a single coordinator per run before attempting failover. A worker
pulls work. Only the coordinator can change a node's state. The following
operations describe the proposed protocol, independent of transport.
The [checked lease machine](leases.md#checked-transitions) covers one node
of one generation with serialized coordinator decisions.

| Operation | Decision |
| --- | --- |
| Submit | Validate the graph and pin the capture. Allocate a fresh run and generation. Reject cycles, undeclared inputs and duplicate output owners. |
| Claim | Atomically move a ready node to leased. Allocate a never-reused attempt number. Return its exact action, read-only input references and resource limits. |
| Renew | Extend only the current unexpired lease, up to the run deadline. Use the coordinator's clock. |
| Finish | Authenticate the worker and assignment. Check the full action, evidence, sizes, kinds, names and bytes before accepting staged outputs. |
| Commit | Atomically require the current unexpired lease and generation, consume it, and record one immutable result. Release dependent nodes once. |
| Cancel or expire | Revoke the attempt first. Retry with a fresh attempt, run locally under the same contract, or report an infrastructure failure. |

A node can execute more than once. Only one attempt can commit. For
example, worker A loses attempt 3. Worker B receives attempt 4 for the
same node. Accept B only while its lease is live. A later message from A
cannot change the result, even if it carries the same bytes. Repeating B's
identical commit returns the original acknowledgment without another
publication. Reject conflicting repeats. Quarantine differing successful
bytes for one semantic key and compare with a trusted clean build.

Do expensive work outside output locks. Upload immutable objects first
and verify them in private storage. In the commit transaction recheck run,
node, generation, attempt, cancellation and current policy. Record the
result and any pending cache publication in the same durable transaction.
Retry the publication idempotently. A crash after upload leaves at most
unreferenced objects. A crash after commit can recover the decision.
A cache publication failure cannot invalidate a successful local build.

For installation, hold the normal [product lock](workspace.lyr), recheck
the current request, policy and generation, then install only the verified
bytes. A changed workspace requires replanning. The current
[per-action capture](shared_cache.md#one-source-capture-per-action) and
product lock alone do not give this guarantee. Start with immutable CI
inputs and exclusive output ownership. Disable remote execution if those
conditions cannot be established.

### Worker permissions and failures

Require separate opt-ins for remote execution, input disclosure, trusted
publication and telemetry export. Scope reads to authorized input objects
and writes to one staging area. Workers cannot edit the shared index or
the checkout. Keep untrusted jobs in separate pools and storage namespaces.
Enforce the [build isolation rules](../.x/spec/33-build.md#planning-and-execution)
including tool allowlists, no ambient network or secrets and bounded outputs.
A digest binds bytes. Require a trusted producer for the action or independent
local verification before reuse. A valid B0 header alone proves neither.

Treat a lost worker, malformed response or missing object as unavailable.
Bound retries and fall back locally when policy allows. A trusted compiler
rejection is a semantic failure. Preserve its diagnostics and block dependent
steps. Confirm untrusted rejections locally. Never cache a timeout, failed
test or unsupported request as success. Do not run arbitrary scripts,
deployments or external writes speculatively.

## Resume after interruption

Seal only complete results. Save immutable objects before a complete
manifest, then atomically advance the current checkpoint reference with a
generation check. Follow [storage pressure](../.x/spec/34-artifacts.md#storage-pressure)
for flushing, pinning and recovery. Treat a shared cache as evictable.
For a promised handoff, pin the manifest and its referenced objects through
an agreed retention deadline, or export a verified bundle with the same
manifest. Report a failed export separately from a successful build.

The next CI step receives only the checkpoint handle and the requested
roots through an authorized channel. It supplies its own checkout and
pinned tools, or an equivalent verified input snapshot. The handle does
not replace either. It starts a **new run** with new
leases. It reconstructs the current graph and validates each candidate
against current inputs, producer policy and the complete output contract.
Acquire read leases atomically with selection. A saved plan digest helps
locate work. It cannot authorize a result or require all nodes to match.

- Resume from the deepest valid products along each path. Join inputs by
  declared name and digest. Reject missing, extra or duplicate roles. Check
  the whole set before releasing a join. Different branches may restart
  at different stages.
- Recompute a missing or rejected node. Keep valid siblings. Recheck its
  consumers against the new outputs. Reuse a later result only when its
  full key and evidence still match. Rebuild from scratch if no usable
  checkpoint remains.
- For recovery of the **same run**, replay only durable commits, revoke
  outstanding leases and rebuild dependency counters from the graph.
  Require exclusive coordinator ownership. If ownership is uncertain,
  start a new run. Never revive an old worker's authority from a checkpoint.

For example, if a worker dies after B0 publication during Coda optimization,
keep the B0 and restart optimization. If a complete Coda module survives
but the writer changes, reuse the module only if its complete key still
matches. A new writer option that changes the lift request invalidates
the lift as well. If another job needs only a verified final B0, no
intermediate download is needed.

### Choosing a starting step

The caller names what to produce. A preferred starting step is a hint.
Build a fresh plan for the requested roots, then walk backward along each
data edge until a verified result covers it. Always check ordering edges.
For a request that requires offline handoff, return the list of missing
prerequisites instead of silently weakening validation.

| Request in the next job | Available evidence | First work to do |
| --- | --- | --- |
| Finish the compiler build | A matching B0 result | Verify and install B0 |
| Emit optimized code | B0 only | Lift and optimize |
| Emit optimized code | Matching complete optimized module | Run the selected writer, then the local linker if needed |
| Test a suite | Matching suite image, changed case filter | Run the selected cases unless a report for that filter matches |
| Resume a join | Left output matches, right was evicted | Recover the right output and revalidate the join |

Keep an explicit handoff operation separate from opportunistic caching.
An export names the outputs it promises to retain, including the input
observations needed to validate them. An import validates the manifest
version and digest, authorized producer, unique roles and bounded object
counts and lengths before any download. Refuse unknown required fields
and never interpret a manifest string as a command or destination path.

## Trace a local build

Place `--build-trace FILE` after the cache and worker options and before any checkpoint
option and `build`, `test`, `task` or `ci`. Pick a fresh absolute path in a private
local directory outside the inputs and outputs of the build. For example,
after boot, from the repository root in Bash, run

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/trace.XXXXXXXX")
"$lyr" --build-trace "$trial/steps.jsonl" task smoke --jobs 2
cat "$trial/steps.jsonl"
```

Look for the compiler action in step 1 and the example in step 2. The
[driver](trace.lyr) creates a new file with mode 0600. If it cannot create
the file, the command proceeds silently. It never appends to or truncates
an existing file. Processes inherit the same open file description and
write one JSON line per call. A short write stops that process from
recording. Writes are synchronous and may affect timing. Discard incomplete
lines and treat gaps as unknown. No event authorizes reuse or completes a
prerequisite. Use the command's exit status for the verdict.

Each version 1 line has the following shape, with illustrative numbers.

```json
{"v":1,"event":"action.restored","step":0,"node":1,"lane":1,"start_ms":8,"duration_ms":13,"bytes":1394}
```

Step and target numbers are one-based positions within this invocation's
task plan and target list. Lane numbers identify reusable slots. Zero means
the corresponding scheduler is absent. Direct builds can have three zeros.
Times use the same monotonic clock as CI, relative to the start of the run,
in unsigned 32-bit milliseconds. Durations overlap. A supervisor includes
the wait for its turn. Bytes count the payload at that decision or zero
when none is reported. Avoid summing nested events as network transfers.

| Event | Meaning |
| --- | --- |
| `run.start`, `run.end` | The driver opened the file or returned normally. An early exit can leave the run open. |
| `step.start`, `step.passed`, `step.failed` | A task or CI step began or ended. A serial abort may have only a start. |
| `lane.passed`, `lane.failed` | A supervisor observed a build or test lane exit. |
| `action.exact`, `action.consumer` | The S0 product matched locally by full inputs or after comparing the reachable program. |
| `action.built`, `action.restored` | The driver used the local or worker build path (including replay), or installed a checkpoint or shared image. |
| `worker.accepted`, `worker.fallback` | The driver accepted a B0 reply or chose local C0. The duration ends before any retry or installation. |
| `worker.wasi` | Started a WASI dispatch. The byte count is the prepared unit size. |
| `worker.expired` | The dispatch exceeded its budget or the coordinator clock regressed. |
| `worker.interrupted` | The guard requested termination and reaped the WASI runtime after a stop marker or a lookup error. |
| `worker.oversize` | WASI stdout or stderr exceeded the allowed file size, or the runtime received SIGXFSZ. |
| `worker.mismatch` | The reply failed the dispatch tag or WASI request key check. |
| `worker.refused` | An isolated dispatch failed. The driver stops without a native retry. |
| `lease.revoked`, `lease.claimed` | A new owner revoked an unfinished attempt or recorded a new claim before dispatch. |
| `lease.committed`, `lease.replayed` | The coordinator published an image or reused a verified winner without dispatch. Durations include lock wait. |
| `lease.cancelled`, `lease.policy_changed` | The driver observed a closed lease store and stopped the request. |
| `cache.hit`, `cache.miss` | A shared B0 lookup returned a checked image or no usable image. A batch can serve several lookups. |
| `checkpoint.saved`, `checkpoint.sealed` | One object was written or the manifest was published. |
| `checkpoint.opened`, `checkpoint.invalid` | The reader accepted the inventory or ignored it. Inventory events count row bytes. |
| `checkpoint.hit`, `checkpoint.miss` | A local miss found a verified checkpoint image or continued to the normal lookup. |
| `module.hit`, `module.miss` | A directory lookup for a complete optimized Coda module. |
| `suite.compiled`, `report.hit`, `report.miss` | The driver compiled a label suite or checked for a saved report. An audit can still execute a suite after a hit. |

The file contains no paths, names, action keys, source text, command output
or diagnostics. It stays local. Keep it private because the times, sizes
and pattern of work can still identify a build. The file covers the
instrumented decisions above. It cannot reconstruct the dependency graph.

## Distributed tracing

Create one trace per invocation. Use a parent for ownership and
[OpenTelemetry span links](https://opentelemetry.io/docs/specs/otel/trace/api/#link)
for other causes. A new job starts its own trace. Link its resume span to
the producing checkpoint span through a separate, optional correlation
record with the same access policy and a short lifetime. The checkpoint
works without this record.

| Span | Parent and links | Observation |
| --- | --- | --- |
| `build.run` | Root of this invocation | Requested mode, result and wall time |
| `build.plan`, `build.resume` | Run, link to previous checkpoint on resume | Nodes required, accepted and invalidated |
| `build.action` | Run, links to observed producer spans | Stage, local decision, miss reason and final source |
| `cache.lookup`, `cache.transfer` | Run for a batch, links to requesting actions | Key count, unique objects, direction, bytes and duration |
| `build.attempt` | Action, link to the prior attempt on retry | Queue delay, execution class, attempt number and terminal reason |
| `worker.execute` | Remote child of the attempt | Input fetch, execution and upload durations |
| `build.verify`, `build.commit` | Action, link to the winning attempt or transfer | Validation result, generation check and lock wait |
| `build.checkpoint` | Run, links to committed actions | Object count, retained bytes and publication result |

Propagate [W3C Trace Context](https://www.w3.org/TR/trace-context/) in the
transport envelope across trusted worker calls. Carry it out of band
between the parent and local lanes. Strip untrusted context at ingress.
Never put it in compiler inputs, action bytes, manifests, test output or
cache keys. Do not forward baggage, raw paths, keys, credentials, source
text or diagnostics. Use an opaque per-run node reference for an authorized
local lookup. A trace ID cannot authenticate an assignment.

For example, a run may show the following events. The names A and B
denote run-local nodes. This is a proposed trace, with no measured times.

```text
build.resume   linked to earlier build.checkpoint
  A   verified B0, no lookup or dispatch
  B   optimizer changed, B0 accepted, module rejected
B build.attempt 3   lease expired
B build.attempt 4   worker.execute completed
B build.commit      accepted attempt 4
B late_reply        rejected attempt 3
```

Use monotonic durations within each process. Measure queue time and
end-to-end latency at the coordinator. Do not subtract two machines'
timestamps. Count a batch or transfer once, even with many links.
Compute the dependency critical path from recorded edges and durations,
including waits, without adding nested worker time to its parent again.
Record a missing span as unknown.

Keep metrics bounded by stage, execution class, source and reason such
as `input_changed`, `policy_changed`, `object_missing`, `corrupt` or
`lease_expired`. Count local hits, shared hits, checkpoint hits, remote
attempts, discarded work, uploads, downloads and dropped telemetry.
Use a bounded nonblocking buffer and an optional local exporter. Sample
whole traces, favoring failures and retries where possible. Test with
export disabled, full buffers and a disconnected collector. With fixed
inputs and scheduler decisions the requests, verdicts and products must
agree. Trace loss must never suppress a validation step.

## Check the model

After `./x boot`, run the following in Bash at the repository root on
Apple silicon or Linux x86-64. The [model](../../tests/dependent/cache_resume.lyr)
uses the [shared proof](../../tests/dependent/shared_cache.lyr) through
its common prefix to stay within the dependent checker's arena.

```bash
unit=$(mktemp -d "$PWD/.work/resume.XXXXXXXX")/resume.lyr
sed '/^\/\/ End of the common prefix/,$d' tests/dependent/shared_cache.lyr > "$unit"
cat tests/dependent/cache_resume.lyr >> "$unit"
"$(cat .work/boot-path)" check --dependent "$unit"
```

Expect exit zero. For a negative control, replace `built 5` with `built 4`
in `restarted` in the temporary file. Checking it again must report E38.
Regenerate the unit to retry. A capacity error does not reject the claim.
The [native cache tests](tests/shared.lyr) check this mutation and also
require E37 if the generation and attempt are compared to themselves.

- `checked_stage` instantiates `transparent` on an arbitrary finite history
  for the actual input. `resume` composes two such implementations across
  different types and preserves failure. The example passes 4 to a stage
  that has evidence for input 3 only. It must compute 5.
- `admit` requires both a matching assignment and a valid result token.
  The examples change the run, node, generation, attempt and payload
  independently. `trace_irrelevant` proves that changing only the trace
  field of a packet cannot change `answer`.
- Check [cache_checkpoint.lyr](../../tests/dependent/cache_checkpoint.lyr)
  separately by substituting its filename for `cache_resume.lyr` above.
  `handoff_exact` proves the output and logical shared request together.
  Given checked evidence for this action, either a local or checkpoint
  hit suppresses the request. Two misses request exactly that key. The
  native test also requires E38 when a damaged object is said to skip it.
  `failed_process` rules out a hit after any nonzero exit. `process_exact`
  shows that choosing between a checked reply and local compilation keeps
  the generation and outcome. Request identities are abstract naturals.
  The proof assumes the check on the payload is sound.

These laws assume sound stage checks and a current lease supplied by the
caller. The [lease model](leases.md#replay-the-checks) separately checks
expiry and at most one commit across finite histories. Connecting the
models to a durable transaction still requires a refinement proof. No proof
here establishes input completeness, worker honesty, concurrent joins,
eventual progress or the full native implementation.

## Two workspaces

This baseline exercises today's directory cache on a single host. Use the
same prerequisites as the proof, with a trusted checkout, a private local
filesystem and the same user for both builds.

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/stages.XXXXXXXX")
mkdir "$trial/store"
for step in producer consumer; do
  cp -R lyren/build/tests/packages "$trial/$step"
done
(cd "$trial/producer" && "$lyr" --write-shared-cache "$trial/store" \
  --build-trace "$trial/first.jsonl" build //app:run)
(cd "$trial/consumer" && "$lyr" --shared-cache "$trial/store" \
  --build-trace "$trial/second.jsonl" build //app:run)
cmp "$trial"/{producer,consumer}/.work/dev/app/run.b0
(cd "$trial/consumer" && "$lyr" --shared-cache "$trial/store" \
  --build-trace "$trial/warm.jsonl" build //app:run)
cat "$trial"/{first,second,warm}.jsonl
```

Expect `Built`, `Restored`, a silent successful comparison and `Reused`.
The first trace should show `cache.miss` and `action.built`, the second
`cache.hit` and `action.restored`. The warm build should show `action.exact`
without another lookup. On a miss, confirm identical tools and source copies, then
repeat in a new trial directory. This measures neither remote execution
nor a speedup.

## Implementation order and acceptance

1. The [local trace](#trace-a-local-build) covers [lanes](../cli/lanes.lyr)
   and [product decisions](workspace.lyr). Keep checking requested keys
   and committed bytes independently as coverage grows. Use those observations
   as the oracle when tracing is sampled or unavailable.
2. The [local B0 checkpoint](#save-and-resume-b0) works across workspaces.
   Test interrupted publication and compare with clean successes and failures.
3. The [trusted process](#delegate-a-b0-compilation) handles a single request.
   The [local coordinator](leases.md#recover-a-local-decision) exercises
   expiry, lost acknowledgments and restart. The [dispatch tag](leases.md#identify-one-dispatch)
   rejects old replies even when the input is unchanged. The [stop command](leases.md#stop-a-generation)
   requires a generation key and can close the store while a worker runs.
   Before adding a network worker, authenticate both ends of the transport
   and bind assignments to worker identities. Require at most
   one commit per node and no installation after revocation. Deny unapproved
   reads, writes and platform mismatches. Keep remote execution opt-in.
4. Add parallel workers, then complete Coda checkpoints, then eligible suite
   reports. For each new boundary compare clean, warm, one changed leaf,
   shared dependency, unused body, revert, changed tool, invalid input and
   evicted object. Compare outputs, diagnostics, requested keys, consumed
   reports and traces with independent builds.

For performance, compare local-only, cache-only and distributed execution
at one, two and four workers. Pin the same revision, toolchain, total CPU
and memory budgets, output requirements and cache state. Measure completion
through usable local outputs. Record repeated median and tail latency,
overlapping execution, queue delay, unique transferred bytes, peak memory,
worker time including retries and storage cost. Compare equal resources
before measuring scale-out. Require no new lookups on a local hit and a
repeatable end-to-end benefit over cache-only before changing defaults.
