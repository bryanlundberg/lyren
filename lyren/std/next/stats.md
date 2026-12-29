# Statistics

[Library modules of the next dialect](README.md)

`env.std.stats` tells the count, mean, variance and deviation of a row of numbers in
one pass, and keeps none of them.

```text
$ cat grades.lyr
// The marks of a class. They are all that there are, so the variance is that of the
// whole.
let env.std.(stats, stats.(sample, whole))

let main :=
  | () -> (
    let marks := stats.empty () |> stats.add 1 |> stats.add 3 |> stats.add 5;
    told (marks |> stats.add 7)
  )

let told : sample -> (option f64, option f64) :=
  | marks -> (stats.mean marks, stats.variance whole marks)
$ lyr exec grades.lyr
value (some 4, some 5)
```

| Function | Answer |
| --- | --- |
| `empty ()` | A sample of no number |
| `add x s` | The sample with one more number |
| `combine b a` | Both batches together, or `none` if their counts overflow `u64` |
| `mean s` | The mean, or `none` for an empty sample |
| `variance extent s` | The mean of the squared distances to the mean |
| `deviation extent s` | The square root of the variance |

- The extent is `whole` if the numbers are all that there are. It is `drawn` if they
  stand for more, as measurements do. Then the variance divides by one less than the
  count, after Bessel, and one number has none.
- A `sample` has the fields `count` and `sum` to read.
- The [update](stats.lyr) is that of Youngs and Cramer from 1971, on
  [pairs](math.md#pairs). It adds squares and never subtracts them. So equal numbers
  have the variance 0, and four numbers around 1000000007 lose no digit of theirs.
- A sample with a NaN or an infinite number answers NaN. The other answers hold while
  the numbers and their distances to the mean are zero or between 2^-400 and 2^400.
- A native program adds 16,000 numbers in less than a second.

The median is not here, since it has to keep the numbers.

## Combining batches

Use `a |> stats.combine b` to pool two sets of readings. Both inputs remain
available. An empty batch leaves the other unchanged. A batch combined with
itself counts every observation twice. For example, the two
[classes](../../../tests/next/stats/combine.lyr) with marks 1, 3 and 5, 7
each have variance 1. Together they have mean 4 and variance 5.

For positive counts `m` and `n`, add the two sums and the two spreads. The spread
is the sum of squared distances from the mean. Moving to the shared mean adds
`(mean_a - mean_b)^2 * m * n / (m + n)` to that spread. The calculation uses the
low parts too. Rounding can differ from adding the readings one at a time.
Combining takes constant space and work, with no allocation. A nonfinite reading
still gives NaN. Only [count overflow](../../../tests/next/stats/combine_limits.lyr)
gives `none`, before any floating arithmetic.

## Checks

[many.lyr](../../../tests/next/stats/many.lyr) compares 240 rows of up to 34 numbers
with exact fractions of Python, bit by bit, and
[edges.lyr](../../../tests/next/stats/edges.lyr) samples that are small, cancel or lie
at the ends of an `f64`. The [transcript](../../../tests/next/stats/transcript.txt)
runs them as native programs and shows the error for a bool in the place of an extent.
