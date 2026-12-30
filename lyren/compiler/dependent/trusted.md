# The trusted base

The dependent checker looks at each unit twice. The elaborator reads the source and
writes a term and a type for every declaration into records. Then the kernel derives
the types of these terms again, from the records alone. This page lists the code that
has to be right before the answer means anything. A [model](judgments.md) checks a fragment separately. What a claim
of soundness needs is in [chapter 12](../../.x/spec/12-kernel.md#soundness-obligations),
and proofs that a solver finds rest on more, see
[Tono and the kernel](../../../tono/kernel.md). `lyr check` has no kernel for
those. It lets [two replays](../../audit/README.md) decide.

## What an accepted unit means

Ordinary checking calls `check_all` in [declarations.lyr](declarations.lyr).
It calls [kernel.lyr](kernel.lyr) for a theorem as soon as that has no error, since the
records of its proof are dropped then, and for all other declarations at the end. The
unit is accepted only if neither half finds an error. So both halves have to agree.
What `lyr check` keeps from [an earlier run](modules.md#checked-once) is trusted too.
Then these hold for the records:

- The value of each declaration has its type. So do both arms of an overload.
- The function and the argument of each call match, and its result is what the
  substitution gives.
- Each sum is strictly positive, fits its universe and lists its own constructors.

That the records say what the source says is the word of the elaborator alone. This
includes [nested types](sums.md#nested-types). The kernel checks the sum that stands for
`list (tree a)`, the functions to it and back and the proofs that they are inverse. That
`node` in the source means the function that goes through them is not its question.

## Conditional checking

In an [assumption audit](modules.md#assumption-audits), [trust.lyr](trust.lyr)
keeps a private list of grants. The kernel checks a bodyless seal (67) only at
the very record and name that the driver policy authorized. It verifies the
closed signature before making the seal available. No conversion computes
through a seal. No grants exist on the ordinary path.

### Cross-checking dependencies

The elaborator collects dependencies before reduction can erase an argument.
Each published entry keeps its group's sets even when entries share a normal
form. After checking the terms and permissions, the kernel runs
[ledger.lyr](ledger.lyr) before the first row can be printed.

The replay reads three kinds of audit records in allocation order.

| Record | What it records |
| --- | --- |
| 102 | Start of a declaration or mutual group and its name |
| 103 | Direct reference to a published entry, including a selected proof |
| 104 | Application to a level, including a partial application |

A bodyless seal that the kernel checked supplies its own grant. A reference
to an earlier group contributes the two sets that have already passed this
check. A reference inside the current group adds nothing. All its members
share the same dependencies. For a level application the replay counts
arguments back to the seal and counts the leading level binders in its
signature. Only the complete application of an axiom schema counts.

A byte per arena slot marks each expected identity once. Before clearing
the marks, the kernel walks the checked entries (31), saved calls (32)
and the bodies and signatures of seals (67) in the group. A saved call
keeps even an argument that disappeared from the result, including an
earlier input in a prefix (92). For each named seal in these terms, the
marks must cover both sets of its defining group. For example, even if
both the log and the report omit a selected opaque proof, the argument
still requires the grants and schema applications of that proof.

A named seal ends the walk. The [anonymous order lemma](implicits.md)
can be shared across groups. Its proof and type count on their own.
The group that first needed it may also have used an unrelated axiom.
A shared normal value likewise carries no record of who else returned it.

At the next group or end of input, every reported grant and application
must consume its own mark exactly once. A missing, duplicate or unrelated
item gives E38 at the group's name. The [mutation tests](../../../tests/compiler/evidence/mutations.md#assumption-ledgers)
change lists and reference events after the first successful check.
Ordinary checking uses no trace or tables. Audits spend one 20-byte
record per event and can reach the existing E39 arena limit sooner.
Only audits with grants use another word per slot. It records the owner
of a named seal or links pending terms without recursion on their depth.
A composite term already visited in an earlier group can be skipped if
the current marks cover both sets of that group. Otherwise the walk
checks its parts again. The earlier group could have used other axioms.

This walk gives a lower bound on dependencies. It cannot recover a
reference that left no seal in the checked evidence. Name resolution,
proof selection and the choice of level arguments still come from the
elaborator. The driver also [compares the bytes of a saved report](modules.md#verify-a-saved-ledger)
against a fresh audit. A report alone cannot authorize another check.

## Code that both halves use

One fault here deceives both halves at once, so this is where a mistake costs most. It
is about 3,170 of the 4,780 lines that the kernel runs, without comments and blank
lines.
Normal forms of numbers and the orders of proofs have 980 of them,
[composition.lyr](composition.lyr) and [transport.lyr](transport.lyr) 420, and
[glue.lyr](glue.lyr) 320.
For each row a copy of the checker got the fault, and accepted the statement.

| Part | A fault | Both halves accept |
| --- | --- | --- |
| Records, [arena.lyr](arena.lyr) | `reject` does not store a mismatch | Anything |
| Numbers, [syntax.lyr](syntax.lyr) | `compare_nat` skips the high digits | `p 5000000001` from `p 4000000001` |
| | `fits_word` lets every number pass | `5000000000 : u32` |
| Levels, [terms.lyr](terms.lyr) | `below` lets a level be under itself | `type 0 : type 0` |
| Lines of types, terms.lyr | `carrier_at` always takes the start | An end of another type for a path |
| Conversion, [substitution.lyr](substitution.lyr) | Two calls always agree | `f 1 = f 2` |
| | Two points of a path always agree | A loop is its own reverse |
| | `same_sides` always agrees, for two [boxes](paths.md#composition) | `join p q = join p r` |
| | Two products always agree | `m * n = m * m` |
| | `same_input` skips the usage | An erased input for one that is used |
| Normal forms, [arithmetic.lyr](arithmetic.lyr) | `at_most` lets a smaller numeral pass | `5 ≤ 3` |
| | `recur` takes an unknown number for 0 | `twice n = 0` |
| [Index of products](monomials.lyr) | `pair_link` takes the left coefficient twice | `P + 3*P = 2*P` for the [784-term product](../../../tests/compiler/evidence/shared.lyr) |
| | `copies` checks only presence | `x*x*y + y = y*y*x + y` in [check_powers](../../../tests/compiler/evidence/shared.lyr) |
| | `build_sum` skips the last of two duplicates | The middle coefficient of `(a*a+2*a*b+b*b)^2` is 5 in [middle_coefficient](../../../tests/compiler/evidence/shared.lyr) |
| [Packed exponents](products.lyr) | Allow a carry at degree 16 or trust the slot alone | [Square rows](../../../tests/compiler/evidence/rows.lyr) compare a square with a rectangular product |
| Proofs of orders, arithmetic.lyr | `joint` forgets the right side of a proof | `a + c ≤ b` from `a ≤ b` and `c ≤ d` |
| | `area` forgets one half of its right side | `2 * a * b ≤ b * b` from `a ≤ b` |
| | `refuted` lets every order pass | A value of any type from `n ≤ 0` |
| | Two proofs always agree | `p 2 refl` from `p 1 refl` |
| [Transport](paths.md#transport), transport.lyr | `moved` takes every line for a constant one | A path from a type to itself changes no value |
| | `may_not_choose` lets every input pass | An erased input decides which of two values a program gives |
| [Glued types](paths.md#equal-types), [glue.lyr](glue.lyr) | `glued` takes the first side also where its face does not hold | An element of two equal types is one of every type between them |
| | `same_glued` always agrees | `ua f` and `ua h` are one path |
| | `same_element` skips the bases | `glue p = glue q` |
| | `same_element` skips the points | Two elements of a type are one because a map takes them to one |
| | `same_on` skips the second cell of a face | The same where they agree on the first cell |
| | `moved_glued` moves an element as if it were its base | A light that is switched on its way stays as it was |
| | `inverse_of` gives back its input for a line of types | One of two switches that are joined is lost |
| Ends of paths, [kernel_ends.lyr](kernel_ends.lyr) | `chosen` finds nothing else that a dimension moves | An erased input chooses which of two paths a value takes |
| [Rows](rows.md), [rows.lyr](rows.lyr) | `same_codomain` skips the row | A function that logs is a pure one |
| | `same_entry` skips what a failure carries | `fail u32` is `fail bool` |
| Pairs, kernel_calls.lyr | `same_components` skips the second ones | `(p.0, p.0) = p` |
| Projections, substitution.lyr | `project` takes the other component | `(1, 2).0 = 2` |
| Induction, [kernel_sums.lyr](kernel_sums.lyr) | A method gets its own claim | Any claim about the elements of a sum |
| Paths of sums, [higher.lyr](higher.lyr) | `path_goal` states the claim at the left end alone | Every point of the circle equals `base` |
| Positivity, kernel_sums.lyr | `misplaced` skips the inputs of functions | A sum of functions on itself, so a term without a value |
| Overloads, kernel.lyr | `distinct_heads` lets `u32` differ from `u32` | Two results for one input |

The [dimension terms](faces.md#terms-and-faces) of faces.lyr belong here too. They have
[tables and laws](../../../tests/compiler/faces/README.md) of their own. The normal forms
are compared with [exact arithmetic](../../../tests/compiler/evidence/README.md#numbers-of-the-kernel)
at drawn points.

[shared.lyr](../../../tests/compiler/evidence/shared.lyr) has sources that must fail for
the lines that no other test needs. A change of shared code adds one there, unless the
tables of [invalid evidence](../../../tests/compiler/evidence/mutations.md) or a
conformance case already notice the fault.

## Code of the kernel alone

The kernel checks the evidence in kernel.lyr, [kernel_paths.lyr](kernel_paths.lyr),
kernel_sums.lyr, [kernel_glue.lyr](kernel_glue.lyr), [kernel_uses.lyr](kernel_uses.lyr),
[kernel_calls.lyr](kernel_calls.lyr), [kernel_ends.lyr](kernel_ends.lyr),
arithmetic.lyr, rows.lyr and arena.lyr. The elaborator has the
same rules in code of its own. So a fault here lets damaged records pass, but no source.
The elaborator also calls `chooses` in kernel_uses.lyr with all of kernel_ends.lyr.
It also asks the kernel to check [bindings, visits, lookups and multipliers](#source-demand)
while it has the lexical scope and the source bytes.
Both halves use [function eta](#function-eta) and pair eta in kernel_calls.lyr.
Pair eta compares order-typed components by their order (70) only when the other term
is a neutral or elimination form, and conversion requires callers to establish that both
terms share one type (and rejects the null record 0). In the kernel, `derive_point`
rejects unreduced heads and endpoints and checks each stored endpoint against its
carrier before converting it, `derive_points` checks that the type line is constant on
its face before comparing points, `replay` checks the saved normal form and requires
the instantiated result type of the call to convert to the entry's claimed type before
comparing the opened body with the normal form, `verify_schema` checks level braces,
`verify_line` checks the equivalence's type against the universe, `verify_opened` checks
each constructor parameter domain and usage, `extend_binder` checks every function
binder's usage, `same_path` compares carriers before endpoints, and `kernel_ends.either`
refuses unreduced paths (`36` and `64`).
Only glued types need kernel_glue.lyr and glue.lyr. So a unit without `ua` that joins no
paths between types rests on neither.

The side of a [box of types](../../.x/spec/47-glued-types.md#boxes-of-types) has a line of
types, and the kernel asks for its ends alone. That such a line gives an equivalence is a
theorem about the five parts in glue.lyr. The kernel checks them in the
[evidence tests](../../../tests/compiler/evidence/glued.md#lines-of-types), written out for
a line that is assumed, and an assumption can stand for every line. So the reason rests on
a test and on what holds for all terms here: a substitution keeps a type and an equation.

| Functions | They ask |
| --- | --- |
| `prepare_evidence`, `check_fields` | Is each declaration, sum and call on the list, and does each field name a record below the end? |
| `verify_entry`, `verify_typed`, `verify_value` | Is the recorded type a type, and does the value have it? |
| `call_scope`, `verify_input`, [`replay`](kernel_calls.lyr) | Do function, argument and result of a call match in the scope of the call? |
| `derive_step` and the rules below it | Which type has the term? There is one rule for each kind of term. |
| `verify_side`, `verify_overlap`, `scope_on` | Is each side of a box a point of its type that starts at the base, and do two sides agree, on each cell and in its scope? |
| `verify_line` | Is the line of types at a side of a box given by its points, and does it lead from the base to the type of the side? |
| `verify_map`, `verify_equivalence`, `verify_uniqueness` | Is each side of a glued type an equivalence to its type, on each cell and in its scope? |
| `derive_element`, `verify_points`, `verify_point` | Has a glued element a base and one point for each side, which the map takes to the base, on each cell and in its scope? |
| `derive_unglued` | Is the type a glued one, and has the element that type? |
| `extend_scope`, `assumption`, `verify_cells` | Is each variable, level and dimension in scope, and each key there once? |
| `verify_chain`, `derive_step` | Has an opaque definition its type, and was it verified before the term that uses it? |
| `derive_number`, `derive_order` | Are all parts of a sum, a product and an order numbers? |
| `derive_bound`, `derive_joint`, `derive_scaled` | Does an order follow from the proof that it names, and are the parts of a proof proofs? |
| `asks`, `derive_codomain`, `step_spine` | Does a function type hold each row, with effects that exist alone and a type for each failure, and does no call have a result with a row? |
| `derive_refuted` | Can no number satisfy the order, and is the motive about its proof? |
| `derive_cases` | Do both methods inhabit the corresponding boolean fibers? |
| `derive_recursion` | Has an induction over nat a motive, two methods and a number of the right types? |
| `verify_scope`, `switch_scope` | Is this the scope that the enclosing binder set up? |
| `enter_levels` | Does the copy keep all locals in order before the inserted levels? |
| `verify_binding` | Does the cell extend the previous scope with the written name and the intended local? |
| `verify_written` | Does the key carry the quantity on this binder, resolved before the binder enters scope? |
| `fresh_key`, `assigned` | Does a renewed key keep its flags and take exactly the usage that the environment supplies? |
| `verify_argument`, `verify_call` | Did the binding or saved call keep the argument supplied by its caller? |
| `visit_children`, `visit_argument`, `require_visit` | Did synthesis reach the required children of this expression? |
| `verify_lookup` | Did a written name find the nearest spelling and an inserted variable its own key? |
| `verify_context` | Is the active multiplier still the one requested on entry? |
| `verify_scale` | Does the argument multiplier agree with the outer multiplier and the input key? |
| `verify_demand`, `verify_occurrence` | Do the marked locals and their individual uses agree with the binder usages, including the exception for order proofs? |
| `verify_usage` and the rules below it | Does a body use an erased input nowhere, and one with `@ 1` or `@ q` at most once and at that usage, as far as the [normal form](../../.x/spec/12-kernel.md#usage-in-a-normal-form) shows it? |
| `verify_sum`, `derive_induction` | Is the sum well formed without a usage at a parameter, and has an induction one motive for each sum and one method for each constructor? |

## Rechecking closed terms

The [kernel](kernel.lyr) can reuse the type of a closed term and the
judgment that a closed type is well formed. [The arena](arena.lyr)
keeps these answers in separate tables. Only permanent records with
an empty effective scope qualify. A scope can lose a newer binding
only when the kernel has verified that children precede parents.

The wide arena has 1,024 slots for derivations and 512 for formation.
Each table checks the full term address. A formation result, a permanent
type or a constant universe encoded by its level lasts for one recheck.
A scratch type lasts one round. A [value check](kernel.lyr) needs only its
verdict. If it uses over 1/32 of the remaining records, [replay](kernel_calls.lyr)
starts a fresh round before reusing them. All inputs predate the check.

On a formation miss, the kernel can use a derivation of `t : type k`
for the same closed t. Only the code `sort_code + k` establishes that
result directly. The kernel writes it after a successful derivation
with a constant level k below a billion. A miss or a record address
takes the ordinary formation path. In
[record case 47](tests/cases.records.lyr), the kernel has derived
`t : (bool, bool)` for a pair value. Using t as the domain of both
the function and its signature must still fail at `main`.

Each record occupies five words. Indexing by word address visits every
slot in each power-of-two table. Indexing by byte address reached only
one slot in four, even after multiplication by an odd number.

The [closed arrows in suite 35](../../../tests/compiler/evidence/rows.lyr)
start with `a0 := nat` and `a1 := bool`. Write `a[i]` for the type named
by index i. For i from 2 through n the test defines
`a[i] := a[max(0, i - lag)] -> a[i - 1]`. The identity on the last
type must check. Returning its input at the preceding type must fail
with E38 at x.

On a closed miss, `derive_closed`, `derive_step` and `derive_binder` use tail
calls. Only `closed_binder` waits for the domain's type. The empty scope and
the decision to save are implicit in this call and in `form_closed_arrow`.
Each [tail-calls](../../.x/spec/s0/nested-calls.md#loops) the body check.
Derivation also passes the domain's rank. Both paths check the binder even
on a repeated domain. Only closed results enter the cache.

At `83fc8c01c5`, n = 640 with lag 192 exhausted the arena during
derivation. With n = 1,024 and lag 80 it ran out during formation.
To distinguish the costs on smaller inputs, count the calls to
`derive_step` from `derive_closed` and to `verify_form_step` from
`verify_form_closed` on the positive row. At n = 512 and lag 192 the
first count fell from 57,665 to 512. At n = 768 and lag 80 the
second fell from 90,347 to 768 with word indexing in `108376971b`.

Reusing the derived universes brings the second count down to one.
The kernel checks the outer signature and already knows the sorts of
its domain and codomain. At n = 1,536 with lag 512 this also lets the
identity check where `108376971b` reported E39. The wrong return type
still gives E38 at x.

## Delayed unfolding

In `f a b c`, [check.lyr](check.lyr) checks each argument before the
next one. For nested lambdas, [calls.lyr](calls.lyr) can keep the head,
argument and next lambda in a prefix (92). [Implicit inference](implicits.lyr)
already has the explicit argument that follows the inferred levels and
values. The prefix can continue through the next written arguments,
but stops inside a new implicit lambda. The checker opens the body once with
all bindings, by key. The occurrence still names `f` and the type of this use.

Partial applications that escape get normal values. Function arguments, named
arguments, computed heads and choices of clauses stop the prefix.
Both neutral and [transparent calls](implicits.md#calls-of-transparent-functions)
can open just the next domain. The kernel still checks every argument.

An induction over [nested types](sums.md#nested-types) is a function of its methods too.
Each of them stays in the induction that comes out, so its call leaves no record (32) and
the kernel checks the method there, in the form that it has behind the functions of
nested_maps.lyr. A part of a method that this form no longer has was checked by the
elaborator alone. The calls inside a method keep records of their own.

A prefix can only head a call record (32). [Replay](kernel_calls.lyr)
reads the next lambda from the preceding record. It walks
the prefixes from the first argument on, checks each input against
its instantiated domain and substitutes one argument at a time. It
checks the final reduction by conversion, including a call whose
result the caller discards. [Suite 20](../../../tests/compiler/evidence/mutations.md)
changes individual arguments, the saved head and the result.

## Source demand

[uses.lyr](uses.lyr) marks byte two of a clause input entry (19)
before checking the body. The mark starts at 1 for a written usage
and 4 for an [unannotated input](#inferred-erasure). The fields hold
the key, domain and accumulated demand. The position word starts at
zero. A level needs no mark and a theorem outline has no body to check.

Before descending under a binder, [check.lyr](check.lyr) and
[signatures.lyr](signatures.lyr) give the kernel the old and new scope.
The new cell (18) must hold the binder name, the local entry and the
old scope. The key of that entry must carry the same name, also inside
a level. An unnamed arrow can leave the scope unchanged. An implicit
input that the clause leaves out takes the name of the signature.

A correct cell can still be lost on the way to the body. After reading
a module, the kernel takes over the lexer word at byte 16 until the
reporter needs it again. It starts at zero. Each binder checks the
previous scope, installs the new cell and checks it again on return
before restoring the old one. This includes dimensions and parameters
of constructors. Each declaration or group must finish at zero.
Synthesis, spending an inserted term and recording a lookup all check
the exact active scope. When a sum demands all parameters, it takes
one key at a time, moving both scopes down the chain together.

After that scope check, [spending an inserted normal form](uses.lyr)
stops at multiplier zero. No child can increase it or record a runtime
use. This avoids opening the same function type at every copy of a
[shared path endpoint](../../../.x/bench/conversion.md). Written terms
still need synthesis, and the kernel still checks the normal form.
See [scope cases 200 and 201](../../../tests/compiler/evidence/usages.md#active-scope-and-call-arguments).

A body with inserted levels gets a copy of the locals with those
levels at the end. The kernel walks the copy once, comparing the name
and local entry of every cell in order, including the end of the chain.
Without inserted levels the scope must be the original cell.

Reduction can hide a missing operand even from a correct lookup. On
entry to `synthesize` the kernel sets byte 3 of each required child
to one. On return it clears the current term's byte and checks that
each required child has cleared its own. Setting the byte afresh
prevents a previous visit or a reused record from satisfying the
check. This takes no new records. The check covers both operands of
`+`, `*`, an order, an equality and a type ascription, both components
of a pair underneath their labels, a labeled final component type,
the head of a call and the operand of a numeric or named projection.
A module qualifier has no value to project. A clause body, a whole
term checked against a signature and the body of a path line also
have to return through synthesis.

At a call, take the argument from the source before choosing how to
check it. This includes arguments that determine an implicit input and
the value under a named argument. An explicit level or dimension has
its own reader. At an implicit level the label distinguishes a level
from a type supplied past it, as in `id {u := 0}` and `id {a := nat}`.
The [mutation rows](../../../tests/compiler/evidence/usages.md#active-scope-and-call-arguments)
check this distinction, the exact scope and the copied chain.

At a name in `synthesize`, [the kernel](kernel_uses.lyr) checks the
local result before a miss can fall through to a global or the prelude.
It searches for the nearest binder by length and bytes, ignoring the
name hash. Each lexical cell (18) can cache one match from its tail in
its position word. The chain is fixed for the life of its body. A hit
still needs the right spelling, and the nearer binder takes precedence.
Inserted variables in `spend` use the exact key and skip this cache.

Each runtime lookup of a restricted local advances the mark from 1 (none)
to 2 (one) to 3 (two or more). This works for names in the source and
keys in inserted arguments. It happens before either the count or the
record is written. A lookup in an erased position or of an order proof
leaves the mark alone.

The active multiplier lives at byte 56. Each push keeps both the old
and the requested multiplier on the call stack. Before restoring the
old one, the kernel checks the register against the request. A wrong
restore is visible on return from the enclosing context. A declaration
or group must finish at multiplier one.

An inline clause starts its own inputs at one. The elaborator saves the
enclosing factor on the call stack and in the fresh binder key's empty
position word, plus one to distinguish erasure from an empty word.
A lookup folds the saved factors up to its own entry in the verified
scope. The count, lookup mark and occurrence all use that product.
On return the checker verifies the inner context and the saved word,
clears the word and restores the caller's factor. Which clause boundaries
a capture crosses remains a calculation of the elaborator. The kernel
checks the records and normal form as before.

For a call with a known input, `uses.multiplier` asks the kernel to
check the product immediately. The kernel uses its normal form rule
with the outer multiplier and the input usage. A zero outer multiplier
or an inferred zero gives zero. Waiting until preparation would miss
a wrong zero because it suppresses the lookup mark and the record.

A runtime use of a restricted input, written or inserted, leaves one
record (93) with the local entry, the resolved key and the multiplier.
The local's position word points to that record. An erased position,
an unrestricted input and a proof of an order need no record. Each
record takes 20 bytes in the existing arena. The limit remains E39.

[Preparation](kernel.lyr) visits both ends of each link. The number of
runtime lookups of a restricted input must agree with the number of
records. It needs exactly one record if its usage is one or a parameter,
and none for zero or an order proof. [The kernel](kernel_uses.lyr)
checks the forward link against the arena bounds, tag and owner.
Every occurrence must point back to an older marked entry that links
to it, with the same key and demand. Two records cannot both be the
one a local links to. This checks multiplicity in one pass without
extra kernel rounds or a separate table.

With just the call to `terms.honoured` replaced by `true`, the kernel
still refuses an input `x @ 1` in `0`, `x + x` or `x * 0 + x * 0`, and
an input `x @ 0` in `x * 0`. The
[mutation rows](../../../tests/compiler/evidence/usages.md#source-counts)
also check a signature and a symbolic multiplier. To isolate a counting
fault, let the last arm of `demand` store m in place of 2. Both `x + x`
and `x * 0 + x * 0` then leave a count of one for `x @ 1`. The two
[occurrences](../../../tests/compiler/evidence/usages.md#individual-uses)
still expose the duplicate.

Two faults can hide a use even from the records. In separate builds,
drop both `uses.demand` and `uses.occurrence` in `synthesize`, or replace
`m * first b usage` in `scaled` with zero. With the first fault the
lookup mark still rejects `let main := | (x @ 0 : nat) -> x * 0`.
With the second, `verify_scale` rejects the same clause with body
`(| (v @ 1 : nat) -> v * 0) x`. Both give E38 at byte zero.

## Written quantities

In `| (x @ 0 : nat) -> x * 0`, losing the annotation would let the
elaborator count x as unrestricted. The count would then agree with
the key and the normal form would be zero.

Before extending the scope in `bound`, the kernel reads the input of
each typed clause and function type again. Only an annotation (33)
permits a usage on the key. The numeral after `@` must be the same
record. Even `@ 0` has a record, since a null field means unrestricted.
For a name, the nearest matching local must have type `usage` and its
value must be the key in the annotation's place. The lookup compares
source bytes, so it also works after resolution overwrote the hash.
This [check](../../../tests/compiler/evidence/usages.md#written-quantities)
needs no new records. A pair type keeps a label in that field instead.
An untyped input inherits its usage from the signature. For a declared
function, `verify_value` compares the resulting type with that signature
by conversion, which includes the input usages.

## Argument bindings

Suppose f takes a usage p and then an input at p. In `f q x`, a
lookup of p can return zero because the cell for p already holds zero
in place of q. Compare the cell with the caller's inputs before using
it. The check reads the stored fields and needs no new records.

For an argument binding (25), [`verify_argument`](kernel_calls.lyr)
requires the key of the original binder, the argument itself and the
previous environment. A single substitution starts with an empty tail.
This check also covers the kernel's pending arguments on a neutral
call, the bindings collected for a delayed call and the final binding
when replay opens a prefix. For a saved call (32), `verify_call`
requires the original head, including any prefix, and the argument.
The result slot must still be empty. [Replay](#delayed-unfolding)
checks the attached evidence later.

Opening `nat` or `usage` needs no binding, even in a full arena.
Inside a substitution a [function or pair](terms.lyr) of primitive
types with an empty usage or final label slot needs no fresh key.
In `forall (v @ p : nat) -> nat`, p still needs substitution. See the
[controls and mutations](../../../tests/compiler/evidence/usages.md#argument-bindings).

## Renaming under a binder

Suppose f takes a number, a usage p and an input at p. Opening the
type at the number gives p a fresh key. If the old p maps to zero,
every later lookup can agree on zero and let `f 1 q x` erase x.

Before substituting in the body, [`verify_parameter`](kernel_calls.lyr)
requires the fresh key itself. For a level it requires a level record
with that key, offset zero and an empty last field. This also checks
the value returned directly when the body is the old variable. When
the body needs a binding, [`bind_argument`](#argument-bindings) checks
the old key, the verified value and the previous environment. The
[scopes probe](../../../tests/compiler/evidence/usages.md#renaming-under-a-binder)
checks the result and the space needed to open the type.

A substitution can make an order out of a type parameter, as `is_prop (m ≤ n)` does for
`is_prop a = ∀ (x y : a) -> x = y`. A name whose domain is written as an order stands in
a [record that states it](numbers.md), which is what makes two proofs of one order equal.
So [`named_input`](kernel_calls.lyr) puts the fresh key into such a record if the domain
becomes an order here. The record is right for any order, since the key has it as its type.
A domain that was an order before already has these records in its body.

## Comparing two binders

The names p and q in `forall (p : usage) (v @ p : nat) -> nat` and
`forall (q : usage) (w @ q : nat) -> nat` stand for the same input.
Replacing both by an outer r would make either type agree with one
that uses r regardless of its first input.

[`same_input`](substitution.lyr) checks the domains, usages and braces
first. If both bodies are their own input, opening them would give
the same variable. When both are primitive types (`nat`, `usage`, `u32`,
`bool`), their tags decide equality. Neither case needs a key or bindings.

For matching binders, `convertible` tail-calls [`direct_binder`](kernel_calls.lyr).
With older domains, the stack check and `same_input` suffice for matching
primitives, equal [constant universes](terms.lyr), two [copies](arena.lyr)
of the respective domains or a shared result. In an ordered graph each
copy must precede its key and a shared result must precede both keys.
Under renamings, `compare_open` opens schemas and uses both environments.

In the [closed arrows](#rechecking-closed-terms) with n = 1,024 and
lag 2, comparing the last two types reaches `nat -> bool` and `bool`
through 511 pairs of domains. Keeping the general conversion frame as well
ran out of stack before reporting the mismatch at x.

With lag 2, each step into both inputs subtracts two from both indices.
At n = 2,048 the wrong result reaches E38 after 1,023 steps.
At n = 2,304 it reaches E38 after 1,151 steps where `0e8a98a78d` reported E39.
Both identities check. The [level replay](../../../tests/compiler/levels/README.md#controls)
also tests the reserve with two separately built but equal types.

When opening both bodies, the checker saves the arena cursor before
requesting a key. As in [function eta](#function-eta), the first new
record must be a variable. [`bind_both`](kernel_calls.lyr) checks the
common parameter against that address and the first domain. It checks
each binding against its own original key, that parameter and its own
outer environment before either body opens. See the
[comparison probes](../../../tests/compiler/evidence/usages.md#comparing-two-binders).

When both bodies are function types, [`compare_open`](substitution.lyr)
passes the two environments to the next binder, as it does for two
lambdas. In the example above, the check of v and w looks up p and q
in their own environments. It can compare the two uses without copying
the rest of either type. Each step still spends one level of recursion.
If the forms differ, the checker opens both terms before comparing them.
See the [space checks](../../../tests/compiler/evidence/usages.md#nested-function-types).

For two [pair types](pairs.md), the same step carries both environments
to the next component. In `(a : type 0, x : a, y : a)` each occurrence
of a refers to the first field. The names x and y still have to match
the other type exactly. The key for x holds the final label y where a
function key would hold a usage. [`same_input`](substitution.lyr) compares
both names as written, before any shortcut for equal bodies. This applies
at the outer pair and [under a binder](../../../tests/compiler/evidence/usages.md#nested-pair-types).

## Function eta

Agreement at zero does not make `| x -> f 0` equal to f. The
[rule](../../.x/spec/12-kernel.md#eta-for-functions) compares the two
at an input that neither could have named. In `| x -> f x`, if f and
x are distinct variables and x is an ordinary input, opening both
sides would give the same application. That case needs no new records.

Otherwise [`same_at_input`](kernel_calls.lyr) saves the arena cursor
before asking for a fresh key. The record at that address must be a
variable. The call must apply the original function to that variable
or its level wrapper. The binding must map the clause's key to the
same argument and have no tail. Checking only that both sides use the
same argument would allow both to use an older variable. See the
[controls and mutations](../../../tests/compiler/evidence/usages.md#function-eta).

## Symbolic substitution

Suppose f has type `forall (p : usage) (v @ p : nat) -> nat`.
Applying f to q gives v the usage q. A copy with `@ 0` would let
`f q x` take an erased x. Even a count of the normal body can agree
with this mistake if it opens the same function type.

When `substitution.rebind` renews a key, `kernel_uses.fresh_key`
checks the stored usage. A numeral or an absent usage must stay
unchanged. For a name, `assigned` reads the environment independently
of [the lookup used by substitution](faces.lyr). The first cell (25)
with the same key supplies the replacement. Use that value directly.
For example, in a simultaneous substitution of r for q and p for r,
q becomes r. A call (32) binds only its lambda's key to its argument.
Its last field belongs to the call evidence. An unbound name keeps
its key. No name may become a null usage.

This second lookup needs no new records. See the
[controls and mutations](../../../tests/compiler/evidence/usages.md#symbolic-substitution).

## Inferred erasure

In `| (v : nat) -> v * 0`, the body computes to zero. A call still
demands its argument. A wrong inferred zero on v would let an erased
argument through, leaving no lookup or occurrence to check at the call.

An unannotated clause input needs just two states. Its first lookup
at a nonzero multiplier changes 4 to 5 before the count is updated.
This includes a key in an inserted argument. A path can demand an
endpoint without looking it up in the body. If the kernel finds such
a use in `chooses`, it counts as demand too. Neither case adds a record.

During preparation, 4 requires a zero count and 5 a nonzero count.
Only 4 permits an inferred zero on the key. The converse would reject
an unused input that the other arm of an overload needs. A shared
argument is checked against the left arm, so the flags of both input
keys must agree. Check this at the call, even if selection consumes
the overload, and again when replaying a declaration.

Partial application can replace a checked key with a fresh one.
Substitution and induction both use [`fresh_key`](#symbolic-substitution).
Induction supplies an empty environment. In both cases the flags for
braces and inferred erasure must match the original byte.
See the [controls and mutations](../../../tests/compiler/evidence/usages.md#inferred-erasure).

## What the kernel cannot see

A fault in one of these points checks another statement than the written one, or accepts
a unit that should fail.

- **Reading.** If the parser takes a number or a name for another one, the records state
  something else, and that is checked. The same holds for what the source leaves out:
  levels, implicit arguments and the arm of an overload.
- **Usage.** The kernel checks [written quantities](#written-quantities)
  at binding time and [symbolic substitution](#symbolic-substitution)
  on renewal. It checks [argument bindings](#argument-bindings) against
  their callers and [renaming](#renaming-under-a-binder) in
  `substitution.rebind`. It checks the fresh input for both
  [binder comparison](#comparing-two-binders) and [function eta](#function-eta).
  It still trusts the parser's grouping, the choice of binder, domain
  and argument, the supply of fresh keys elsewhere and the arena cursor.
  It checks when a source key may carry an inferred zero.
  It does not require every eligible input to have one. Both name
  searches rely on positions, lengths and `same_bytes`.
  The [visit checks](#source-demand) cover
  selected edges. They still trust the choice of a module qualifier,
  the original chain of inserted levels and the readers of levels and
  dimensions. A skipped subtree elsewhere or a temporary multiplier
  change undone before return can escape detection if computation
  also hides the use in the
  [normal form](../../.x/spec/12-kernel.md#usage-in-a-normal-form).
- **Completeness.** The kernel checks the declarations and calls that it finds among the
  records. `read_unit`, `check_unit` and [`finish`](calls.lyr) have to hand
  over all of them. A delayed call records the prefix arguments and one final
  result. The kernel reconstructs the intermediate calls in scratch space.
- **Names.** The elaborator checks duplicate declarations and resolves
  global and prelude names after the local search. A unit can declare
  a name of the prelude such as `nat` itself.
- **The dialect.** [dialect.lyr](dialect.lyr) decides whether a source comes here at
  all. The answer `S` means that it does not, and says nothing about proofs.
- **The printed type.** [display.lyr](display.lyr) cuts large types with `...`, and
  nobody reads the text back.

## What else has to hold

- **The rules.** The calculus of chapters 9 to 12, as the kernel has it, has no proof of
  consistency yet.
- **The compiler.** [C0](../../bootstrap/c0/) and its lowerer turn the checker into the
  program that runs. They come from the pinned boot image, and nobody compares the
  machine code with the source.
- **The process.** `alloc` gives zeros, an access outside of a buffer ends the process,
  and a `u32` wraps around. Running out of depth or records gives E39, and running out
  of instructions ends the process. None of them accepts anything.
- **The caller.** It passes on all bytes of the file and waits for the exit status.
- **The filter for [requests](requests.md).** It has the kernel check new records alone.
  So nothing but the kernel may write into the older ones, which are in an arena of their
  own. The kernel sees each theorem before its proof leaves both arenas.
- **The system and the hardware** below them.

The kernel is a second look and no second checker. It runs in the same process on the
same records, and the elaborator wrote the register that says where they end.
