# Package versions and their choice

[version.lyr](version.lyr) · [choice.lyr](choice.lyr) · [Suite](spec.lyr) · [Standard library](../README.md)

`env.std.pkg` has the part of [chapter 44](../../.x/spec/44-packages.md#choice-rule) that
needs neither a network nor a registry: what a version is, what a range permits, and
which graph of releases is the best one. It reads an index that the caller has in memory.

```lyren
let env.std.pkg.version.(below, permits, range, read, version)
```

| Name | Meaning |
| --- | --- |
| `version.read "1.10.0"` | `some` version, or `none` for a text that is no release, as `1.9`, `01.9.0` and `1.9.0-rc1` |
| `version.below a b` | The order of numbers, so 1.9.0 is below 1.10.0 |
| `version.permits r v` | Whether `v` lies in the half-open range `r`. The end is out |
| `version.exactly v`, `version.meet a b` | The range of one version, and what two ranges both permit |
| `choice.choose steps index roots picked` | The best graph within so many steps |

`choose` leaves the release of each edge in `picked`, those of the roots first, and answers

- `chosen n` for the best graph, which has `n` versions beside the first one of a package,
- `impossible` if no graph fits, also where each one would have a ring,
- `unknown` if the steps ended before one of these was shown. The old lock stays then.

One version of a package is better than two. Among equal graphs the version of the first
root counts, then that of the next one, then those of the other edges in the order in
which they are met. The packages are numbers in the canonical order of origin and name,
so the order of a registry or of a path changes nothing.

The [suite](spec.lyr) names the rows of [packages.jsonl](../../.x/tests/packages.jsonl)
that it decides. On 1 January 2027 the choice also agreed with a search through all graphs
on 120 drawn indexes. 37 of them had no graph, and 3 needed a second version of a
package.

`lyr pkg lock` records the packages of one workspace, which have no versions. Nothing
here fetches, checks a signature or writes a lock.
