# Proofs

Proofs that a program can pass on as values. The files about paths, propositions,
sets, subsets, resizing, unions, fixed points, quotients and natural numbers
are modules for the [dependent checker](../../compiler/dependent/modules.md).
A proof imports them by name:

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)
let env.core.universe.(type)
let env.std.proof.set.(nat_set)
let env.std.proof.subset.(member, same, subset)

let roots : nat -> subset nat :=
  | m x -> (x * x = m, nat_set (x * x) m)

let three : member (roots 9) := (3, refl)

let only_once : ∀ (x : member (roots 9)) -> x.0 = 3 -> x = three :=
  | x p -> same (roots 9) x three p
```

The files about machine words still share a unit with the laws of natural numbers.
[Join them](#laws-of-machine-words) before checking a program that uses them.

## Proofs about paths

[path.lyr](path.lyr) holds the first proofs about [paths](../../compiler/dependent/paths.md).
Each one is an ordinary function over `elim`, so the kernel has no rule for it.

| Name | Input | Result |
| --- | --- | --- |
| `transport h x` | `h : a = b` between types, `x : a` | `b` |
| `symm h` | `h : x = y` | `y = x` |
| `trans h k` | `h : x = y`, `k : y = z` | `x = z` |
| `cong f h` | `h : x = y` | `f x = f y` |
| `start x` | a term `x` | `x = x`, the start of a chain |
| `to z k` | `k : y = z`, then `h : x = y` | `x = z`, one more stage |

`transport (cong f h) w` takes a value `w` of `f x` to `f y`, so a proof
about two numbers changes the type of a value that they index. The
[example](../../../tests/dependent/path/carry.lyr) reads a reply to one
version of a protocol as a reply to another.

Along `refl` each function reduces to its input. A path is used once and
stays at run time unless it reduces, so an `@ 0` path cannot be an input
of `transport` (E49). A bare `refl` gives no path type to an argument.
Name it first, as in `let same : bool = bool := refl`.

## Propositions

[prop.lyr](prop.lyr) has the first levels of homotopy, for the types of every universe.
Nothing here is a new rule. The definitions are those of
[chapter 48](../../.x/spec/48-mathematical-foundations.md).

| Name | Meaning |
| --- | --- |
| `is_contr a` | One element, and a path from it to each other one |
| `is_prop a` | A path between any two elements |
| `is_set a` | Any two paths between the same elements are equal |
| `hprop u` | A type of the level `u` with a proof that it is a proposition, as `(carrier, unique)` |

| Law | What it gives |
| --- | --- |
| `of_contr c`, `set_of_prop h` | `is_prop a` from `is_contr a`, and `is_set a` from `is_prop a` |
| `unique a` | `is_prop a` is itself a proposition |
| `functions k`, `pairs h k` | Functions into propositions, and pairs of them, are propositions |
| `over k p s t` | A path over `p` from `s` to `t` in a family of propositions witnessed by `k` |
| `equal_types h k f g`, `equal p q f g` | Two propositions are equal if each one follows from the other one |
| `by_constant x k same` | All paths from `x` are equal if a function `k` on them is constant |

The module [registers](../../compiler/dependent/implicits.md#registered-evidence)
`prop_unique` for `is_prop (is_prop a)` and `prop_set` for `is_set a`
given `is_prop a`. The [library test](../../../tests/dependent/library/registered.lyr)
checks the inferred proofs against `unique a` and `set_of_prop h`.

`equal_types` is a path made by [`ua`](../../compiler/dependent/paths.md#equal-types), so a
transport along it applies the map. The laws that give a path between two paths are
opaque. No program computes with one, and a statement that uses it stays small.

## Equivalences

For a map `f : a -> b`, [equivalence.lyr](equivalence.lyr) defines
`fiber f y` as a preimage `x` together with a path `y = f x`.
The proof `h : is_equiv f` contracts each fiber to one such pair.
The center gives `inverse f h y` and its `right` law. Projecting the
contraction at `(x, refl)` gives the `left` law at `x`. The path
`unique f h k` identifies any two proofs for the same map.

The types can lie in different universes. When they share a level,
`equal_types f h` gives a path between them by univalence.
[Exchanging the factors of a pair](../../../tests/dependent/library/swap.lyr)
works for arbitrary types and transport along its path swaps the entries.

[Equivalence induction](univalence.lyr) fixes the source `a`. A point
of `space a` packages a target at the same level, a map to that target
and a proof that it is an equivalence. The path of types from univalence
carries each input to its image, so both the target and map can vary
along the path. Uniqueness of the proof fills the remaining component.

The resulting space contracts to `base a`, the identity equivalence.
To prove a family `p` there, `induction a p` needs only a proof at
`base a`. This gives `reverse` and `compose`. The
[client](../../../tests/dependent/library/composition.lyr) uses the same
principle to show that an equivalence induces an equivalence on paths.

## Families of sets

[families.lyr](families.lyr) works with a family `b : a -> type v` over
`a : type u`. If each `b x` is a set, `functions_set b` shows that the
dependent functions form a set. The index type can be arbitrary. If it
too is a set, `pairs_set b` shows that the dependent pairs
`total b = (x : a, b x)` form a set.

[functions.lyr](functions.lyr) exports `functions_set` on its own.
Use this import for proofs about maps that do not need dependent pairs.
It keeps the pair proofs out of large type ledgers such as the one for
[addition on differences](../../../tests/dependent/library/differences.lyr).

For `s t : total b`, `unpack b s t` turns a path into `components b s t`.
The first component is a path between the indices. The second compares
the values after transporting the first value to the second fiber.
`pack b s t` builds a path from these components by path induction.
The [slot example](../../../tests/dependent/library/families.lyr) uses both
operations. [Equal indices alone](../../../tests/dependent/library/unequal_pair.lyr)
leave the second equation to prove.

## Homotopy levels

[levels.lyr](levels.lyr) counts from contractible types at zero.
The argument `u` of `at_level u n a` is the universe of `a`.
The natural number `n` counts steps up the homotopy hierarchy.
At each step, every path type must satisfy the previous level.

The paths `proposition_level a` and `set_level a` identify levels one
and two with `is_prop a` and `is_set a`. Level three is `is_groupoid a`.
The law `mere` shows that each level is itself a property of a type.
Use `raise` to pass from a level to its successor. For example,
[the Booleans](../../../tests/dependent/library/groupoid.lyr) form a set
and hence a groupoid. The same sethood proof cannot establish
[level one](../../../tests/dependent/library/not_proposition.lyr).

## Sets

[set.lyr](set.lyr) proves that a type is a set if its equality can be decided. `decision a`
is `yes` with a proof of `a` or `no` with a proof that there is none. `decides a` decides
`x = y` for all elements, and `of_decision` turns that into `is_set a`. `nat_decided` and
`nat_set` are both for the natural numbers. For booleans use `bool_decided` and
`bool_set`. A finite enumeration can use `by_codes code read back`, where
`back x` proves `read (code x) = x`. The [three-way
comparison](../../../tests/dependent/library/enum.lyr) needs one case per
constructor instead of a separate proof for every pair of constructors.

[decision.lyr](decision.lyr) proves that any two decisions of a proposition
agree. In particular, `decision_prop (bool_set x y)` applies to decisions of
`x = y`. The [example](../../../tests/dependent/library/decide.lyr) compares
two negative answers and recovers a boolean equality from its double negation
with `by_decision`.

`stable a` means that double negation implies `a`. A decision gives stability.
Conversely, `by_stability` takes stability for every proposition of a level
and decides each of them. It uses stability on `decision a` itself. Refuting
both possible answers leads to a contradiction by `irrefutable`.

## Mere existence and choice

[truncation.lyr](truncation.lyr) gives a proposition `exists a` at the level
of `a`. An element `x : a` gives `hide a x : (exists a).carrier`. The path
constructor identifies all such witnesses. For a proposition `p`, the
eliminator `into a p f` takes a hidden witness to a proof of `p.carrier`.
The law `into_hide` computes on `hide a x` by returning `f x`. A function
`a -> b` lifts by `map a b` to a function between the two truncations.
[Trying to return an arbitrary natural](../../../tests/dependent/library/extract.lyr)
fails at the path case because two naturals can differ.

[choice.lyr](choice.lyr) states `set_choice u v` for a family of sets at
level `v` indexed by a set at level `u`. Given mere existence in each
fiber, the hypothesis yields mere existence of a choice function.
If each fiber is a proposition, `unique_choice` constructs the function
without this hypothesis.

For finitely many inputs, [finite.lyr](finite.lyr) proves choice by
induction on their number. `indices 0` is empty. `zero n` and
`successor n` give the first and remaining positions of `indices (n + 1)`.
Use `cases head n tail` to read either part. The theorem `choose v n`
combines mere inhabitants of a family of types at level `v` into a mere
inhabitant of the dependent function type.

`by_indices` transfers the result to a type with an encoding into the
positions and a decoding that recovers each input. The
[boolean example](../../../tests/dependent/library/finite_choice.lyr)
chooses a number and a boolean. Both positions of a number table compute
under truncation. [One position](../../../tests/dependent/library/missing_index.lyr)
cannot recover both booleans.

For a map `f` between sets at one level, `onto h f` says that every fiber
is merely inhabited. Here `h` proves that the target is a set. A
`section f` consists of a right inverse and its law. With set choice,
`split` proves that a section merely exists. The
[example](../../../tests/dependent/library/choice.lyr) applies it to the
predecessor on naturals and checks that unique choice computes.

[Diaconescu's argument](diaconescu.lyr) gives
`by_choice u : set_choice (u + 1) u -> excluded_middle u`.
For a proposition p, take two subsets of a two-point set. Each contains
one point unconditionally and the other if p holds. A selector picks
the same point from both exactly when p holds. Equality of the points
is decidable, and the decision of p is itself a proposition, so mere
existence of the selector suffices. The index of inhabited subsets
[lives one level higher](../../../tests/dependent/library/small_choice.lyr).
A [client](../../../tests/dependent/library/diaconescu.lyr) uses this
decision to resize propositions into any universe.

With a preimage at each input, `section_of f` collects the inverse and
its law. For an injection into a set, [bijection.lyr](bijection.lyr)
proves that the type of preimages is a proposition. Thus `inverse` takes
mere surjectivity to an actual section by unique choice. The law `left`
shows that this section is also a left inverse.

Use `equal_types` to turn an injection with a section into a path of types.
In the [boolean example](../../../tests/dependent/library/bijection.lyr),
transport along this path flips the bit. A
[constant map](../../../tests/dependent/library/collision.lyr) fails the
injectivity obligation.

The library contains no choice axiom. The
[audit fixture](../../../tests/dependent/library/admit_choice.lyr) declares
one at levels zero and zero. Checking it without admission gives E69.
Run the following from the repository root to see `root.ac` in the
dependencies of `root.consequence`.

```sh
lyr check --dependent --allow-axioms root.ac tests/dependent/library/admit_choice.lyr
```

## Maps out of a surjection

For a surjection `f : a -> b`, the law `cancel` in [choice.lyr](choice.lyr)
shows that two functions from `b` into a set agree if they agree after
composition with `f`. The [quotient projection](../../../tests/dependent/library/representatives.lyr)
is surjective by induction, so this also gives extensionality on classes.

[descent.lyr](descent.lyr) constructs the function on `b`. For `g : a -> c`,
`respects f g` says that equal images under `f` give equal values of `g`.
Given this proof and sethood of `c`, `descend` defines a map on `b` and
`computes` identifies its value at `f x` with `g x`. See the
[key calculation](../../../tests/dependent/library/descent.lyr)
and the [rejected data projection](../../../tests/dependent/library/not_constant.lyr).

The construction uses `extend` on each fiber. A constant function on a
merely inhabited type has a unique value together with equations at every
input. This pair is a proposition, so truncation can eliminate into it
without choosing a representative.

## Subsets

[subset.lyr](subset.lyr) describes a subset by a proposition for each element.

| Name | Meaning |
| --- | --- |
| `subset a` | `a -> hprop u`, for a type `a` of the level `u` |
| `member s` | An element with the proof that it is in `s` |
| `within s t` | Every element of `s` is in `t` |
| `same s x y p` | Two members are equal if their elements are, whatever their proofs are |
| `member_set s h` | Members of a subset of a set form a set |
| `equal s t f g` | Two subsets are equal if each one lies in the other one |

`same` gives a path. `refl` does not prove the equation, since the proofs of a proposition
do not convert. [The programs](../../../tests/dependent/library/transcript.txt) have both.

## Resizing, unions and fixed points

[resize.lyr](resize.lyr) defines `resizing u v`. Given a proposition `p` of level
`u`, a witness `r` supplies a proposition `(r p).small` of level `v` and two maps
`down` and `up`. The laws `round_trip` and `round_trip_small` prove that each
composite returns its input. The types need not convert. The
[example](../../../tests/dependent/library/resized.lyr) gets its witness from
`resized u v decide`, where `decide` supplies excluded middle at level `u`.
The library assumes neither excluded middle nor resizing.

[union.lyr](union.lyr) hides the choice of a witness by propositional truncation.
The [square roots example](../../../tests/dependent/library/unions.lyr) uses
both ways of forming a union of subsets of `a : type u`.

| Family | Union | Contains each part | Lies inside any upper bound |
| --- | --- | --- | --- |
| `f : i -> subset a` with `i : type u` | `indexed i f` | `include_index` | `indexed_least` |
| `ss : subset (subset a)` | `union r ss` | `include_subset` | `union_least` |

In the second row, `membership ss x` lives one level higher. Apply
`r : resizing (u + 1) u` to it for the maps between this proposition and
membership in the small union.
[Dropping the witness](../../../tests/dependent/library/unbounded.lyr)
gives E38.

[image.lyr](image.lyr) uses the same [truncation](truncation.lyr) as
`indexed` to form the direct image of a subset. For `f : a -> b` at one
level, `image f s y` says that some `x` in `s` maps to `y`. Use
`include_image` to supply a witness. The inverse image `inverse f t`
tests membership in `t` after applying `f`.

`image_least` takes a proof that `s` lies in `inverse f t` to one that
`image f s` lies in `t`. The converse is `image_bound`. Together they
give `image_indexed`, which says that taking a direct image commutes with
forming an indexed union. The [example](../../../tests/dependent/library/images.lyr)
squares a family of sets of roots and checks that the bound returns the
original equation on a witness.

[fixed.lyr](fixed.lyr) uses the same resizing hypothesis to form `least r f`,
the intersection of all subsets `s` with `within (f s) s`. The proof
`leastness` puts the intersection inside each such subset. When `f` is
monotone, `closed` puts its image inside it. The image is then closed too,
so `fixed_of_least` gives the reverse inclusion and proves equality.
Use `fixed r f mono` for the resulting fixed point law.
A [constant map](../../../tests/dependent/library/fixed.lyr) preserves inclusions
by returning its input proof. The
[same argument for any map](../../../tests/dependent/library/not_fixed.lyr)
fails with E37.

Both constructions use `preserves_inclusion f` from [subset.lyr](subset.lyr).
The existing name `fixed.monotone f` denotes this same proposition.

[coinduction.lyr](coinduction.lyr) forms `greatest r f` by taking the union
of the subsets `s` with `within s (f s)`. The witness names a subset, so
membership is truncated and resized. Use `coinduct` to put such a subset
inside the union. If `f` preserves inclusions, `unfold` proves the union
itself satisfies this condition and `coinduction.fixed` gives the equation.

For [two streams](../../../tests/dependent/library/streams.lyr), one step
compares their current bits and advances the position. A proof of agreement
at every position gives membership at zero. Conversely, unfolding from zero
gives agreement at every position and hence equality of streams. Since
streams form a set, their equality is a proposition. `characterize` uses
propositional extensionality to identify it with membership at zero. A
[candidate containing only zero](../../../tests/dependent/library/not_invariant.lyr)
fails the successor condition.

## Power sets

[power.lyr](power.lyr) proves `propositions u`, that the propositions
`hprop u` form a set. Each path between propositions gives two implications.
Their values are unique, so turning the implications back into a path
gives the constant operation on paths required by `by_constant`.

For any type `a`, `subsets a` proves that `subset a` is a set one level
higher. The law `inclusion s t` says that `within s t` is a proposition.
Given `h : is_set a`, the singleton `singleton h x` contains `x`, and
`injective h` recovers equality of elements from equality of singletons.
The [example](../../../tests/dependent/library/power.lyr) applies this twice,
first to sets of numbers and then to numbers. A [different
singleton](../../../tests/dependent/library/unequal_subsets.lyr) fails the
membership check.

## Diagonal arguments

For `rows : a -> a -> b`, [diagonal.lyr](diagonal.lyr) calls a function
`g : a -> b` represented if some row agrees with it at every input.
`covers rows` asks only for mere existence of such an index for each `g`.

Take any `f : b -> b`. At an index `x` representing the diagonal
`y ↦ f (rows y y)`, the value `rows x x` is a fixed point of `f`.
`lawvere` therefore sends coverage to mere existence of a fixed point.
`misses` rules out coverage if `f` has none. In particular, `cantor`
uses negation on propositions. The [client](../../../tests/dependent/library/cantor.lyr)
rules out a surjection onto the power set and an enumeration of all
Boolean sequences, even when the indices are hidden by truncation.

## Set quotients

[quotient.lyr](quotient.lyr) groups elements of `a : type u` by a relation
`r : a -> a -> type u`. For example, two entries with the same key can represent
the same class even when their values differ. A function on classes may read
the key. To read the value it would have to prove that equal keys imply equal
values. See [the key](../../../tests/dependent/library/classes.lyr) and
[the rejected projection](../../../tests/dependent/library/distinguished.lyr).

| Name in `env.std.proof.quotient` | Result |
| --- | --- |
| `quotient a r` | The type of classes in `type u` |
| `mk a r x` | The class of `x` |
| `sound a r x y w` | A path from the class of `x` to that of `y`, given `w : r x y` |
| `quotient_is_set a r` | Any two paths between the same classes are equal |
| `lift a r b h f respects` | A map from the quotient into `b`, given `h : is_set b` and a proof that `f` takes related elements to equal values |
| `lift_mk a r b h f respects x` | The lifted map on `mk a r x` computes to `f x` by `refl` |
| `induction a r p h f` | A proof of `p z` for every class, given that each `p z` is a proposition and `f` proves it on representatives |
| `ext a r b h f g` | Two maps into a set are equal if they agree on representatives |

For example, writing back a key with a zero value restores the original
class. [The proof](../../../tests/dependent/library/classes.lyr) applies
`induction` to the equation for an arbitrary class. On a representative it
computes to the path given by `sound`. The same file uses `ext` to show
that reading the key is the unique map with its values on representatives.

The target can live at [another level](../../../tests/dependent/library/large_classes.lyr).
The [circle construction](../../compiler/dependent/cubical.md#quotients) makes
the quotient a set using sums with paths. It needs no new kernel rule.
The relation need not be an equivalence, so a path between classes gives
no general way to recover a witness of `r`.

[propositions.lyr](propositions.lyr) proves `proposition_set u`, the
sethood of `hprop u`. This allows lifting a predicate without importing
the subset library. The same theorem remains available as
`power.propositions u`.

For a proposition-valued equivalence relation the converse holds.
In [effective.lyr](effective.lyr), `equivalence r` packages propositionality,
reflexivity, symmetry and transitivity. Given these laws `w`, the function
`reflect r w x y` takes a path between the classes back to a proof of `r x y`.
It lifts the predicate `r x` to classes and transports reflexivity along the
path. The theorem `effective r w x y` identifies the two propositions as types.
See [repacking by weight](../../../tests/dependent/library/effective.lyr)
and [why order fails](../../../tests/dependent/library/asymmetric.lyr).

[binary.lyr](binary.lyr) lifts an operation to two quotients with
`lift_two`. The operation must respect each relation in its own argument.
The first quotient maps into a set of functions on the second quotient,
so the two inputs and the result can have independent universe levels.
With `ext_two`, operations that agree on all pairs of representatives
are equal. See [addition of balances](../../../tests/dependent/library/differences.lyr)
and [why a credit alone fails](../../../tests/dependent/library/bad_difference.lyr).

## Pushouts

[pushout.lyr](pushout.lyr) joins two types along a span
`f : c -> a` and `g : c -> b`. The three types can have different levels.
The maps `in_left f g` and `in_right f g` put the two pieces into
`pushout f g`. For each `x : c`, `seam f g x` connects the images of
`f x` and `g x`. The pushout keeps the path for each index.

Use `induction` for a family over the pushout. For a fixed target,
`descend` takes a map on each piece and a path between their values for
each index. On a seam it follows the supplied path. For any map `h`,
`rebuild` uses its restrictions to the two pieces and its action on
the seams. The law `eta` recovers `h`, even for a target such as
`type 0`. For a set target, `ext` proves uniqueness from agreement
on the two pieces alone.

The [example](../../../tests/dependent/library/pushout.lyr) joins twice
a number on the left to its square on the right. Squaring on the left
and multiplying by four on the right give one map because
`(n + n) * (n + n) = 4 * (n * n)`. [Multiplying by three](../../../tests/dependent/library/broken_span.lyr)
fails the path obligation.

## Suspensions

[Suspension](suspension.lyr) takes the pushout of two points along a
type `a`. Each `x : a` gives a path `meridian a x` from `north a` to
`south a`. The eliminator `sections` takes a value over each pole and
a path over each meridian. For maps into a fixed type, `extend`
takes ordinary paths. The law `eta` recovers a map from these data.

The [circle example](../../../tests/dependent/library/meridians.lyr)
suspends the Booleans. Its family has a bit over both poles.
Transport along one meridian preserves the bit and along the other
flips it. These two paths have the same ends and cannot be equal,
so the circle is not a set.

## Least witnesses

[least.lyr](least.lyr) finds the least member of a decidable subset
of the natural numbers. A value of `minimum p` gives the number, a
proof of membership and a lower bound on every member. Antisymmetry
makes the number unique, and the two proofs are propositions.

Use `bounded p decide x` to test each number below the known member
`x`. If every test fails, `x` itself is least. Uniqueness lets
`least p decide` perform the same search under mere existence.
The [example](../../../tests/dependent/library/least.lyr) finds two
from a hidden witness at five.

For a surjective enumeration of a small set with decidable equality,
`locate` finds the first occurrence of each value. These positions
give a section by `invert`. In the
[enumeration](../../../tests/dependent/library/first_index.lyr), a witness at
four for the bit true gives position one. A
[proposed minimum](../../../tests/dependent/library/no_minimum.lyr)
must also bound every other member.

## Laws of numbers

[numbers.lyr](numbers.lyr) holds the laws of natural numbers that need induction. The
dependent checker [adds up orders](../../compiler/dependent/numbers.md) by itself.
List the constructors you use alongside the sum, as in
`let env.std.proof.numbers.(compare, compared, high, low)`.
Induction steps such as `next_quotient` stay private.

The [page example](../../../tests/dependent/library/pages.lyr) uses `cut_twice`
to split a position into a page number and a byte offset. Dividing by four
twice gives the page number. The first remainder counts bytes within a word
and the second counts words within the page.

| Name | What it gives |
| --- | --- |
| `compare x y` | `low` with `x ≤ y` or `high` with `y < x` |
| `otherwise x y no` | `x ≤ y`, if `no` turns `y < x` into `1 ≤ 0` |
| `same h k` | `x = y` from `x ≤ y` and `y ≤ x` |
| `at_most h`, `at_least h` | `x ≤ y` and `y ≤ x` from `x = y` |
| `minus x y`, `minus_law x y h` | A difference, and `minus x y + y = x` if `y ≤ x` |
| `quotient n k`, `remainder n k` | The two results of a division |
| `parts n k h` | `k * quotient n k + remainder n k = n` if `1 ≤ k` |
| `remainder_below n k h` | `remainder n k < k` if `1 ≤ k` |
| `quotient_most n k h`, `quotient_least n k h` | `k * quotient n k ≤ n` and `n < k * quotient n k + k` |
| `only_quotient`, `only_remainder` | There is no other quotient or remainder |
| `cuts n k q r` | A division of `n` by `k` found in any way, as a type that determines its four numbers |
| `cut n k h`, `quotient_is e`, `remainder_is e` | The division itself as such a value, and `quotient n k = q` and `remainder n k = r` from one |
| `cut_twice e f`, `cut_scaled e b some`, `cut_onto e y f` | A division by a product, one of both numbers times `b`, and one of a sum whose first number may drop turns |
| `back h`, `chained h k` | `y = x`, and `x = z` from `x = y` and `y = z`, for numbers |

## Laws of machine words

[words.lyr](words.lyr) describes the unsigned numbers of `w` bits. A number of 32 bits is
a natural number below `two 32`, and each operation wraps its result as the machine does.
There is no new rule in the kernel for them. The laws are proved from those above.

| Operation | Meaning | When it is exact |
| --- | --- | --- |
| `wrap w n` | `n` modulo `two w`, also a cast to fewer bits | `wrap_same`, `exact_wrap` |
| `add w x y`, `mul w x y` | The wrapped sum and product | `exact_add`, `exact_mul` |
| `sub w x y` | The wrapped difference | `exact_sub` |
| `shift_left w x s` | The wrapped product with `two s` | `exact_shift` |
| `shift_right x s` | The quotient by `two s` | `shift_most`, `shift_least` |
| `both w x y` | The bits that are in `x` and `y` | `both_first`, `both_second` |
| `any w x y` | The bits that are in `x` or `y` | `any_first`, `any_second`, `any_most`, `any_below` |
| `one w x y` | The bits that are in one of them only | `one_law`, `one_most` |

A result can come from other results. `means v m t` says that the number `v` is `m` less
`t`, where `m` and `t` have no width. `itself x` starts with a variable, and each law
called `exact` takes such statements for its inputs and gives one for its result.

This program computes the middle of a search by halves. The proof says that it is no
greater than `hi`, although `lo + hi` could be too large for 32 bits:

```lyren
let env.core.num.(nat)

let half : nat -> nat -> nat :=
  | lo hi -> shift_right (sub 32 hi lo) 1

let gap := opaque
  | (lo hi : nat) (h : lo ≤ hi) (small : hi < two 32) : sub 32 hi lo + lo = hi ->
    meaning (exact_sub 32 (itself hi) (itself lo) h small)

let within := opaque
  | (lo hi : nat) (h : lo ≤ hi) (small : hi < two 32) : lo + half lo hi ≤ hi ->
    at_most (gap lo hi h small) + shift_most (sub 32 hi lo) 1

let middle : ∀ (lo hi : nat) -> lo ≤ hi -> hi < two 32 -> add 32 lo (half lo hi) ≤ hi :=
  | lo hi h small ->
    at_most (
      wrap_same 32 (lo + half lo hi) (within lo hi h small + small)
    ) + within lo hi h small
```

The files have no imports, so put both libraries before a program:

```sh
cat lyren/std/proof/numbers.lyr lyren/std/proof/words.lyr \
  tests/dependent/words/middle.lyr > unit.lyr
lyr check --dependent unit.lyr
```

## Laws of bits

[bits.lyr](bits.lyr) comes after both and says more about `both`, `any` and `one`, for
words of any width. A law that two words share takes an induction over the width, and
those of `any` and `one` follow from it.

| Name | What it gives |
| --- | --- |
| `both_turned`, `any_turned`, `one_turned` | The order of the operands makes no difference |
| `both_none`, `any_none`, `one_none` | The result with 0 |
| `both_same`, `any_same`, `one_same` | The result of a word with itself |
| `ones k`, `ones_law k` | The number with the last `k` bits, and `ones k + 1 = two k` |
| `both_all`, `any_all` | The result with all bits of the width |
| `both_ones s k x` | The last `k` bits of `x` are its remainder by `two k` |
| `both_apart w x y s h`, `any_apart w x y s h` | `x` below `two s` shares no bit with `y * two s`, so `any` is their sum |
| `any_is`, `one_is`, `one_sum` | `any` and `one` from the sum of the words and the bits that both have |

[xor.lyr](xor.lyr) has one law more, `one_undone w x y h k`: `one` with the same word twice
changes nothing. Few programs need it, and its proof is almost half as long as bits.lyr.

## Laws of signed numbers

[signed.lyr](signed.lyr) comes after words.lyr and describes the signed numbers of `w + 1`
bits, so `w` is 31 for 32 bits. The machine adds, subtracts and multiplies them like
unsigned ones. So the operations are those above, and only the reading of a word differs:

| Statement | Meaning |
| --- | --- |
| `reads w v m t` | The word `v` of `w + 1` bits reads as the signed number `m` less `t` |
| `stands w v m t` | The word `v` of `w` bits is `m` less `t`, up to a multiple of `two w` |
| `ranged w m t` | `m` less `t` lies between `-two w` and `two w - 1` |

No operation loses what a word stands for, however often it wraps. So the laws called
`stands` have no condition on the range, and only the last result has to fit:

| Name | What it gives |
| --- | --- |
| `stands_itself`, `stands_add`, `stands_sub`, `stands_mul`, `stands_wrap` | What a result stands for |
| `one_word w a b h k` | Two words are equal if they stand for the same number |
| `stands_exact w a word low high` | `means v m t` for an unsigned result that fits |
| `reads_exact w a word fits` | `reads w v m t` for a signed result that fits |
| `signed_add`, `signed_sub`, `signed_mul`, `signed_shift` | What a signed result reads as, if it fits |
| `signed_negate w a more` | The negative of every number but the least one |
| `signed_plain w v h`, `signed_word w v h` | A reading of a number below `two w`, and one of any word |
| `reads_range a`, `reads_word a` | The range of a signed number and of its word |
| `biased w x`, `signed_less`, `signed_most` | With the bit of the sign changed, the unsigned order is the signed one |
| `both_bounds a n length h` | `0 ≤ x < n` from the unsigned `x < n` alone, if `n ≤ two w` |
| `narrow w s a fits`, `widen_law w s a` | A cast to `s` bits fewer or more keeps the number |
| `squares m t` | A square is not below zero |

This program finds the middle of two signed numbers. `hi - lo` can be too large for a
signed number, for example from -2^31 to 2^31 - 1. It still stands for the difference,
which fits as an unsigned number, and so does its half:

```lyren
let env.core.num.(nat)

let gap := opaque
  | {lo m t : nat} (a : reads 31 lo m t) {hi n u : nat} (b : reads 31 hi n u)
    (h : m + u ≤ n + t) : means (sub 32 hi lo) (n + t) (u + m) ->
      stands_exact 32 (
        stands_sub 32 (reads_stands b) (reads_stands a) (reads_word a)
      ) (
        wrap_below 32 (minus (hi + two 32) lo)
      ) h ((reads_range a).0 + (reads_range b).1)
```

[signed_middle](../../../tests/dependent/words/signed_middle.lyr) goes on to the middle and
shows that it is at most `hi`.

## Cost and programs

The four files take about a tenth of a second. A tool with many programs sends them once
to the [filter for requests](../../compiler/dependent/requests.md), each as a unit of its
own. The [rules of the optimizer](../../../coda/rules/README.md) are the largest user of
these laws. More [programs](../../../tests/dependent/words/) show an index, a chunk of a
set of bits, a cell of a table and masks, and four that lose something. Those whose names
start with `signed` show an index with one comparison, the next index, the middle and the
bits of a sign, and three that leave the range. The laws of a shift to the right with a sign
are among those [rules](../../../coda/rules/README.md#proved), and so is the only one of a
division with a sign.
