# Synthetic invalidation probe

Run [the full Lyren probe](scale_full.lyr) with one decimal size and LF on
standard input. It accepts 1000, 10000 or 100000, including leading zeros.
From the workspace root with lyr on PATH, run this command.

```
printf '10000\n' | lyr exec --dialect full .x/bench/scale_full.lyr
```

Expected output

```
nodes=10000 unchanged=0 leaf=1 shared=10000
```

One invocation constructs a single directed acyclic graph in topological
order. Node zero has no dependencies. Node one reads zero. For each
remaining node i the two inputs are floor(i / 2) and floor((i - 1) / 3).
Both precede i. Every node reaches zero through its first input.

Each node stores two 16-bit indices and four bytes for local revision,
cached revision, cached value and a reference value. The full program
keeps records in a growing vector. The [S0 probe](scale.lyr) packs these
fields into 800000 bytes for the 100000-node graph.
Its largest index stored in an edge is 49999. Each edit gets a globally
increasing revision. A node reuses its cached result exactly when the
maximum revision across itself and its dependencies is unchanged.

The program counts recomputed nodes during four successive passes.

| Field | Workload | Expected count |
| --- | --- | --- |
| nodes | Cold population | N |
| unchanged | No edit | 0 |
| leaf | Change the final node's local input | 1 |
| shared | Change the root's local input | N |

Every pass also rebuilds all payloads from the dependency formulas
without consulting the stored edges or cached revisions. The probe
fails on any payload or count disagreement before printing the summary.

The [resource driver](../resources.lyr) checks the output of both programs
at all three sizes. It still measures S0 for peak memory and elapsed time.
That series includes compilation on every invocation. Full Lyren can reuse a
native executable, so its runs stay outside the timer.

To check the input boundaries from the root after boot, run in Bash.
Missing LF and any byte after LF must fail without a partial summary.

```bash
set -euo pipefail
lyr=$(cat .work/boot-path)
dir=$(mktemp -d .work/scale.XXXXXXXX)
for n in 1000 10000 100000; do
  printf 'nodes=%s unchanged=0 leaf=1 shared=%s\n' "$n" "$n" > "$dir/want"
  printf '00%s\n' "$n" | "$lyr" exec --dialect full .x/bench/scale_full.lyr > "$dir/got"
  cmp "$dir/want" "$dir/got"
done
for bad in '' '1000' '1000\nx' '1001\n'; do
  status=0
  printf '%b' "$bad" | "$lyr" exec --dialect full .x/bench/scale_full.lyr \
    > "$dir/got" 2> "$dir/err" || status=$?
  test "$status" = 1
  test ! -s "$dir/got"
  printf 'lyr: The tool stopped early.\n' | cmp - "$dir/err"
done
```

A timed invocation includes construction, all four topological scans,
their full reference rebuilds and reporting. A cache hit still costs a
visit. The sizes are counts of synthetic graph nodes. This workload
does not establish a compiler source-size limit, package build time,
persistent cache hit rate or peak host memory.
