# Shared Coda modules and S0 test reports

Use the [shared cache flags](shared_cache.md) with a trusted directory.
Native executables, library products and configuration rows stay local.
Each key starts with a distinct domain and a NUL byte. The fields that
follow have a length prefix. The first two hold the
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
the runner contract and the
[key and payload correspondence](shared_cache.md#what-a-cache-hit-must-establish).
It does not verify the native scanner or compiler. The [native replay](tests/inline_results.lyr)
checks two workspaces, changed inputs, effects and rejected proof premises.

```sh
lyr check --dependent tests/dependent/cache_results.lyr
```
