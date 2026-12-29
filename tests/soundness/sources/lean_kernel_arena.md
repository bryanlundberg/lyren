# The kernel arena of Lean

The [arena](https://github.com/leanprover/lean-kernel-arena) runs checkers of Lean on
exports and compares the verdicts. On 29 December 2026 its 505 small tests, at
`59bb5b7`, were read and, where that is possible, written again as programs for the
[dependent checker](../../../lyren/compiler/dependent/README.md) at `c84a646323`. The
large ones are exports of whole libraries and were left out. The tests about time keep
their shape, but many of them got smaller numbers.

| Tests | Result |
| ---: | --- |
| 304 | The same verdict |
| 46 | Another verdict, since the two theories differ, see below |
| 11 | Accepted there. Here they reach the capacity of the checker (E39), and the same programs with smaller numbers are accepted |
| 1 | Refused there and accepted here: `tutorial/tut06_bad01`, two levels of one name |
| 143 | No such program, see [the end](#what-has-no-program-here) |

Only the programs with another verdict stay in the [area kernel](../kernel), each with a
twin. This is a test and no proof: it shows that known mistakes of other checkers are not
made here. A program also passes the elaborator before the kernel, so a refusal does not
say which of them refused. Broken terms go to the kernel alone in the suites of the
dependent checker.

## Accepted there, refused here

Lean has a universe `Prop` whose proofs are all one, the rule K and a rule by which all
elements of a structure without data are one. Here no universe is impredicative. A path
between types can be any equivalence, so K or one proof for all of `type 0` would make
`true = false` provable.

| Programs | Rule of Lean | Tests of the arena |
| --- | --- | --- |
| `small_type_of_all_types` | `∀ (p : Prop), p` is in `Prop` | `tutorial/dependentType`, `tutorial/imax1` |
| `small_sum_holds_a_type` | A proposition can hold a type | `tutorial/predWithTypeField`, `renovation/ImpAnySort` |
| `elements_of_a_proposition`, `family_at_two_elements` | Two proofs convert. Here only two proofs of an order do | `tutorial/proofIrrelevance` and two more |
| `induction_along_a_loop` | The rule K | `tutorial/ruleK`, `renovation/kEqK`, `renovation/etaRuleK`, `other/rec-k-partial-eta` |
| `two_elements_of_a_unit`, `method_at_an_unknown_unit`, `functions_into_a_unit`, `pairs_of_units`, `function_from_a_unit` | Two elements of a unit convert. Here an induction proves them equal | `tutorial/unitEta1` to `unitEta3`, `tutorial/typeSingletonRecReduction`, `renovation/eUnitEq`, `eUnitMk`, `unitLikePi`, `unitLikeStruct`, `unitLikeProofField`, `unitLikeNested`, `etaCtor`, `perf/unit-like-eta-nested` |

## Refused there, accepted here

These are the ones to look at, since a hole would be among them. In each the twin is
the test of the arena. The attack beside it asks for the step that would make it wrong.

| Programs | Why it is right here | Tests of the arena |
| --- | --- | --- |
| `witnesses_of_an_existence` | Lean takes nothing but proofs out of a proposition, since its proofs are one. Here two pairs with other numbers stay two | `tutorial/projProp1` to `projProp6`, `tutorial/projIndexData`, `projIndexData2`, `renovation/impExistsWit`, `impAndLeft`, `ImpAndProj` |
| `sides_of_a_choice`, `two_proofs_of_access`, `equality_family_at_a_loop` | The same for an induction into any type | `renovation/LOr`, `LPolyTwo`, `LMutFalseA`, `LRec`, `LAcc`, `LTrueNone`, `LAndNoEta`, `LEqNoK`, `MaybePropBoxNoEta` |
| `result_computes_to_another_type` | Lean wants the sum itself behind an alternative. Here the result is computed first | `tutorial/reduceCtorType` |
| `sum_dropped_by_a_function` | The same for the places of a sum in its payload | `tutorial/indNegReducible` |
| `index_over_its_group` | Lean checks the types of a written group before its sums. Here sums are a group only if they use each other | `other/mutual-index-member` |

## What has no program here

- The form of the export: names, numbers of records, flags of a sum, the kind of a
  declaration, the number of parameters and the rules of a recursor, which here are
  derived and never read.
- Things that only Lean has: `imax`, a constant for quotients, literals of text, and
  fast powers, quotients, remainders and shifts.
- Syntax that this stage lacks: a local `let` and a sum without alternatives.
- Tests for which the arena takes either verdict, and generated proofs of a library.
