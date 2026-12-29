# Proof experiments

From the root on Apple silicon or Linux x86-64 run `./x boot`, then

```sh
"$(cat .work/boot-path)" exec --native tests/experiments/run/main.lyr
```

Issue numbers behind `--` select experiments, as in `-- 4072 4076`. Expect a `PASS` line
for each and exit status zero. CI runs all of them.
[long.lyr](run/long.lyr) in the same directory runs those that take longer: `tags`,
`history` and `sharing`. It takes their names in the same way.

Each experiment writes a report to `.work/experiments/report.txt`, which has to equal
the file of its name in [reports](reports/). On failure compare the two and inspect the
inputs beside the report, which the next experiment removes. After a change that is
meant, copy the report. The experiments change no compiler policy or library
implementation.

## [3988](https://github.com/ubugeeei-prod/lyren/issues/3988) · Growth failures

Run the short experiments with `-- 3988`. [grow.lyr](grow.lyr) starts with zero
or one item in a fresh arena of seven slots. Capacities 1, 2 and 4 exhaust it.
The fifth push would fail, but `make` runs first and may itself fail at the
zero-based index `stop`. Both failures give `oom`.

The model predicts the status from the inputs. On success the length is fixed.
On failure the weak rule allows any length from the initial length through
the length just before the failed step. Intersect this interval with the
applicable guarantee. A [refused push](../../lyren/.x/spec/46-library-laws.md#items-in-place)
removes the new items. A [failed callback](../../lyren/std/next/vec.md)
leaves all earlier items in place.

In the [report](reports/3988.txt), five inputs have an `uncovered` outcome.
For example, growing by four behind one item permits `oom` with length 1
under the weak rule even when `make` fails at index 4 and must leave four
items. Adding rollback on **every** `oom` as a control gives three empty
intersections (`conflict`). Failure on the first call has no such conflict.
A `violation` means the observed status or length falls outside the required
outcomes. The evaluator and native code agreed on all eight inputs with
zero violations. The model covers only status and length for these inputs.
The next experiment checks item contents and drops for one allocation policy.

## [3992](https://github.com/ubugeeei-prod/lyren/issues/3992) · Owners across grow

Run `-- 3988 3992`. [releases.lyr](releases.lyr) starts with item 9 and
asks for items 1 through 3 or 4. Only the vec uses the seven-slot arena.
Each item holds the only strong handle to a ticket. Its destructor prints
the ticket number. The six trials cover success, a refused push and a
callback failure at each new index.

Compare the two failures at index 4 in the [trace](reports/3992.txt).
When the push fails, the vec releases 3, 2 and 1, then the failed push
releases 4. The caller sees only 9. When `make` fails, it prints
`fail make 4` and the caller sees 9, 1, 2 and 3. These contents follow
the [growth contract](../../lyren/std/next/vec.md).

On [scope exit](../../lyren/.x/spec/26-destruction.md#exit-paths) the
remaining tickets drop in reverse order. The evaluator and native program
must match the recorded order and release each ticket exactly once.
The trace covers payload destruction. Arena reclamation and cancellation
are outside these trials.

## [4071](https://github.com/ubugeeei-prod/lyren/issues/4071) · Search contracts

[search.lyr](search.lyr) compares the first match from `vec.search`
with a backwards scan. Counts of each key give the independent range
of matches and the gap. Over the 35 sorted rows of length 0 to 4 on
0, 1 and 2, each queried for all three keys, both pass the weaker law.
The backwards scan violates the [first-match law](../../lyren/.x/spec/46-library-laws.md#items-in-place)
30 times. The first witness is key 0 in [0, 0], with indices 0 and 1.
The evaluator and native run must agree on every line.

### When keys hide an error

Run `tags`. [tags.lyr](tags.lyr) encodes
item i as `3 * i + key`. The operations inspect just the key. Independent
scans of the original row select each bucket in turn, the first item
of each run or all even keys. The native run and evaluator batches
must agree on each line. The evaluator needs smaller batches to stay
within its step budget.

The sweep covers all 364 rows of length 0 through 5 over keys 0, 1, 2.
Another 32 cases use four patterns at lengths 12, 13, 19, 20, 21, 39,
40 and 41 to cross the sort implementations' partition and merge
thresholds. All four library operations passed. The table counts the
rows on which each deliberate change produced an incorrect result.

| Change | Visible from keys alone | Extra rows caught by tags | Total |
| --- | ---: | ---: | ---: |
| Reverse input before stable sort | 0 | 380 | 380 |
| Keep the last item of each run | 0 | 286 | 286 |
| Reverse the retained items | 201 | 159 | 360 |

The output columns give length, input code, sort, unstable sort, dedup
and retain. The code of a short row gives successive keys in base three,
least significant first. The row with length 2 and code 0 exposes all
three changes. The unstable sort also reordered ties on 21 inputs here.
Only the key sequence and exact permutation matter for that operation.
The count of reordered ties is deliberately left free.

The [vec regression](../next/vecs/edges.lyr) uses the tens digit
as the key. The [first-in-run rule](../../lyren/std/next/vec.md)
requires 10, 20, 12 for 10, 11, 20, 21, 12, 13. Reversing the vec
before and after dedup instead gives 11, 21, 13. Before adding this row
the same mutation left both the edges and walks transcripts unchanged.

## [4072](https://github.com/ubugeeei-prod/lyren/issues/4072) · Window validation

[The full Lyren generator](run/window.lyr) gives [the runner](run/graphs.lyr)
a five-block graph and the proposed replacement of `x + 3 < n` by 1.
The same terminators drive the assembly text and the reachability check.
Remove each required true edge in turn and search for a
path to the use. In G both tests dominate. M branches on a flag instead of
`3 < n`. In J the flag can bypass that test and join the other path.
W keeps the lower bound and substitutes the flag for `x < n - 3`.
Separately, over all byte pairs, `x < n - 3` admits 759 counterexamples to
the replacement without the guard and zero with it.

The runner uses `cmp` before disassembly to check the 32-bit `ranges` output
byte for byte against the proposal in G and the input in M, J and W.
Verify all twelve modules. Compare nine executions per graph, including
wrap boundaries. At `x = n = 0` and flag 1, the proposals for M and J
change 0 to 1. W needs a different witness. At `x = 1`, `n = 4` and flag 1,
the sum equals the bound and W alone reaches the comparison. Its proposal
changes 0 to 1. An inconclusive run or a change by the pass stops the experiment.
The byte sweep alone cannot establish a theorem for 32 bits.
[Suite 52](../compiler/coda/graph/README.md#passes) compiles the standalone
[writer](window.lyr) with C0. Its [model](window/model.lyr) uses full Lyren
and compares wrapping bytes directly. The [suite inputs](../compiler/inputs.lyr)
include the model and its configuration so that the suite can reuse the S0
written by `next_module`.
Keep the two generators in agreement for each shape (`G`, `M`, `J`, `W`) and
request (`I` for input, `P` for proposal, `V` for validation).

Assembly can hide changes in spacing. After editing either generator,
run the [separate comparison](run/window_cases.lyr) from the root after
boot. It compares the twelve texts before assembly, including final
newlines. A mismatch names the first request that differs. The regular
4072 runner continues to use only the full generator.

```sh
"$(cat .work/boot-path)" exec --native tests/experiments/run/window_cases.lyr
```

## [4073](https://github.com/ubugeeei-prod/lyren/issues/4073) · Mutation of library laws

Run the short experiments with `-- 4073`. For each law take the
prefix of [numbers.lyr](../../lyren/std/proof/numbers.lyr) through its proof. Check
the original, change one part of the declaration and check the new type
alone before replaying the unchanged proof. This excludes later callers.
Of 14 changes, three partial applications fail as types (E37). Seven
of the 11 well-formed statements pass with the original proof.

[law_witnesses.lyr](law_witnesses.lyr) compares the outputs each statement
allows, including answers the implementation never gives. Each predicate
models a declaration by hand. Search 0 through 8 for each input and proposed
output, starting divisors at 1. Test each division bound in isolation,
without the division equation. The evaluator and native executable must
agree on the first difference in either direction and every newly allowed
answer.

| Original law | Weaker statement accepted by the proof | Newly allowed answer |
| --- | --- | --- |
| `minus_law` | Require `d + y = x` only if `y < x` | `x = y = 0, d = 1` |
| `remainder_below` | `r ≤ k` | `n = 0, k = 1, r = 1` |
| `remainder_below` | `r < k + quotient n 8` | `n = 8, k = 1, r = 1` |
| `quotient_most` | `k * q ≤ n + k` | `n = 0, k = 1, q = 1` |

The third row stays unresolved for `n` from 0 to 7. Extending the range
by one exposes the difference. For the three equivalent changes the
dependent checker proves both directions of `r < k` versus `r + 1 ≤ k`
and `a ≤ b` versus `a < b + 1`. The latter covers the subtraction premise
and the quotient bound. A bounded search alone cannot prove equivalence.

The proof fails on all three stronger statements. Widening the subtraction
premise to `y ≤ x + 1` fails at the use of the premise (E37). Requiring
`r + 1 < k` or `k * q < n` fails at the result (E38). Rejection alone
does not establish strength. Dropping the factor `k` also fails (E38),
yet `q ≤ n` admits `n = 1, k = 2, q = 1`. A separate proof checks
`q ≤ k * q ≤ n` using `1 ≤ k` and the original bound.

[The runner](run/witnesses.lyr) retains a newly allowed answer only when
both the changed type and the unchanged proof pass. It compares
`.work/experiments/law_cases.txt` with [the saved cases](reports/law_cases.txt)
byte for byte. Each row gives the law, change, two inputs and proposed
output. In table order the four changes contribute 72, 72, 8 and 71 rows.
The eight cases for the third change also occur under the second, leaving
215 distinct observations across 223 rows. Keeping both tags lets us
replay each change separately.

## [4074](https://github.com/ubugeeei-prod/lyren/issues/4074) · Timing of corrective feedback

[phases.lyr](phases.lyr) runs in the full dialect. Give it `I` for immediate
feedback or `D` for deferred feedback. Each of four proposals gets eight
checks and eight replays. The first pass records the input, output and
verdict against an independent reversal table for all eight bit triples.
The second pass repeats both checks before reporting a witness.
Each witness line gives candidate, input and observed output. A failure
of involution or a replay mismatch stops the run.

The discovery stream is identity (0), swap the first two bits (1), swap
the last two (2). Correction spends a slot trying the outer swap (3).
Immediate feedback produces 0313 and ten distinct witnesses. Deferring
correction to the last slot produces 0123 and sixteen, including the
same ten. Both finish with zero misses. The difference comes from
spending fewer slots repeating a known repair. This scheduling example
says nothing about the success rate of a learned repair strategy.

Run `-- 4073 4074` to compare discovery with replay. Running `-- 4074`
alone reads the same saved cases. Before testing repairs, check each row
independently by solving for the extra outputs. For example, the relaxed
quotient bound admits exactly one extra integer, `floor(n / k) + 1`,
when that integer fits the search range.

Changing `r ≤ k` to `r < k + quotient n 8` rejects the first bad answer,
`n = 0, k = 1, r = 1`. Replaying all 72 cases for the inclusive bound
finds eight that still pass, one per divisor at `n = 8`. The three
equivalent successor formulations reject all 223 saved answers.

## [4075](https://github.com/ubugeeei-prod/lyren/issues/4075) · Reuse a checked rotation

[rotation.lyr](rotation.lyr) proves the one-place rotation of a triple.
[The search](run/rotations.lyr) extends that proof through two, three,
four and five turns. The goal at each stage is the permutation given
by the turn count modulo three. Try one turn too few, get E38, then
retry with all the turns. Each proof uses the preceding lemma with
the arguments shifted by one place.

Both strategies have a budget of 19 dependent checker calls and make
four retries. After a failure, restarting rebuilds the successful
choices from the seed, checking each prefix again. Resuming keeps
the checked source. This saves 1 + 2 + 3 + 4 calls, taking 9 instead
of 19. The runner compares the final files byte for byte. Each call
still checks a whole file, including the prefix. The experiment
measures calls, without caching kernel state or measuring elapsed time.

The seed checks the definition of `once` in `rotation.lyr`. Both searches use
the generated one-turn candidate (`1P`) only as a wrong answer for two
turns. The identity function would also fail that goal. After both
searches the runner checks `1P` against the one-turn goal separately.
This extra check is outside both budgets.

[turns.lyr](turns.lyr) runs in the full dialect and emits the same composition
for the proof (`P`) and executable (`E`). The search selects the dialect
explicitly because the generator sits beside an S0 program. Counts outside
1 through 5 (`0E`, `6P`) and an unknown or missing mode (`1X`, `2`) must
exit with status 1, leave stdout empty and write the original S0 diagnostic
`lyr: The tool stopped early.` to stderr. The runner checks all three.

To inspect one candidate, run this from the repository root after boot.

```sh
lyr=$(cat .work/boot-path)
printf 3P | "$lyr" exec --dialect full --native tests/experiments/turns.lyr
```

[split.lyr](split.lyr) compares each executable and `vec.rotate 2`
independently against [chapter 46](../../lyren/.x/spec/46-library-laws.md#items-in-place).
For each of the five turn counts, the program must first give the
permutation named in its proof goal. Otherwise it prints `wrong rotation`.
Comparing only with the split would miss a generator that emitted three
turns in place of one. Both disagree with the split on the same inputs.

On the eight bit triples and (2, 5, 7), one, three and four turns each
miss seven cases. Two and five turns each match all nine. The library
always receives the split index 2. The evaluator and native run agree.
The proof covers the pure triple model. These execution tests compare
the model, the generated program and the library on those nine inputs.

## [4076](https://github.com/ubugeeei-prod/lyren/issues/4076) · Costs of a sum of facts

[facts.lyr](facts.lyr) runs in full Lyren. It writes little-endian words
directly to the frame file that both replays read. For example, `16DT`
encodes a rule 2 sum of 16 distinct assumptions `xᵢ ≤ 1` with unit weights
and a tight bound. To inspect the bytes after boot, run

```sh
lyr=$(cat .work/boot-path)
printf 16DT | "$lyr" exec --dialect full --native tests/experiments/facts.lyr | od -tx1
```

Both replays accept 13, 14 and 16 distinct inputs.
For the [documented boundary](../../tono/kernel.md#what-the-kernel-lacks)
`history` builds the adapter from 17dec0c9f with today's C0, translating
only the visibility keyword. That adapter checks 13 and exhausts capacity
(E39) at 14 and 16. The current adapter checks all three. A shallow
checkout lacks that commit.
With one node cited 16 times both adapters check the sum. Lowering the
bound to 15 fails both replays (51) and reconstruction (E37).

[terms.lyr](terms.lyr) generates three dependent proof bodies for
`n * x ≤ k` given `x ≤ 1`. Give the full dialect program two decimal
digits each for `n` and `k`, then the method. For example, `0807S` asks
for the shared proof with a bound one too small. The generator writes
only the body, without a newline, so the runner can count its bytes.
The [proof runner](run/costs.lyr) also checks an unknown method (`0808X`)
and a missing one (`0808`). Both must exit with status 1, leave stdout
empty and print `lyr: The tool stopped early.` to stderr.

`E` adds h repeatedly. `S` passes each partial proof once to a checked
doubling lemma. Both take a positive power of two for `n`. `R` uses
[reflection](reflect.lyr) for just the scalar test `n ≤ k`.
Make the library's comparison transparent, compute the evidence type,
then eliminate the comparison to prove soundness and add the scaled
premise. Every lemma and the final application go through the kernel.
No native evaluation or replay verdict supplies evidence.

| Method | n = 8 | n = 16 | n = 32 | k = n / k = n − 1 |
| --- | --- | --- | --- | --- |
| Explicit | 29 / 112 | 61 / 146 | 125 / 210 | K / E38 |
| Double | 40 / 212 | 53 / 227 | 67 / 241 | K / E38 |
| Reflect | 20 / 2042 | 22 / 2046 | 22 / 2046 | K / E37 at 8, E39 / E39 above |

Sizes are UTF-8 bytes of the proof body / complete source, including
imports, helpers and comments in the second number. The [wide checker](../../lyren/compiler/dependent/README.md)
has room for up to 191,557 records and 200 nested levels. E39 leaves
the claim undecided. A shorter body need not save space during conversion.
These are source sizes, not measurements of peak arena usage.

### When sharing changes the verdict

Run `sharing`. The
runner builds two temporary copies of the adapter. Both print the number
of source bytes written, including the prelude. One also uses
[weights.lyr](weights.lyr) to combine consecutive references to the same
rule 2 premise by adding their weights. Stop a group before unsigned
overflow. The original adapter checks the boundary cases again without
the counter. No change to the kernel or either replay is required.

The short 4076 run checks [the grouping cases](weight_cases.lyr) in both
full Lyren engines. Its [reader](solver.lyr) uses one byte per word for
small examples. For `sharing`, the runner lowers only the grouping code
and inserts it into the temporary printer. The printer's own
`solver.word` reads the actual 32-bit words from the solver arena.

Start with x ≤ 1. At depth d, prove 2ᵈx ≤ 2ᵈ by citing the previous step
twice. Each row below uses the same certificate in both builds.
Only 00 from the two replays together with K from the kernel counts.

| Depth | Replays | Original bytes and result | Grouped bytes and result |
| --- | --- | --- | --- |
| 6 | 00 | 3649 K | 1364 K |
| 7 | 00 | 6165 fuel | 1400 K |
| 9 | 00 | 21249 fuel | 1468 K |
| 10 | 00 | 24000 U8 | 1506 K |
| 11 | 00 | 24000 U8 | 1542 K |
| 12 | 01 | 24000 U8 | 1578 K |
| 13 | 01 | 24000 U8 | 1614 fuel |

Fuel means the process spent its 20 billion steps. U8 here means the
adapter filled its source buffer. At depth 12, the
[second replay](../../lyren/audit/nodes.lyr) would need 8191 visits
to traverse the expanded tree. It refuses at
visit 4096. Grouping during printing leaves this traversal unchanged.
At every depth from 1 to 13, lowering the bound by one or changing the
first weight from 1 to 2 fails both replays and the grouped kernel check.
The overflowing pair and 16 distinct facts produce unchanged output.

For this family the producer can instead cite the initial fact once with
weight 2ᵈ. At depth 12 this takes 1221 bytes and passes both replays
and the kernel. All 31 powers from 2 to 2³¹ check, and all 31 lowered
bounds fail. For depths 1 to 13 the runner compares the session through
the goal byte for byte before checking the alternative certificates.

Across 153 [solver scenarios](../solver/README.md), all 93
phase B adapter results had identical sizes and verdicts in both builds.
Prefer a direct weight when generating this family. The corpus gives no
reason yet to add grouping to the production printer.

## [4077](https://github.com/ubugeeei-prod/lyren/issues/4077) · Reuse under changes of contract

[reuse.lyr](reuse.lyr) runs in full Lyren and compares six guarantees for
total functions from {0, 1, 2} to itself. In matrix order they are
identity, identity after adding one to both sides, output at most input,
output at least input, identity on {0, 1} only and no restriction.
A plus means the old row
implies the new column. The first two are equivalent. The two bounds
are incomparable. Restricting the domain preserves identity, while
extending it requires a fresh check.

Run the short experiments with `-- 4077`. Try all 32 withdrawals from
the [two proof routes](../../lyren/.x/runner/artifacts/withdrawals.lyr).
The incremental check intersects the observations that the surviving proofs
allow and checks inclusion in the target. A fresh check rebuilds both
dependency lists and searches the 27 functions for one that meets the
surviving guarantees and violates the target. At least one proof must
survive. Subject and observation mismatches miss even for the weakest
target. An unknown trace stays unresolved.

First give both routes the same guarantee. Twenty of 36 implications hold
and five masks per implication keep a route, for 100 reuses in 1,152
decisions. Then choose the arithmetic guarantee, kernel guarantee and
target independently. Both checks agree on all 6 × 6 × 6 × 32 decisions.

| Surviving proofs | Masks | Reuses per mask |
| --- | ---: | ---: |
| Both | 1 | 172 |
| Arithmetic alone | 1 | 120 |
| Kernel alone | 3 | 120 |
| Neither | 27 | 0 |

Of the 652 valid reuses, 10 require both proofs. For example, `y ≤ x` and
`x ≤ y` together imply identity. Withdraw the kernel proof of `x ≤ y` and
the constant zero function refutes identity at `x = 1`. Keeping the initial
guarantee while either route survives would allow 172 × 5 = 860 reuses,
including 208 without sufficient evidence. Losing translation or operand
evidence invalidates both routes. These counts describe only this finite
model. The production cache is unchanged.

[Suite 59](../compiler/models/README.md) runs the same [implication and
witness checks](contracts.lyr) with the [cache model](../../lyren/.x/tests/models.md#cache-model).
The suite lowers the full module before joining it to the S0 model.
Its conjunction mutation still replaces the rule for two surviving proofs.
The witness search includes its starting index. At or beyond the 27
functions it returns 27 without subtracting the starting index.
Each row of the inclusion table marks which outputs are allowed with
ones and zeros. The independent search still numbers the 27 functions in
base three, with the output at zero in the least significant digit.
Run the [native replay](../compiler/native/README.md#run-chosen-suites)
with `--only "59" 1` on Linux x86-64. The [listing](../compiler/models/artifacts.txt)
records six leases in 64 queries. Dropping the second arithmetic check
from the key wrongly preserves the arithmetic proof at masks 4 and 12.
At mask 4 the kernel proof still survives, so counting only masks with
at least one lease would hide that error.

## [4078](https://github.com/ubugeeei-prod/lyren/issues/4078) · What a certificate proves

After `./x boot`, run the short experiments with `-- 4078`. The runner checks
the lemmas and changes one premise or conclusion at a time. It also sends
[handwritten frames](facts.lyr) to [Tono](../../tono/README.md#certificates),
the [second replay](../../lyren/audit/) and the [kernel adapter](../../tono/kernel.md).
In [the report](reports/4078.txt) the two digits give the replay verdicts
in that order, with 0 for acceptance. The last column gives the result of
checking the reconstructed proof against the goal.

### Assumptions and weighted sums

[rules.lyr](rules.lyr) models a context by two natural-valued functions
of the stable key. Rule 1 transports a proof between equal keys.
For rule 2, `combine` adds two inequalities with arbitrary natural weights,
including zero. From `x ≤ u` and `y ≤ v`, `surplus` proves `a*x + b*y ≤ t`
when `a ≤ m`, `b ≤ n` and `m*u + n*v ≤ t`. These conditions account for
the coefficients of x, y and the constant left after subtracting the
premise rows with weights m and n.

In `Wnkw` the facts are `x ≤ 1` and `y ≤ 1`, the weights are 2 and w,
and the goal is `2*x + n*y ≤ k`.

| Case | Proposed step | Replays | Kernel |
| --- | --- | --- | --- |
| A12 | Cite key 1 for its fact 1 ≤ 2 | 00 | K |
| A22 | Cite the same fact under key 2 | 41 | E32 |
| A13 | Cite key 1 for 1 ≤ 3 | 41 | K |
| W131 | Conclude 2x + y ≤ 3 | 00 | K |
| W020 | Give y weight zero and conclude 2x + 0y ≤ 2 | 00 | K |
| W121 | Lower the first sum's bound to 2 | 51 | E37 |
| W130 | Use zero for y but keep the first sum as goal | 51 | E37 |
| W031, W141 | Leave y or 1 respectively in the difference | 00 | K |
| W241 | Leave 1 − y in the difference | 51 | E37 |
| W242 | Keep the goal and raise the weight of y to 2 | 00 | K |

A13 fails the exact citation check. The kernel can still derive the
weaker bound from the actual fact by [counting](../../lyren/.x/spec/12-kernel.md#proofs-of-orders).
In W241 a positive constant cannot compensate for a negative coefficient.

### When two comparisons cover the naturals

`Cwkm` uses [rule 13](../../tono/bounds.md#rule-13) with no premises to
claim `x < m` or `k ≤ w*x`. The sum of the two rows plus one is
`(m − k) + (w − 1)*x`. This step requires `k ≤ m` and `1 ≤ w`.

[coverage.lyr](coverage.lyr) uses `compare` from
[numbers.lyr](../../lyren/std/proof/numbers.lyr) to prove that the claim
holds for every natural x **exactly when** `k ≤ w*m`. Taking `x = m` proves
necessity. Conversely, if the first arm fails, multiply `m ≤ x` by w
and use the bound. For `w = 1` this recovers the
[original coverage test](../compiler/audit/README.md).

For example, C232 claims `x < 2` or `3 ≤ 2*x`. Both replays refuse the
step and the reconstructed proof fails. The separate proof `beyond`
succeeds since `3 ≤ 4`. Raising 3 to 4 still works. Raising it to 5
leaves a gap at 2.

### Recovering a refused step

Run `-- 4078`. Split on `compare m x` in Lyren. The case `x < m`
already proves the first arm. In the other case, `Rwkmq` gives a fresh
session the fact `m ≤ x` and asks for `k ≤ w*x`. Rule 1 cites the fact
and rule 2 gives it weight q. Taking `q = w` leaves just the constant
`w*m − k` to check. For C242, R2422 succeeds. Changing only the weight
to 1 or 3 fails in both replays and in the kernel adapter.

Batch B sends both frames for every triple from 0 through 7. The generator
chooses weight w without testing the bound. [The runner](run/replays.lyr)
checks both verdicts on each frame against the coefficient conditions
for C and the bound at `x = m` for R.

| Rule 13 | Remaining comparison | Triples |
| --- | --- | ---: |
| Accepted | Accepted | 252 |
| Refused | Accepted | 114 |
| Refused | Refused | 146 |

For each of the 260 refusals, the runner writes a declaration in
`decisions.lyr`. Each recovered proof applies `split` to `| x h -> w * h`
so that the assumption h stays inside its case. Each refutation applies
`necessary` at `x = m` to derive `1 ≤ 0` from the claim. The dependent
checker accepts all 260 together. In the recovered proof for C242,
raising k to 5 or lowering the weight to 1 gives E37. Lowering k to 4
in the refutation of C252 gives E38.

The default runner sends individual examples to the adapter and checks
the generated declarations against the original disjunctions. The split
is local to this family of natural comparisons and remains the version 9 control.

### Searching the original goal

Mode S sends the same 512 disjunctions to Tono under signature version 10 with
only [rule 13](../../tono/bounds.md#rule-13) enabled and two steps. The runner
checks both replays against `k <= w*m` for each triple. Search proves 252 goals
without a parameter and 114 more with a weight. The remaining 146 are open.
For those, the separate check at `x = m` supplies the counterexamples.
Mode Q sends explicit weights through both replays and the kernel adapter,
including zero, a weight too small, a weight too large and a gap at the boundary.
The [Lyren prover](../../lyren/prove/README.md) still requests version 9.

### Checking the same boundary in a result type

For each row of S, [refinements.lyr](run/refinements.lyr) checks a full
dialect program whose result must satisfy `x < m` or `k ≤ w*x`. It returns
the input n when `n < 100` and 9 otherwise. Both results keep the product
within `u32`. The first arm includes m, and 9 exceeds every m in the grid.
So the same bound `k ≤ w*m` decides all 512 programs.

| First arm | Programs | Expected result of `lyr check --dialect full` |
| --- | ---: | --- |
| Always meets the condition | 366 | Success |
| Always violates it (`w = m = 0` and `k > 0`) | 7 | Error N30 |
| Meets it for some inputs and violates it for others | 139 | Warning N31 |

In the last group, m fails, but 0 works when `m > 0` and 7 works otherwise.
The checker leaves the first arm [open](../../lyren/prove/README.md#answers).
Of these 139 programs, 90 return a valid 9 in the other arm. In the remaining
49, `w = 0` and 9 fails too. The first diagnostic still points to n.

For every one of the 146 gaps the runner replaces just the first return
value with m. This time the checker must report N30 at that value. Compare
`C252-n.lyr` and `C252-2.lyr` in `.work/experiments` after running `-- 4078`.
