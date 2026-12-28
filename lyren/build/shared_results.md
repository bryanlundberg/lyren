# Shared Coda modules and S0 test reports

Use the [shared cache flags](shared_cache.md) with a trusted directory.
Native executables, library products and configuration rows stay local.
Each key starts with a distinct domain and a NUL byte. The fields that
follow have a length prefix. The first two hold the
identities of `lyr` and `lyr-tools`. Entries use the B0 size limit and atomic
replacement. Keep reports private if titles might be sensitive.
Neither the HTTP endpoints nor their batch protocol accept these entries.

| Domain | Remaining fields in order | Value |
| --- | --- | --- |
| `lyren-lift-v1` | lift identity, lift request, image, optimizer identity, passes | Complete optimized Coda module |
| `lyren-optimize-v1` | optimizer identity, passes, input module | Complete optimized Coda module |
| `lyren-s0-test-v2` | target, captured unit, B0 image, case filter, `suite_key`, `suite`, `interfaces`, `c0_wide`, runner identities | Successful suite stdout |

For an [optimized profile](optimize.lyr) the hit skips lifting and optimization.
For a [full-dialect program](../cli/improved.lyr) the lookup follows module
construction. A miss can still reuse the [per-function log](../../coda/graph/memo.md).
Both paths run the requested lowerer, including any stack limit. Only a complete
`CODA` answer can be published. A refusal, a continuation and plain fallback
code never fill a module slot.

## When to save a test report

Try the [recursive suite](tests/recursive.lyr) with the same toolchain
and absolute store directory in two copies of the same revision.

```sh
suite=lyren/build/tests/recursive.lyr
lyr --write-shared-cache "$store" test "$suite"
lyr --shared-cache "$store" test "$suite"
LYREN_TEST_CASE=wraps lyr --shared-cache "$store" test "$suite"
```

For a saved run, the second command reports `Restored  test result` on
stderr and repeats both cases on stdout. The last command selects one case
and needs a different entry. The [driver](test_results.lyr) times the run
and output after the B0 build. Only a writer with a successful run of at
least 12 ms tries to certify it. This experimental threshold avoids paying
for analysis and hashing on short runs. Scheduling and output delays can
change admission. A timeout, trap or failed assertion never earns a slot.

Coda modules use the [B0 directory format](shared_cache.md#action-key-and-directory-format).
Reports use `report-` followed by the 16 hex digits of `cache_key` over the
target, input and filter. A missing file costs no SHA-256 process. The first
64 bytes of a report file are the lowercase hex SHA-256 of the **complete
framed request** followed by stdout. The remaining bytes are that stdout.
Readers recompute the digest before using a report. A collision in the
filename, a different tool or a misplaced entry can cost a fresh run.
Writers can replace that slot. All writers must be trusted.

### Local cost check

On an Apple M5 with the macOS arm64 boot driver, copy each input to a
private test directory. Warm the driver once without sharing, run one
writer with an empty slot, then alternate the order of the plain and
read-only commands over 11 pairs. Compare stdout and check stderr for
each hit. Times below include startup and compilation. The 12 ms gate
measures only the part after compilation.

| S0 input | Writer, once | Plain median | Reader median | Hits |
| --- | ---: | ---: | ---: | ---: |
| [Small suite](../../tests/example-suite.lyr) | 16.61 ms | 16.38 ms | 16.73 ms | 0/11 |
| [Recursive suite](tests/recursive.lyr) | 105.25 ms | 109.62 ms | 21.06 ms | 11/11 |

The reader still builds the image. The short suite shows the cost of a
miss. Both passes of `lyr ci check --jobs 4` passed 546 cases locally
with zero report restores. The recursive workload measures a potential
saving for compute-heavy suites, with no measured saving for this CI task.

## Which functions matter

Plain S0 file and label suites run in B0. File checks use the exact expanded
unit fed to C0. Label checks reconstruct it from the captured rows and require
the same compiled image, including after a local hit. The driver excludes
`main` and `suite_` anywhere in user input to keep runner calls private.
This can reject a comment or title. It sends the offset and byte count of
the trusted runtime as two little-endian words before the expanded source.
The user's memory line lies outside this span.

[The filter](../compiler/suite_key.lyr) uses C0's resolved tokens to mark
functions containing stream operations, mutable byte access, allocation
or stack observation. It disables leaf copying and follows calls and tail
calls from `main` with [C0's reachability pass](../bootstrap/c0/core/emit.lyr).
It answers `P` only if all marked functions are unreachable. Even an untaken
arm counts. An effect in a value or overload without a single function entry
prevents reuse. Review the filter alongside [primitive dispatch](../bootstrap/c0/core/expressions.lyr)
when adding a primitive.

The saved value is the whole report for the selected cases. Editing an
unused function still changes the request. Mixed label targets, snapshots
over 1 MiB, binaries, native suites, `--linked`, instrumentation and mutation
runs execute normally. External tools inherit no cache option.

The [dependent model](../../tests/dependent/cache_results.lyr) derives purity
by composition, permits an unused definition to lack a purity proof, proves
replay for equal inputs and preserves the current writer when reusing a
module. It assumes a complete classification of callees,
the runner contract and the
[key and payload correspondence](shared_cache.md#what-a-cache-hit-must-establish).
It does not verify C0 or the filter. The [native replay](tests/inline_results.lyr)
checks two workspaces, swapped entries, live and dead effects, stack
observation, changed inputs and rejected proof premises.

```sh
lyr check --dependent tests/dependent/cache_results.lyr
```
