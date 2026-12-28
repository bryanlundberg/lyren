# Share B0 builds between workspaces

The [workspace driver](README.md#native-workspace-driver) can reuse the B0
programs and suites of another checkout. This experimental cache is off by
default. Give it an absolute directory on a shared mount or the origin of
an [HTTP store](#http-store). Only the latter makes network requests.
Directories can also hold [optimized Coda modules and successful S0 test
reports](#modules-and-test-reports).

**Trust every writer as you trust the compiler.** A test can execute the
restored code. A checksum detects damage but cannot establish who published
it. Build only stable, trusted sources. Allow only trusted CI jobs to write.
Enforce read-only access for consumers on the mount or at the server.

## Try two checkouts

Use the same packed toolchain for both. Start with separate workspaces with
no local products. From the producer run

```sh
lyr --write-shared-cache /mnt/lyren-cache build //bootstrap:compiler
```

From the consumer run

```sh
lyr --shared-cache /mnt/lyren-cache build //bootstrap:compiler
cmp .work/dev/bootstrap/compiler.b0 lyren/bootstrap/c0/core/compiler.b0
lyr build //bootstrap:compiler
```

Expect `Built` on an empty store, `Restored` on the consumer and `Reused`
on its next build. Under `--ai` a restore has `"build":"hit"` and
`"through":"shared"`. The shared flag follows any `--ai`, `--linked` and
`--cache SIZE` flags and precedes `build`, `test` or `run`. Only newly
compiled images populate the store. A local hit never writes there.

## HTTP store

Use the same flags with an HTTPS origin. For example, in separate clean
workspaces using the same toolchain, run the first line in trusted CI and
the second on a developer machine.

```sh
lyr --write-shared-cache https://cache.example build //bootstrap:compiler
lyr --shared-cache https://cache.example build //bootstrap:compiler
```

The [client](http_cache.lyr) accepts `https://HOST[:PORT]` or, for
[local tests](tests/README.md#replay-an-http-cache-on-macos),
`http://127.0.0.1:PORT`. A trailing slash is optional. Use a DNS name or
IPv4 address. No path prefix, URL credentials, query or fragment is accepted.
The prototype has no credential or signature support. Use a private service
with access controls outside the driver. Do not expose anonymous writes.

The service needs GET and PUT on two kinds of objects. Use lowercase
SHA-256 hex throughout. This is a Lyren protocol.

| Path | Bytes |
| --- | --- |
| `/lyren-b0-v1/ac/A` | 64 bytes of action digest A followed by 64 bytes of blob digest B, no newline |
| `/lyren-b0-v1/cas/B` | Raw B0 image with digest B, 1 byte to 16 MiB |

An exact local hit or a successful [consumer comparison](body_keys.lyr)
needs no request. A cold target can try the store before linking. After
a library edit the driver first compares the consumers when it can. If
that fails, [the helper](native/tools/http.lyr) still hashes the complete
inputs to get A. It fetches the index row and checks A and the spelling of B.

Different actions can name the same blob. After checking the row, the
helper tries a [recent copy in this build lane](#repeated-blobs-in-one-build)
and then the previous B0 at the target path. It hashes each eligible copy
against B. A match saves the blob GET. Otherwise it fetches and checks
the blob. All three paths report `Restored` and install the verified bytes
under the new local key. Both candidates stay on the client. An index miss
or a failed check cannot authorize either one.

The server should return 200 for a GET,
404 for a missing object and 200, 201 or 204 after a complete PUT. Support
repeated PUTs of identical content. A writer uploads the blob first.
An unsuccessful blob PUT leaves the index untouched.

The adapter uses `/usr/bin/curl` with a one-second connect timeout and a
three-second total timeout **per request**. It follows no redirects.
Missing tools, transfer failures and invalid entries fall back to a local
build. Failed transfers other than a 404 suppress publication for that
lookup. The driver sends only digests and images. The service can see
request timing and retain images, including literals from the program.
Omit the flag to stop contacting it. A local hit does no HTTP work.

## Batch reads

Use this experimental read-only mode only with a server that implements
the extra GET below. The ordinary flags keep their original protocol.

```sh
lyr --batch-shared-cache https://cache.example build --jobs 4
```

For two to sixteen active lanes an unlabeled build can group unresolved
actions. The [scheduler](../cli/lanes.lyr) counts a worker as ready when
it finishes or parks an action. Local hits park none. Workers wait for
responses outside product locks. A free lane can take another job. While
targets remain to start, the parent groups keys from all active workers.
Once the last target starts, workers that already received a final reply
can finish a download or a compilation in parallel with the last index
request. A worker that may still ask for a key or a blob holds the batch.
An empty batch makes no request. The extra files and maximum request
size limit grouping to sixteen lanes. Other lane counts and single-target
commands use ordinary read-only lookups.

Each worker writes its framed input to the fresh anonymous query file
and parks. The parent starts the [SHA-256 provider](native/tools/digest.lyr)
once for the group. In that child alone, each file replaces the read end
of its own reply pipe. This gives every input a distinct `/dev/fd/N` name.
The provider receives only those file arguments. The parent still has
each pipe, and no worker can reuse a file until the parent replies.

The [driver](http_cache.lyr) checks the exit status, empty stderr and
one lowercase digest per expected name in order, with no trailing bytes.
A missing `/dev/fd`, a provider failure or a malformed row drops the
entire lookup. Workers then compile locally. This strict order applies
to local provider output. HTTP index rows can arrive in any order.
Checking an existing local image against a blob still uses operation 52.

* One action uses the existing `ac/A` endpoint. For two or more, GET
  `/lyren-b0-v1/batch?actions=A1,A2,...,An` with each A a full lowercase
  hex digest. No inputs or candidate bytes enter the URL.
* Return 200 and concatenate the available 128-byte `A || B` rows in
  any order. Omit misses. An empty response is valid. A failed request,
  partial row, invalid digest or more rows than keys drops the batch.
  Ignore unrelated keys. Zero matches or multiple matches for a key
  force a local build for that key, including identical duplicates.
* If a later row names the parent's last verified shared image of up
  to 16 KiB, it can return those same bytes immediately. Otherwise each
  worker tries its own previous file against B. Workers needing the same
  B in one group share one checked download. Singletons can download in
  parallel. A failed shared download sends its waiters to local compilation.
  The parent's record file only grows. Past 64 MiB new downloads go
  to the workers. A new build starts with no shared images.
* Two to four cold workers can request [inline images](native/tools/README.md#inline-images).
  With rows alone the parent can still use one client for distinct
  blob GETs. A match in its recent slot, any missing or ambiguous action,
  or a repeated digest keeps the usual path. The client can reuse its
  connection. The transfers are sequential, each with its own timeout.
  Up to 8 MiB in total share one hash process. Larger groups hash in parallel.
  A failed transfer or provider error drops the whole group. A digest
  mismatch drops just that image. Neither failure retries the GET.
  Larger batches retain concurrent downloads.

For each bare digest returned to a worker the parent tracks one possible
request for that blob. The worker either asks for it or exits, for instance
after a local hit. The parent checks this group after each event. Once
all its decisions are in, other digests and index misses cannot hold up
the group. The parent still fetches shared images synchronously. A slow
transfer can delay its next event. Later index batches do not join a
download already in progress.

The [loopback fixture](tests/cache_batch.md) reverses
the rows and holds one local check until two unrelated consumers have
installed their common image. It checks a single GET for that image.
With two jobs it also holds a download until the third and last target
restores. Adding a fourth target changes the decision. The last two
consumers must share one index request and one download.

## Action key and directory format

[shared_cache.lyr](shared_cache.lyr) handles S0 targets with backend B or T.
It checks the local product first. On a miss the action digest A is the
lowercase SHA-256 of `lyren-b0-v1`, a NUL byte, the target label and the
[product inputs](body_keys.lyr). Each field starting with the label has a
little-endian u32 byte length. The inputs include the plan, framed source
bytes and tool identities. Mixed targets include the joined sources of
full-dialect modules and their [translation tools](written.lyr).

For a directory, use an existing absolute path with trusted parents,
atomic rename on the same filesystem and access to mode 0600 files.
One file named A holds the 64 lowercase hex digits of SHA-256 over the filename
bytes followed by the B0 image, then the image itself (up to 16 MiB).
The local `.key`, source files and logs stay local. Program literals and
other data in the image can still be private. Publication uses a private
temporary sibling and a rename after a complete write and close. Readers
verify the bytes they will install before taking the usual local output lock.
An unreadable, oversized or damaged entry is a miss. Writers can replace
damaged entries. A failed cache write leaves the local build usable.

Omit the flags to stop using the store. Its operator controls retention,
including cleanup of abandoned temporary files. The local `--cache` budget
does not cover it. There is no durability guarantee or timeout on a stalled
mount. The [bootstrap hash adapter](native/tools/README.md#process-contract)
starts a process per hash, so small builds can cost more than recompiling.
Native executables, library products and configuration rows stay local.
See the [regression cases](tests/budget.lyr)
and the [longer-term artifact contract](../.x/spec/34-artifacts.md).

## Modules and test reports

Use the same two flags with a trusted directory. Each key begins with a
distinct domain and a NUL byte. Length-prefixed fields start with the
identities of `lyr` and `lyr-tools`. Entries use the same checked file format
and size limit as B0. Keep reports private if titles might be sensitive.
Neither the HTTP endpoints nor their batch protocol accept these entries.

| Domain | Remaining fields in order | Value |
| --- | --- | --- |
| `lyren-lift-v1` | lift identity, lift request, image, optimizer identity, passes | Complete optimized Coda module |
| `lyren-optimize-v1` | optimizer identity, passes, input module | Complete optimized Coda module |
| `lyren-s0-test-v1` | target, captured unit, B0 image, case filter, runner identities | Successful suite stdout |

For an [optimized profile](optimize.lyr) the hit skips lifting and optimization.
For a [full-dialect program](../cli/improved.lyr) the lookup follows module
construction. A miss can still reuse the [per-function log](../../coda/graph/memo.md).
Both paths run the requested lowerer, including any stack limit. Only a complete
`CODA` answer can be published. A refusal, a continuation and plain fallback
code never fill a module slot.

Try a producer and consumer from two clean copies of the same revision.
Use the same toolchain and absolute directory in both.

```sh
lyr --write-shared-cache "$store" test tests/example-suite.lyr
lyr --shared-cache "$store" test tests/example-suite.lyr
LYREN_TEST_CASE=wraps lyr --shared-cache "$store" test tests/example-suite.lyr
```

The second run reports `Restored  test result` on stderr and repeats the
two successful cases on stdout. The last run selects only one case and
needs a different entry. Filtering, building the image and validating the
request still cost time. A small suite can be faster to run.

[Admission](test_results.lyr) covers plain S0 file and label suites that run
in B0. It examines the complete user input before adding the trusted test
runner. C0 has no function values. The check excludes calls into the runner
and every spelling of a stream operation, mutable byte access, allocation
or stack observation, including in dependencies. Even a comment, a longer
name or a title can cause a conservative miss. See the [primitive table](../.x/spec/s0/README.md)
and [C0 lexer](../bootstrap/c0/core/lexer.lyr). Revisit the check when adding
a primitive. Only successful runs can publish. A suite may still trap or run
out of fuel, in which case it produces no report entry.

One effectful helper excludes the entire suite. Mixed label targets, snapshots
over 1 MiB, binaries, native suites, `--linked`, instrumentation and mutation
runs execute normally. Unrelated test processes and external tools inherit
no cache option.

The [dependent model](../../tests/dependent/cache_results.lyr) derives purity
by composition, proves replay for equal inputs and preserves the current
writer when reusing a module. It assumes a complete classification of callees,
the runner contract and the key and payload correspondence below. It does
not verify the native scanner or compiler. The [native replay](tests/inline_results.lyr)
checks two workspaces, changed inputs, effects and rejected proof premises.

## What a cache hit must establish

Check the [model](../../tests/dependent/shared_cache.lyr) with a packed driver.

```sh
lyr check --dependent tests/dependent/shared_cache.lyr
lyr check --dependent tests/dependent/cache_results.lyr
lyr check --dependent tests/dependent/cache_batch.lyr
lyr check --dependent tests/dependent/cache_inline.lyr
```

For one pinned request, `restore` proves that a hit gives exactly the image
of a clean build. It takes three premises.

1. A trusted producer built the named product from the snapshot that supplied
   the action key. A digest alone cannot supply this evidence.
2. Equal action keys for these two snapshots imply equal build outcomes.
   `from_observations` gives a sufficient condition when the key captures
   every [observation](../.x/spec/33-build.md#planning-and-execution) the build uses.
3. Matching digests bind the received bytes to this product. The model assumes
   this for the pair at hand. It makes no universal claim about a hash function.

`gate` checks the row, request, bytes and generation before returning a token.
`transparent` proves by induction that any finite sequence of replies, checked
for the current generation, preserves both the generation and the clean
outcome. A miss continues to the next reply or falls back to the clean build,
including failure. In `any_delivery` the checker computes the comparisons for
a small compiler with an identity digest.

`transfer_local` requires that the previous and current outcomes agree
under the current policy. The comparison of reachable bodies must justify
that premise. For each action, `delta_safe` preserves the result, while
`no_request` and `full_request` distinguish a local hit from a lookup of
the full key. After a valid index response, `blob_safe` applies the same rule
to the local copy and the digest. The [tests](tests/budget.lyr) require a
real hit and reject both bad evidence and an unnecessary request.

`exact_step` proves the joint observation of the action request, generation
and outcome. `lane_safe` applies `lane_induction` to any finite list of tasks
in one lane. Each task supplies its own key, generation, local decision
and checker. The candidate state may start anywhere and change arbitrarily
between tasks. It can affect the replies offered to the checker. It cannot
change the observed action keys, generations or results. After the row
check, `blob_lane_safe` allows both the checked candidate and replies
to depend on the slot. The sequence of generations and results stays
the same even when the number of blob GETs changes. The `two_steps`
example computes a GET for a stale copy and a skip for valid bytes.

In [cache_batch.lyr](../../tests/dependent/cache_batch.lyr), `order_safe`
shows that any finite sequence of adjacent exchanges preserves the
choice for each action. The projection must compare the whole key.
Keeping either the first or last conflicting row would break the exchange
law. In the first model, `shared_body` derives two clean outcomes from
separate claims for their actions and one check of a common payload.
It requires byte binding for each claim. The implementation must deliver
the exact bytes it checked.

`stream_safe` applies the same per-row claims to an arbitrary finite
sequence of slices. State can describe a cursor in a combined response.
Even if every boundary is wrong, each hit requires evidence about that
slice and the requested digest. A miss takes the clean result. The
[negative control](tests/budget.lyr) substitutes a check of the producer
image for a check of the slice. The dependent checker rejects that change.

`dispatch_safe` projects one batch onto one digest. A worker deciding on
this digest has an arbitrary eventual answer. The scheduler cannot see it.
If it dispatches, the ordered list of recipients already equals the one
obtained after resolving every check. `dispatch_ready` proves that resolving
the matching checks suffices to dispatch. The empty list needs no download.
This assumes a fixed batch and a faithful projection of events, including
exits. It says nothing about how soon each worker will decide.

`last_batch_safe` compares the final index decision to one made after
all workers with a final reply exit. Both wait or send the same ordered
keys. `last_keys` uses `dispatch_safe` to relate the sent keys to all
remaining requests. This relies on no new worker replacing an exiting
one. Builds start targets in graph order, so [the last target's start
bit](../cli/lanes.lyr) establishes that condition. If a failure prevents
that target from starting, the driver keeps the original wait.

`queries_safe` compares the [individual worker](#computing-action-keys-in-workers)
with operation 52 for any ordered list of identical provider observations.
Each observation records exit failure, diagnostics and the result of
checking the output row. The worker marks a failed output handle. The
helper receives a separate status. The proof preserves order and
duplicates. It assumes the same inputs and provider results and does
not constrain how the scheduler groups the keys. Removing the failure
mark makes the [negative control](tests/budget.lyr) fail to type check.

`named_safe` compares grouped hashing with individual hashing for any
two lists of requested and returned descriptor names. A match requires
evidence of equal names. Every accepted list is the complete sequence
of individual hashes, including duplicates. `named_ready` proves that
the expected sequence of names passes when each name matches itself.
Both assume the digest on a valid row is the hash of the input for its
label. The [provider replay](tests/cache_batch.md#check-the-local-hash-provider)
also exercises status, framing and ordering faults in a real process.

`frames_safe` permits a miss or the independently checked frames in request order.
`frames_ready` rules out a group miss for the expected labels under
reflexive comparison. These proofs omit the order of writes to the pipe.

This model does not verify the [body analysis](../compiler/body_key.lyr),
driver, IPC, HTTP parser, hash provider, producer authentication or atomic storage.
The prototype assumes stable planning, tool identities and trust in the store
and its writers. See [how the writer pins inputs](#one-source-capture-per-action).
To support revocation, recheck the generation under the installation lock
and bind the local product to its trust policy on every reuse path.
Today a [restored image](workspace.lyr) gets an ordinary local key.
Turning off network access does not revoke earlier restores.

## One source capture per action

On the build path the [driver](workspace.lyr) captures the framed S0 sources,
the joined full-dialect modules and their file maps. The key uses this input.
After a miss, [lowering](written.lyr) replaces the full-dialect rows using
the same captured text and copies the intervening S0 bytes unchanged.
An exact local or early shared hit still needs no lowering. The local key
and remote action formats are unchanged.

In the [model](../../tests/dependent/shared_cache.lyr), `publish_pinned` produces
a row with evidence for the same snapshot, or no row on failure.
Two matching reads
[cannot provide that evidence](../../tests/dependent/reject/shared_cache.lyr).
The [regression](tests/budget.lyr) changes a transitive import after
keying and restores it before publication. The producer and a fresh
consumer must both print H. A subsequent edit must print J.

This is a per-action capture. Files can change during discovery or between
individual reads. Planning, negative lookups, the installation lock and
policy revocation still need a common generation check.

## Whole workspace replay on a shared directory

On 28 December 2026, on an Apple M5 running macOS 26.6.2 with this driver
on `7c6dfca98`, one `lyr --write-shared-cache DIR build --jobs 4` took
1.484 s and left 95 files totaling 16,007,580 bytes. With a second copy of
the checkout on the same disk, time `lyr build --jobs 4` and
`lyr --shared-cache DIR build --jobs 4` in alternating order, starting
each with no `.work`. Repeat the latter immediately with its local products.
Keep the driver, shared directory and OS caches in place. Compare SHA-256
for every `.work/dev/**/*.b0` against the producer after each command.

| Seven runs each, all 95 images identical | Median wall time | Range |
| --- | ---: | ---: |
| Built | 1.105 s | 1.070–1.499 s |
| Restored | 0.792 s | 0.759–0.951 s |
| Reused | 0.153 s | 0.145–0.208 s |

These times exclude toolchain boot and network transfer.

## Whole workspace replay over HTTP

On the same machine on 28 December 2026, with the HTTP prototype on
`5ba725290`, the [loopback fixture](tests/cache_httpd.conf) used macOS
httpd 2.4.67 in single-process mode and curl 8.7.1. Repeat the procedure
above with the loopback URL. The first publication took 2.259 s. Each
restore made 190 GETs and each warm build made none. Rotate the order of
cold builds and restores, immediately repeating each restore locally.
The measured run also included a second client with separate helper
invocations for each hash and GET. Its median restore took 1.537 s.

| Seven runs each, all 95 images identical | Median wall time | Range |
| --- | ---: | ---: |
| Built | 1.437 s | 1.220–2.018 s |
| Restored | 1.407 s | 1.248–1.538 s |
| Reused | 0.211 s | 0.162–0.268 s |

The ranges overlap. This measures reuse on one host. It does not establish
a speedup over compilation or predict the cost of a remote TLS connection.

## Incremental HTTP lookups

[Tracking issue #3948](https://github.com/ubugeeei-prod/lyren/issues/3948)
tracks selective lookups and the remaining evidence. On 28 December 2026
the same Apple M5, macOS 26.6.2, httpd 2.4.67 and curl 8.7.1 ran the
[loopback fixture](tests/README.md#replay-an-http-cache-on-macos).
Compare the driver from `04912ea95` with the change that introduced
`delta_safe`. Pack each with `./x boot`. Each uses its own keys.

| Edit | GETs before → after | Response bytes before → after | Median ms before → after | p95 ms before → after |
| --- | ---: | ---: | ---: | ---: |
| Warm, unchanged | 0 → 0 | 0 → 0 | 58 → 56 | 74 → 62 |
| No local products | 6 → 6 | 4,346 → 4,346 | 121 → 123 | 138 → 152 |
| Unused body | 6 → 0 | 4,346 → 0 | 120 → 92 | 146 → 102 |
| One leaf | 2 → 2 | 1,477 → 1,477 | 75 → 78 | 92 → 100 |
| Two callers of three | 6 → 4 | 4,346 → 2,934 | 119 → 141 | 142 → 164 |
| New public name | 4 → 2 | 2,879 → 256 | 98 → 108 | 107 → 127 |
| Two callers, index misses | 3 → 2 | 708 → 472 | 128 → 117 | 176 → 132 |
| Two callers of twelve | 24 → 4 | 17,054 → 2,934 | 161 → 133 | 220 → 226 |
| New public name, twelve programs | 22 → 11 | 15,587 → 1,408 | 149 → 169 | 177 → 231 |

Use the [three consumers](../../.x/bench/workspace.md#rebuilds-after-library-edits).
Copy [packages](tests/packages/) and overlay [writes](tests/writes/) on its
`app` directory. Use `lyr build --jobs 1` for the first seven rows. For
the last two, add nine copies of `other` named `othera` through `otheri`,
all depending on the facade, and use four jobs.

1. Build the original workspace locally. For each trial copy its `.work`
   to a fresh copy of the edited workspace, except for the cold row.
2. Apply one edit from the original sources. In `shared/constant.lyr`,
   change 3735928559 to 3735928558 for the unused edit or `n + 1` to
   `n + 2` for the callers. For misses use `n + 7`. For the leaf change
   `answer 0` to `answer 0 + 1` in `app/direct.lyr`. For the interface
   append a public `extra : u32 -> u32` returning its input to the facade.
3. Seed each version except the misses from an empty workspace with
   `--write-shared-cache`. Time only the build with `--shared-cache`.
   Count the requests and sum the last column of the access log, including
   error bodies. Compare every B0 with an independent clean build.
4. Alternate the two driver orders in paired runs. These are 21 pairs per
   row in two series of 9 and 12. The p95 is the 20th sorted observation.

All images agreed. The unused edit was faster in all 21 pairs, the two
callers of twelve in 17. When most consumers need a lookup, checking
both versions before fetching can cost more than it saves on loopback.
A different local image also costs an extra hash. The prototype copies
at most 16 MiB of candidate data per lookup before framing it for the
helper. These tests do not measure a remote network or peak memory.

A separate run used all 95 workspace targets with four jobs. After an
initial restore (190 GETs), an unchanged build sent none. Changing 65
to 67 in [the example](../compiler/examples/example.lyr) needed one
index miss and one build. Reverting needed two GETs. Adding the same
comment on a fresh producer and the warm consumer needed only one index
GET after publication. The next build sent none. All 95 images matched
the corresponding clean builds.

## Check the current consumer first

A comparison can only succeed with a nonempty list of complete spans from
the current unit. Check this condition before linking the old input.
In the [model](../../tests/dependent/shared_cache.lyr), `current_first`
proves that reversing two independent checks preserves the decision if the
comparison still receives its arguments in the same roles. `no_spans`
specializes this to a current miss. The driver must still decide correctly
which spans are unused. The [suite](tests/budget.lyr) also checks that
discarding a successful comparison fails the proof.

The following runs use the [same loopback setup](#incremental-http-lookups).
Compare `09a49e016` and the driver that introduced `current_first` with
four jobs, alternating order for 21 pairs per row. For the first two
rows remove the unused function at the end of `shared/constant.lyr`.
Build only `direct` and eleven copies named `directa` through `directk`,
all depending on `constant`. Use the same caller and miss edits as above.
The last two rows keep the original twelve programs. GET counts and
response sizes agreed across versions. Every B0 matched a clean build.

| Edit | GETs | Bytes | Median ms | p95 ms | Faster pairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Twelve callers, hits | 24 | 17,604 | 196 → 173 | 222 → 193 | 18/21 |
| Twelve callers, index misses | 12 | 2,832 | 147 → 129 | 178 → 179 | 15/21 |
| Two callers of twelve | 4 | 2,934 | 114 → 119 | 121 → 140 | 6/21 |
| New public name | 11 | 1,408 | 145 → 152 | 172 → 166 | 5/21 |

The first two rows save one link and one specialization per program.
With spare bodies both checks still run. This is a narrow improvement.
The comparison order changes local work, not which actions reach the store.

## Repeated blobs in one build

When an HTTP build has more targets than lanes, each [lane](../cli/lanes.lyr)
keeps one [private slot](http_cache.lyr) in its copy of the record file.
It holds the latest verified HTTP hit of at most 16 KiB plus a length and
digest. The limit bounds the extra candidate sent to the helper. Larger
hits leave the slot alone. Replacing the lane's record file clears it, as
does ending the build. Separate lanes can still download the same blob.
This requires no new server operation or persistent file.

Compare `c84a76bb2` and the driver that introduced `lane_safe` with the
twelve copies of `direct` above. Run four jobs on the same macOS loopback
fixture in alternating order for 31 pairs per row. The cold row starts
with no local products and a populated HTTP store. The warm row uses the
original workspace without edits. Each B0 matched both clean builds.
Response sizes include the error bodies. The p95 is observation 30.

| Case | GETs | Response bytes | Median ms | p95 ms | Faster pairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Twelve callers, hits | 24 → 16 | 17,604 → 6,892 | 161 → 143 | 196 → 170 | 29/31 |
| Twelve callers, index misses | 12 | 2,832 | 128 → 128 | 151 → 149 | 15/31 |
| Cold, repeated image | 24 → 16 | 17,604 → 6,892 | 139 → 123 | 155 → 166 | 25/31 |
| Warm, unchanged | 0 | 0 | 59 → 61 | 79 → 78 | 6/31 |

On hits all twelve index requests remain. Four blob requests suffice
for this workload. The warm median and cold p95 increased. On the actual
95-target workspace a cold restore still took 190 GETs. This measures
repeated images on loopback and leaves cross-host performance open.

## Measuring batch reads

Compare `--shared-cache` and `--batch-shared-cache` in the same driver
with [the CGI fixture](tests/cache_batch.md).
Use the twelve identical consumers and four jobs from the preceding
experiment. Alternate the order for 21 pairs per row. Each output matched
the independently compiled bytes. The counts include error bodies.
The batch endpoint omits missing rows, so a batch of misses returns
no bytes. Ordinary GETs for those keys return 404 pages.

| Case | GETs | Response bytes | Median ms | p95 ms | Faster pairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Twelve callers, hits | 16 → 4 | 6,892 → 2,875 | 148 → 155 | 187 → 288 | 5/21 |
| Twelve callers, index misses | 12 → 3 | 2,832 → 0 | 131 → 151 | 162 → 184 | 2/21 |
| Cold, repeated image | 16 → 4 | 6,892 → 2,875 | 130 → 137 | 172 → 203 | 5/21 |
| Warm, unchanged | 0 | 0 | 59 → 63 | 97 → 94 | 9/21 |

On hits the four requests were three index batches and one blob.
The 95-target workspace used 24 index requests and 95 blob requests,
down from 190 GETs. A warm build still sent none. Grouping cuts traffic
but adds coordination and a CGI process for each batch on this fixture.
Several requests in the ordinary mode already overlap.

For a separate timing control, use a private copy of the helper for
both modes. In `request_http`, run `/bin/sleep 0.025` via `captured`
immediately before each curl invocation. Over 15 alternating pairs,
medians in ms were 259 → 274 on edited hits, 213 → 241 on misses and
247 → 259 on cold hits. This includes starting a process per delay.
It models client-side waiting only. Cross-host HTTPS, bandwidth limits
and a persistent batch server remain unmeasured.

## Waiting for one digest

Compare `830cc65ae` with the per-digest scheduler on macOS using
`--batch-shared-cache` for both. Seed the same loopback store separately
with each driver since its identity enters the key. Alternate the order
within pairs and compare all images to clean builds. GET counts were
identical within each pair. Times cover the consumer command only.

| Case | Pairs | GETs | Median ms | p95 ms | Faster pairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Two consumers and an unrelated local check | 21 | 2 | 104 → 95 | 175 → 110 | 18 |
| Same with two added delays | 15 | 2 | 356 → 232 | 1,356 → 369 | 15 |
| Twelve edited callers, hits | 21 | 4 | 172 → 177 | 300 → 306 | 6 |
| Twelve edited callers, misses | 21 | 3 | 164 → 168 | 270 → 223 | 12 |
| Cold, repeated image | 21 | 4 | 149 → 151 | 183 → 191 | 8 |
| Warm, unchanged | 21 | 0 | 70 → 68 | 92 → 88 | 9 |
| Cold, 95 targets | 7 | 119 | 1,860 → 2,002 | 1,981 → 2,689 | 3 |

For the first two rows use the
[three-job replay](tests/cache_batch.md)
with only `other.b0` copied into each fresh client, without its key. Use
unmodified tools first. For the timing control use the replay's private
helper wrapper for both drivers. Replace the wait loop with one
`/bin/sleep 0.1` before hashing that local image and add the same delay
before operation 58. Each ran once per build. The two waits can overlap.
One index GET and one shared download returned 1,723 bytes in total.

The remaining rows use four jobs and the inputs above. The single image
case has no unrelated digest to release. The full workspace returned
16,120,800 bytes in both modes and the median regressed. With fewer than
20 pairs the nearest-rank p95 is the maximum. Keep grouping opt-in.

## The final index batch

Compare batch mode at `bec76a90a` with the last-target check using the same
paired macOS setup. For the first two rows use the two-job
[tail case](tests/cache_batch.md) on fresh clients.
Remove the first index row for each driver and leave the other two hits.
Time the build with unmodified tools first. For a separate control wrap
`lyr-tools` for both drivers to sleep 100 ms before each operation 58.
Each build ran it twice. The timing trials omit the fixture's wait loop.

| Case | Pairs | GETs | Median ms | p95 ms | Faster pairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| One miss and two hits | 21 | 4 | 121 → 118 | 205 → 150 | 10 |
| Same with two added delays | 15 | 4 | 367 → 259 | 846 → 487 | 15 |
| Twelve edited callers, hits | 21 | 4 | 206 → 195 | 545 → 459 | 7 |
| Twelve edited callers, misses | 21 | 3 | 184 → 186 | 377 → 466 | 11 |
| Cold, repeated image | 21 | 4 | 158 → 166 | 376 → 412 | 11 |
| Warm, unchanged | 21 | 0 | 79 → 92 | 146 → 154 | 6 |
| Cold, 95 targets | 7 | 119 | 1,807 → 1,831 | 1,964 → 2,227 | 3 |

The last five rows use four jobs. All images matched independent builds.
The two-job case returned 2,879 bytes per build. GETs and response bytes
stayed the same within each pair. Only the delayed case consistently
benefited. A separate trial skipped finishing lanes even before the last
target started. In the four-target replay that split the last two keys,
downloaded their common image twice and raised GETs from four to six.

## Reusing a connection for cold images

Compare batch mode at `676fe8cc8` with the grouped transfers on macOS.
Use four jobs, seed both drivers separately, start with empty client
directories and alternate order as above. Compare each of the 95 B0
files with a separate clean build. Count fresh connections by zeroes
in the last column of the fixture's `connections.log`. Count operations
52 and 57–59 separately by wrapping `lyr-tools` in an untimed replay.
For timings leave the binaries unchanged. Use Bash `time` with
`TIMEFORMAT='%3R %3U %3S'` and sum user and system time per build.
This excludes the server and includes the client's children.

| Cold restore | Before | Grouped |
| --- | ---: | ---: |
| GETs | 119 | 119 |
| Response bytes | 16,120,800 | 16,120,800 |
| Connections for 24 index and 95 blob GETs | 119 | 48 |
| Cache helper starts, including 95 action hashes | 214 | 143 |
| Median client CPU time, 13 pairs | 3.963 s | 3.446 s |
| Median elapsed time, 13 pairs | 1.645 s | 1.635 s |
| p95 elapsed time, 13 pairs | 2.286 s | 2.032 s |

All images matched. CPU time fell in all 13 pairs, elapsed time in seven.
The elapsed medians went the other way in an earlier 11 pairs under
variable host load (2.230 to 2.501 s, five wins). An earlier prototype
that also serialized verification took 1.622 s against 1.551 s in seven
pairs. These trials show fewer connections and process starts. They do
not establish a wall-time improvement. In particular, sequential GETs
can lose parallelism on a remote link. Real HTTPS latency remains untested.

## Computing action keys in workers

Repeat the [cold restore comparison](#reusing-a-connection-for-cold-images)
against `3785e10b6` with the same grouped transfers on both sides. Both
drivers still run the SHA-256 provider for each of the 95 action keys.
The new driver skips the extra helper process around each invocation.

| Cold restore, four jobs | Helper | Worker |
| --- | ---: | ---: |
| Operation 52 starts | 95 | 0 |
| All cache helper starts | 143 | 48 |
| Median client CPU time, 13 pairs | 3.545 s | 3.460 s |
| Median elapsed time, 13 pairs | 1.688 s | 1.705 s |
| p95 elapsed time, 13 pairs | 2.988 s | 2.515 s |

Every restore matched the clean build and used 119 GETs for 16,120,800
bytes. Both untimed replays opened 48 connections. CPU time fell in
eight pairs and elapsed time in five. The measured benefit is fewer
process starts. Elapsed time did not improve consistently.

A separate trial wrote the prefix and each field to the input file
individually to save one copy. Median elapsed time barely changed
(1.678 to 1.675 s) and CPU time increased in ten of thirteen pairs.
The driver keeps the same framing code as the directory writer.

## One hash process per index batch

Repeat the [paired comparison](#reusing-a-connection-for-cold-images)
against `a1079ca62` on macOS with four jobs and an empty local cache.
Seed both drivers separately because the driver identity enters the key.
Check all 95 B0 files against a clean build after each restore.

| Cold restore | Individual | Grouped |
| --- | ---: | ---: |
| Action hash processes | 95 | 24 |
| GETs | 119 | 119 |
| Response bytes | 16,120,800 | 16,120,800 |
| Median client CPU time, 13 pairs | 3.086 s | 2.935 s |
| Median elapsed time, 13 pairs | 1.508 s | 1.508 s |
| p95 elapsed time, 13 pairs | 2.763 s | 1.839 s |

All images matched. CPU time fell in ten pairs and elapsed time in nine.
The elapsed medians were equal. Hashing a group serializes the provider's
reads, which may cost more on large inputs. Remote latency remains untested.

Count the processes in a separate
[instrumented run](tests/cache_batch.md#check-the-local-hash-provider)
with the index returning no rows. Compare the sorted keys with the slot
names from a fresh directory writer using the same tools. Both sets of
95 keys matched. The grouped provider read four inputs 23 times and three
inputs once. A warm repeat added no calls. These counts exclude blob checks.

## Grouping cold image checks

Repeat the [cold restore comparison](#reusing-a-connection-for-cold-images)
at `7eae48d0f` against `2995cc689`. Replay the 24 groups from one log through
operation 59 with the [wrapper](tests/cache_batch.md#check-the-local-hash-provider).
The 95 body checks used 24 processes instead of 95, with identical frames.
Both versions used 119 GETs, 48 connections and 16,120,800 response bytes.

| 13 pairs each, four jobs | Median client CPU | Median elapsed | Max elapsed |
| --- | ---: | ---: | ---: |
| Loopback | 2.917 → 2.849 s | 1.504 → 1.499 s | 1.835 → 1.666 s |
| CGI +25 ms per index | 3.050 → 2.930 s | 2.422 → 2.309 s | 3.292 → 4.185 s |

All 4,940 restored images matched clean builds. Elapsed time fell in six
and seven pairs. The [8 MiB cutoff](native/tools/README.md) keeps these groups.
