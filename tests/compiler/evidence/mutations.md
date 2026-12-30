# Rechecking closed evidence

The [kernel](../../../lyren/compiler/dependent/kernel.lyr) has to refuse a proof
that is damaged after the checker accepted it. These are the cases of
[suite 20](README.md) for that.

[The kernel probe](../../../lyren/compiler/dependent/tests/mutations.lyr)
takes a single raw byte. Compile the core followed by the probe's cases and the
probe. The module `cases` has fourteen variants.
[cases.kernel.lyr](../../../lyren/compiler/dependent/tests/cases.kernel.lyr)
imports `pairs.lyr` and has the bytes below 122 and byte 190,
[cases.sums.lyr](../../../lyren/compiler/dependent/tests/cases.sums.lyr)
imports `sums.lyr`, `groups.lyr` and `functions.lyr` for the others,
[cases.records.lyr](../../../lyren/compiler/dependent/tests/cases.records.lyr)
has the evidence that no source leads to,
[cases.paths.lyr](../../../lyren/compiler/dependent/tests/cases.paths.lyr) that of
paths,
[cases.numbers.lyr](../../../lyren/compiler/dependent/tests/cases.numbers.lyr) that of
numbers,
[cases.orders.lyr](../../../lyren/compiler/dependent/tests/cases.orders.lyr) that of
proofs of orders,
[cases.transports.lyr](../../../lyren/compiler/dependent/tests/cases.transports.lyr)
that of transports,
[cases.compositions.lyr](../../../lyren/compiler/dependent/tests/cases.compositions.lyr)
that of compositions,
[cases.higher.lyr](../../../lyren/compiler/dependent/tests/cases.higher.lyr) that of
sums with paths,
[cases.glue.lyr](../../../lyren/compiler/dependent/tests/cases.glue.lyr) that of
[glued types](glued.md),
[cases.lines.lyr](../../../lyren/compiler/dependent/tests/cases.lines.lyr) that of
[lines of types](glued.md#lines-of-types),
[cases.rows.lyr](../../../lyren/compiler/dependent/tests/cases.rows.lyr) that of
[rows](../../../lyren/compiler/dependent/rows.md#damaged-evidence),
[cases.uses.lyr](../../../lyren/compiler/dependent/tests/cases.uses.lyr) that of
[usages](usages.md) and [cases.scopes.lyr](../../../lyren/compiler/dependent/tests/cases.scopes.lyr)
that of [active scopes](usages.md#active-scope-and-call-arguments),
[inferred erasure](usages.md#inferred-erasure), [written quantities](usages.md#written-quantities),
[argument bindings](usages.md#argument-bindings),
[renaming under a binder](usages.md#renaming-under-a-binder),
[comparing two binders](usages.md#comparing-two-binders) and
[function eta](usages.md#function-eta).
After a successful recheck the probe changes the graph and checks it again. Each
rejection hides all occurrences and every run must restore the original arena cursor.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0–2 | Identity, two symbolic levels, indexed witness | 0, K |
| 3–4 | Free variable or reused binder identity | 1, E38@4 and LF |
| 5–6 | Wrong result index or wrong argument | 1, E38@4 and LF |
| 7–9 | Bad second arm, escaped level, wrong universe | 1, E38@4 and LF |
| 10–11 | Syntax node or cyclic binder | 1, E38@4 and LF |
| 12 | Application with itself as head | 1, E39@37 and LF |
| 13 | Substitution exposes a type family redex | 0, K |
| 14 | Application reused outside the scope of its head | 1, E38@39 and LF |
| 15 | Recheck 512 unused six-parameter functions twice | 0, K |
| 16 | Both main and a later unused declaration are invalid | 1, E38@4 and LF |
| 17 | Only the unused declaration is invalid | 1, E38@18 and LF |
| 18–19 | Ignored argument has the wrong type or a free level | 1, E38@4 and LF |
| 20 | Ignored argument has a locally bound type | 0, K |
| 21 | Free variable in place of the ignored parameter | 1, E38@4 and LF |
| 22 | Wrong input after specializing the domain to u32 | 1, E38@4 and LF |
| 23 | Level argument refers to an enclosing binder | 0, K |
| 24 | Invalid input in a later unused declaration | 1, E38@18 and LF |
| 25 | Recheck 5,800 calls with a constant u32 result type | 0, K |
| 26 | Change the argument of identity from zero to one | 1, E38@4 and LF |
| 27 | Change an intermediate result discarded by its caller | 1, E38@4 and LF |
| 28 | Partially apply two level binders | 0, K |
| 29 | Replace a constant function by identity | 1, E38@4 and LF |
| 30 | Substitute a function into the head of an application | 0, K |
| 31 | Lose a level variable before applying its binder to zero | 1, E38@4 and LF |
| 32 | Select the wrong remaining parameter | 1, E38@4 and LF |
| 33 | Reuse a binder identity under a pending substitution | 0, K |
| 34 | Replace both fields of the second arm with the first | 1, E38@4 and LF |
| 35–36 | Move the split before or after the first difference | 1, E38@4 and LF |
| 37–38 | Rename type and level binders in common prefixes | 0, K |
| 39 | Supply the largest u32 as the split index | 1, E38@4 and LF |
| 40 | Recheck 320 overloads with five common inputs | 0, K |
| 41 | Record a discarded number as a boolean | 1, E38@4 and LF |
| 42 | Record a partially applied level schema as a number | 1, E38@4 and LF |
| 43 | Return a witness of a locally bound family at zero | 0, K |
| 44 | Change only the recorded result index to one | 1, E38@4 and LF |
| 45 | Put a boolean value in a function domain | 1, E38@4 and LF |
| 46 | Use the bound number as the result type | 1, E38@4 and LF |
| 47–48 | A signature with 100 or 2,000 inputs disagrees with the number | 1, E38@4 and LF |
| 49 | The function type `u32 -> type 0` inhabits `type 1` | 0, K |
| 50 | Claim that same function type inhabits `type 0` | 1, E38@4 and LF |
| 51 | Replace the lambda's parameter by the literal zero | 1, E38@4 and LF |
| 52–53 | Reuse an enclosing value or level identity | 1, E38@4 and LF |
| 54 | Shadow a name with a distinct identity | 0, K |
| 55 | Use a parsed name as the level parameter | 1, E38@4 and LF |
| 56 | Apply a constant function to zero | 0, K |
| 57–58 | Change zero to a boolean or a free variable | 1, E38@4 and LF |
| 59 | Apply a function on `type (u + 1)` to `type u` | 0, K |
| 60 | Use `type 0` before specializing `u` to zero | 1, E38@4 and LF |
| 61 | Give the second call to the same lambda a boolean | 1, E38@30 and LF |
| 62 | Hide a mistyped result by sharing the next call's entry | 1, E38@30 and LF |
| 63 | Assign the inner result to the outer call | 1, E38@30 and LF |
| 64 | Keep distinct entries for two identical results | 0, K |
| 65 | Hide the only call as an ordinary substitution | 1, E38@0 and LF |
| 66 | Hide a call inside an unused declaration | 1, E38@0 and LF |
| 67 | Hide a call before another declaration | 1, E38@0 and LF |
| 68 | Clear the result link and hide the call | 1, E38@0 and LF |
| 69–70 | Change a global to a local, without and with a call | 1, E38@0 and LF |
| 71 | Change a call into a declaration | 1, E38@0 and LF |
| 72 | Clear the registration of a nested call | 1, E38@0 and LF |
| 73 | Clear the registration of a global | 1, E38@0 and LF |
| 74 | Append a call with no enclosing declaration | 1, E38@0 and LF |
| 75 | Recheck 4,294,967,295 with a full arena | 0, K |
| 76 | Raise that number to 4,294,967,296 | 1, E38@4 and LF |
| 77–78 | Recheck each boolean literal with a full arena | 0, K |
| 79 | Replace true with the successor syntax tag | 1, E38@4 and LF |
| 80 | Recheck 4,294,967,296 at `nat` | 0, K |
| 81 | Remove the `nat` mark from `7` declared as `nat` | 1, E38@4 and LF |
| 82 | Mark the `u32` result of a function as `nat` | 1, E38@4 and LF |
| 83 | Form `path x y` in `type 0` for two nats | 0, K |
| 84 | Claim that this path type lives in `type 1` | 1, E38@4 and LF |
| 85–86 | End it in a boolean or give it the carrier `u32` | 1, E38@4 and LF |
| 87 | Start it at a free variable | 1, E38@4 and LF |
| 88 | Return an assumed path from x to y | 0, K |
| 89 | Return `refl` at x in its place | 1, E38@4 and LF |
| 90 | Check `refl` at `path x x` | 0, K |
| 91 | Give that `refl` a carrier, which it leaves to the kernel | 1, E38@4 and LF |
| 92 | Claim that `refl` is a nat | 1, E38@4 and LF |
| 93 | Carry a witness of `f x` along a path to `f y` | 0, K |
| 94–96 | Start the motive's paths elsewhere, return a number or ignore the path | 1, E38@4 and LF |
| 97 | Replace the witness by a nat | 1, E38@4 and LF |
| 98–99 | Replace the path by a nat or by `refl` at x | 1, E38@4 and LF |
| 100 | Claim that the result still inhabits `f x` | 1, E38@4 and LF |
| 101 | Carry `type 0` in the family that is always `type 1` | 0, K |
| 102 | Carry `type 1` in its place | 1, E38@4 and LF |
| 103 | An induction along `refl` reduces to `true` | 0, K |
| 104–106 | Change its discarded path, method or motive | 1, E38@32 and LF |
| 107 | Pair x with a witness of `f x` | 0, K |
| 108–110 | Pair it with y, with the witness or the witness with x | 1, E38@4 and LF |
| 111 | Give the pair the type `(z : nat, f x)` instead of `(z : nat, f z)` | 1, E38@4 and LF |
| 112 | Return `p.1` at `f p.0` | 0, K |
| 113–114 | Return `p.0` there or claim `f 0` | 1, E38@4 and LF |
| 115 | Project from the number `p.0` | 1, E38@4 and LF |
| 116 | Drop the label from the declared result of `p` | 1, E38@4 and LF |
| 117 | Hide a well-typed projection in a discarded function | 0, K |
| 118 | Give its pair a fiber that is a type only at the first component | 1, E38@4 and LF |
| 119 | Project the number from `(3, true)` | 0, K |
| 120–121 | Change the component that a projection drops | 1, E38@37 and LF |
| 122 | Induction over an assumed element of a declared sum | 0, K |
| 123–125 | Swap its two methods, drop the last or repeat one | 1, E38@49 and LF |
| 126–128 | Change its motive, its element or the declared result | 1, E38@49 and LF |
| 129 | Give it a constant motive with a method and result for that | 0, K |
| 130 | Let that motive take a number instead of the sum | 1, E38@49 and LF |
| 131 | A sum whose second constructor holds the sum and a number | 0, K |
| 132 | Change that payload to `main -> nat` | 1, E38@4 and LF |
| 133 | Change it to `nat -> main` | 0, K |
| 134–135 | Change it to `type 0` or to the number 3 | 1, E38@4 and LF |
| 136–137 | Drop all constructors or the universe of the sum | 1, E38@4 and LF |
| 138 | Clear the sum's obligation byte | 1, E38@0 and LF |
| 139 | Let the second constructor name another type as its sum | 1, E38@4 and LF |
| 140 | A constructor as a value | 0, K |
| 141 | Replace it by one that its sum does not list | 1, E38@33 and LF |
| 142 | Vectors, a family with the parameter a and a number as index | 0, K |
| 143 | Let `nil` take its parameter from `type 1` | 1, E38@46 and LF |
| 144–145 | Let `nil` build `main num zero` or `num` | 1, E38@46 and LF |
| 146 | Count no parameters, so the element type is an index | 1, E38@46 and LF |
| 147 | Let `cons` hold a vector with another parameter | 1, E38@46 and LF |
| 148 | Let it hold `main a n -> num` | 1, E38@46 and LF |
| 149 | Let it hold `num -> main a n` | 0, K |
| 150 | Let it hold `type 0` | 1, E38@46 and LF |
| 151 | A family in `type 1` whose index is a type of `type 0` | 0, K |
| 152 | Lower that family to `type 0` | 1, E38@4 and LF |
| 153 | Take the parameter of a family from a sum declared after it | 1, E38@4 and LF |
| 154 | A constructor with an implicit element of its own family | 0, K |
| 155 | Give its result an index that is stuck and mentions the family | 1, E38@41 and LF |
| 156 | Induction over a vector of any length | 0, K |
| 157 | Let its motive take vectors of length zero only | 1, E38@163 and LF |
| 158 | Apply a family to a level that its type does not mention | 0, K |
| 159 | Replace this level by one that nothing binds | 1, E38@60 and LF |
| 160 | A family over a level as a value | 0, K |
| 161 | A constructor as a value | 0, K |
| 162 | Replace it by one whose sum is a pair type that holds it | 1, E38@33 and LF |
| 163 | Declare no family, but keep one whose parameter inhabits 0 | 1, E38@4 and LF |
| 164 | Declare no constructor, but keep one whose parameter is a level | 1, E38@4 and LF |
| 165 | Replace the value of case 161 by one that its sum does not list, but mark it like those | 1, E38@33 and LF |
| 166 | Two sums over a number that need each other | 0, K |
| 167 | Let the first take a function from the second | 1, E38@30 and LF |
| 168 | Let it take the second at the number 3 | 1, E38@30 and LF |
| 169 | Count no parameters in the second | 1, E38@93 and LF |
| 170 | List the constructors of the second, younger sum first | 1, E38@30 and LF |
| 171 | List one of a sum that is not in the group as well | 1, E38@30 and LF |
| 172 | A sum and a family over numbers that need each other | 0, K |
| 173 | Take the index of the family from the other sum | 1, E38@63 and LF |
| 174 | Induction over two sums with a motive for each | 0, K |
| 175–176 | Drop its last method or swap the sums of its motives | 1, E38@131 and LF |
| 177 | Induction over the same sums with one motive | 0, K |
| 178 | Give it a method for a constructor of the other sum | 1, E38@131 and LF |
| 179 | A method that needs a proof about an older sum, as an input | 0, K |
| 180 | Use it in an induction with a motive for the older sum | 1, E38@131 and LF |
| 181 | A sum that holds a sequence of its own elements | 0, K |
| 182 | Let it hold `main -> main` | 1, E38@4 and LF |
| 183 | Let it hold `(nat -> main) -> main` | 1, E38@4 and LF |
| 184 | Let it hold `nat -> main -> nat` | 1, E38@4 and LF |
| 185 | Induction with a hypothesis for each element of the sequence | 0, K |
| 186 | Give the method one about the whole element instead | 1, E38@56 and LF |
| 187 | A call that computes an induction at a sequence | 0, K |
| 188 | Take its result at the first element for all of them | 1, E38@156 and LF |
| 189 | Three sums in a ring next to a type that needs most of the arena | 0, K |
| 190 | A signature 4,096 domains deep reaches the call limit | 1, E39@13 and LF |

Cases 84–87, 89, 91 and 92 build new path nodes, since the retained result
of the call `path x y` shares the original one. Without the kernel's check
of a left endpoint case 87 gives K, and without that of a right one case 85.
Cases 94 to 102 build a new induction for the same reason. Without the
check of the motive case 94 gives K, and without that of the method cases
97 and 102. In cases 104 to 106 the result `true` hides the change, which
the retained call still holds.

[pairs.lyr](../../../lyren/compiler/dependent/tests/pairs.lyr) holds the changes 107 to 121. Without the check that the
pair's type is well formed case 118 gives K, without that of the first
component case 121 and without that of the second 108, 110 and 120.
Without labels in conversion case 116 does.

[sums.lyr](../../../lyren/compiler/dependent/tests/sums.lyr) holds the changes 122 to 141. Case 130 gives K without
the check of the motive's type, case 123 without that of a method and case
125 without that of their number. Case 141 does if the mark of a listed
constructor is not required. Without the check of the payload's universe, of
strict positivity, of a constructor's sum or of an empty list, cases 134,
132, 139 and 136 fail only at a later declaration.

[groups.lyr](../../../lyren/compiler/dependent/tests/groups.lyr) holds the changes 166 to 180. Case 167 gives K if a
sum of the group counts as older, 168 without the check of its parameters,
169 without that of their number, 170 without that of the order, 171 without
that of the constructor's group and 173 without the search in the family's
type. Case 178 does without the check of the number of methods. Case 180 does
if a motive may be about any sum, and would then prove what case 179 assumes.
Case 189 changes nothing. Its last type leaves little of the arena, and only if
substitution can leave old terms alone. The walk over the records must not turn
that off for the steps (62) in which the elaborator found the ring.

[functions.lyr](../../../lyren/compiler/dependent/tests/functions.lyr) holds the changes 181 to 188. Without the check
of a function's input cases 182 to 184 give K, and without that of its result
case 184. Case 186 does without the check of a method's type and case 188
without the comparison of a call with its result, whose type is right.

[cases.sums.lyr](../../../lyren/compiler/dependent/tests/cases.sums.lyr) holds the changes 142 to 165. Each case that fails
gives K without one check: 144, 145, 147 and 148 without that of the
places of the sum, 150 and 152 without those of the universe of an input and
of an index, 153 without the search for the sum in its own family, 155
without that in an index, 157 without that of the motive, 159 without that
of a level argument, 162 without the mark of a listed constructor, 163
without that of the family's type, 164 without that of the kind of a
parameter and 165 if a mark from before the check counts.
Without the comparison of the parameters case 143 fails only at the
declaration of `nil`. Several checks refuse case 146.

[Record cases](../../../lyren/compiler/dependent/tests/cases.records.lyr) 31, 38, 50, 51,
56, 57, 59, 60 and 62–69 give K. Others exit 1 with [E38 or E39](damaged.lyr) and LF.

| Byte | Evidence |
| --- | --- |
| 0 | Prove `q 0` from `p k` by a term that is older than its key |
| 1 | Declare a sum of type `∀ (a : type 0) -> a` in the group of another |
| 2 | Declare one whose type is a pair of that type and `type 0` |
| 3 | State `type 5294967295 : type 1000000000` with a limb above a billion |
| 4 | Hide the limb of a `u32` |
| 5 | State `5 : u32` for a numeral that bears the mark of a `nat` |
| 6 | Mark a numeral with a hidden `nat` |
| 7 | Give a binder a usage that lies in the source text |
| 8 | Prove `∀ (a : type 0) -> a` with a hidden sum of that type |
| 9–11 | Hide the entry of `main`, the argument of a call or the type of a constructor |
| 12–13 | Hide the entry of a local at a call or an argument in a type |
| 14–16 | Take a limb for the entry of `main`, of an overload or of a local at a call |
| 17–18 | Take the sum of case 8 or the limb of case 4 from above the end of the records |
| 19 | Apply a lambda in a value that should be normal |
| 20 | Give a numeral the type of an overload |
| 21–22 | Let both arms of an overload take a `u32`, and give one result or two |
| 23 | Put 4,294,967,296 into `p 5`, where p takes a `u32` |
| 24–25 | Leave the binder of u or of v out of `type (max u v)` |
| 26 | Take a numeral for the 1 of `type (max 1 v)` |
| 27 | Let a level schema bind a `nat` |
| 28–29 | Give such a schema a function of a `nat` or no function at all |
| 30 | Let a call apply the type of a function |
| 31 | Leave an opaque definition as it is, which gives 0 and K |
| 32 | Let an opaque definition be its own value |
| 33 | Give an older opaque definition the value of a younger one |
| 34 | Give an opaque `u32` the value `true` |
| 35 | Clear the obligation byte of an opaque definition |
| 36 | Let an opaque definition hold the input x of `main` |
| 37 | Let one be its own value and bear the mark of a verified one |
| 38 | Keep both prefixes of a three-input call, which gives 0 and K |
| 39–40 | Give the type input a truth value or give the input of that type a number |
| 41 | Give the unused last input a truth value instead of a number |
| 42 | Make the second prefix its own head |
| 43 | Record the preceding lambda as the next one |
| 44 | Change the result to the other value of the right type |
| 45–46 | Change `p.1` to `p.2` on a neutral pair, or replace it with `(0, true).2` |
| 47 | Use `(true, false)` as the domain of a function and its signature after deriving the pair's type |
| 48–50 | In `t -> t`, put the shared type in the key's usage or first field, or leave both intact |
| 51 | Keep the inferred level and type of the identity applied to true |
| 52–54 | Supply true for its level, u32 for its type or false for its result |
| 55–56 | In the signature `t -> t`, change the key's first field as in 49 or leave it intact |
| 57–59 | Under `g := f`, open `\| x -> f x` in a full arena. Add `f := g` for E39 at 49. With room the body must be `g x` |
| 60–63 | Only a constant labeled tail fits in a full arena. With room, a type and a usage must each specialize to `p.0` |
| 64–69 | Compare [arrows over one type parameter](usages.md#repeated-type-parameters) |

In case 0, k is newer than `p k`. Without the order check, substitution at 0
skips the older `p k` in `p k -> q k` and the probe gives K.

Cases 32 and 33 give K if the kernel trusts opaque types too early, 34 and
36 if it skips verification, and 37 if it trusts a mark from a previous check.

The sums of cases 1 and 2 have no constructor of their own. Both cases give K if
only the constructors of a sum have its family checked, and case 2 if a pair
type can take a parameter.

The kernel finds each declaration, sum and call by a walk over all records. A
hidden record starts inside of another one, so the walk does not come to it and
no rule would check a hidden sum. That is why each reference has to name a
record below the end. The walk looks at them, so most of these cases fail before
the first declaration, at offset 0. A limb counts modulo a billion. Otherwise the
sum of two could wrap around, which case 3 needs for its small type. A rule that
takes a value and its type from a record asks whether it is an entry. Each case
from 3 to 44 gives K without its check; cases 45–46 fail in both `prepare_term`
and `derive_projection`.

Another filter holds the
[evidence of paths](../../../lyren/compiler/dependent/tests/cases.paths.lyr). Its
first cases are about a path from f to the clause `| (n : nat) -> f n`.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0 | The path as it is | 0, K |
| 1 | Let the clause call another variable g | 1, E38@4 and LF |
| 2 | Let it call f at 0 | 1, E38@4 and LF |
| 3 | Let it take a `u32` | 1, E38@4 and LF |

Case 1 gives K if a clause converts to every function, case 2 if both are
compared at 0 instead of a fresh input and case 3 without the check of the
declared type, since conversion does not look at the domain of the clause.

The others are about [paths by points](../../../lyren/.x/spec/12-kernel.md#paths-by-points)
and lines of types. Each accepted case stands before the changes to it.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 4 | The path `\| i -> p i` from x to y along a path p | 0, K |
| 5 | Let the point `p i` keep the ends y and x, and claim a path from y to x | 1, E38@4 and LF |
| 6 | Let it keep the clause `\| (z : x) -> ends z` in place of its ends, and claim the path that this gives | 1, E38@0 and LF |
| 7 | Let the path claim to be constant | 1, E38@4 and LF |
| 8 | Compare the dimension of the point with a third end | 1, E38@0 and LF |
| 9–10 | Put a link in place of the first atom or the first cell of the dimension | 1, E38@0 and LF |
| 11–12 | Let another atom or another cell follow that is a link | 1, E38@0 and LF |
| 13 | Let a cell name an atom that is younger than it | 1, E38@0 and LF |
| 14 | A call that discards the point `p i` | 0, K |
| 15 | Let nothing bind the dimension of that point | 1, E38@4 and LF |
| 16 | The type `path {\| i -> w i} x y` of the paths over a line w from a to b | 0, K |
| 17–18 | Let both ends be y, or both x | 1, E38@4 and LF |
| 19 | The same type over a line w from `type 0` to `type 0` | 0, K |
| 20 | Claim that it is in `type 0` and not in `type 1` | 1, E38@4 and LF |
| 21 | Give back a path from x to x over a line w | 0, K |
| 22 | Give refl for it | 1, E38@4 and LF |
| 23 | Induction along a path from x to x in one type | 0, K |
| 24 | Follow the path over the line w with it | 1, E38@4 and LF |
| 25 | The diagonal `\| i -> s i i` of a square s, a path from x to z | 0, K |
| 26 | Let its left end `p i` keep a wrong left end, and claim a path from there | 1, E38@4 and LF |
| 27 | Use a registered opaque proof of `2 = 2` as an implicit argument | 0, K |
| 28 | Replace the result with a local proof of `3 = 3` | 1, E38@4 and LF |
| 29 | The path `\| i -> p i` along `p : 0 = 0` | 0, K |
| 30, 37 | Put `(refl, refl)` as the right or left end of `p i` and claim `0 = 1` or `1 = 0` | 1, E38@4 and LF |
| 31 | A discarded path over a varying line `w i` from `(0 ≤ 0, 0 ≤ 0)` to `a` | 0, K |
| 32 | Claim that path is constant on an outer face `j = 1` while `w i` varies | 1, E38@262 and LF |
| 33 | A discarded call returning `(refl, refl) : (0 ≤ 0, 0 ≤ 0)` | 0, K |
| 34 | Replace its saved call result with `5 : nat` | 1, E38@4 and LF |
| 35 | A discarded call returning `(z.0, l) : (i : nat, i < m)` for `z : (i : nat, i < n)` | 0, K |
| 36 | Replace its saved call result with `z : (i : nat, i < n)` | 1, E38@4 and LF |
| 38 | Identity function `\| (x @ 1 : nat) -> x` | 0, K |
| 39 | Put `(refl, refl)` as a binder usage in `48(47(h, 0, ((x @ P : nat) -> nat, nat)), 0)` | 1, E38@4 and LF |
| 40 | Constant `3 : nat` | 0, K |
| 41 | Transport `3` along a glue line whose `verify_line` type is `(refl, refl)` to claim `0 = 1` | 1, E38@4 and LF |
| 42 | Parameterized sum `main := \| (a : type 0) : type 0 -> (\| mk a)` | 0, K |
| 43 | Replace `mk`'s parameter domain `type 0` with `(refl, refl)` | 1, E38@4 and LF |
| 44 | Pair of points `(h i, h i)` along one path `h : a = b` with erased `a @ 0` | 0, K |
| 45 | Use unreduced `\| k -> (refl, refl)` and `\| k -> h k` under tag-65 points to hide `a @ 0` | 1, E38@4 and LF |
| 46 | Match 16 shared levels of `f v v` over points `p i` and `p j` under paired dimensions | 0, K |
| 47 | Refuse a different right argument on the second visit to the left application | 0, K |
| 48 | Refuse the same bodies after pairing i with k instead of j | 0, K |
| 49 | As 48, reusing the old pairing's address in a new kernel round | 0, K |
| 50, 52 | Compare `∀ x, f^k x = 3` with a renaming twice, with 80 calls for plain keys and five for numbered keys | 0, K |
| 51, 53 | Leave y free under a different binder in the second comparison | 1, E38@0 and LF |
| 54 | Compare in the last round and keep the temporary records | 0, K |
| 55–58 | Change the next usage from zero to q with plain, numbered or last-round keys. Keep a newly computed usage live | 0, K |

Stale keys break the renaming in 50 and 52 and erase the use in 55 and 56. The short cases 52 and 56 reclaim nine and ten records respectively.

The first [dimension](../../../lyren/compiler/dependent/faces.md) walk checks kinds and requires older links to exclude cycles.

A point keeps both ends for dimension substitution. Case 5 compares them
with the ends in its path type. In case 6 a clause converts to them by eta, but its
first two fields are z and x. The walk asks for real ends. Case 26 gives K if conversion
compares two points by their paths and dimensions alone and not by their ends.

The path of case 7 is x at both ends and p in between, so it is not constant. A kernel
that put each line in `type 0` would refuse case 19. Every other rejected case gives K without the check that it is for.

A filter of its own holds the
[evidence of numbers](../../../lyren/compiler/dependent/tests/cases.numbers.lyr), for the
[rules of chapter 12](../../../lyren/.x/spec/12-kernel.md#numbers). The first program
proves `2 * m + n + 3 = n + 3 + 2 * m` with refl. In cases 3 to 8 and 10 both ends of the
path are one damaged number, so conversion finds no fault.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0 | The proof as it is | 0, K |
| 1–2 | Let one side count m three times, or end in 4 | 1, E38@4 and LF |
| 3–4 | Count a product with the variable m, or with a `u32` | 1, E38@4 and LF |
| 5–6 | Put `true` in place of the product or of the rest of a sum | 1, E38@4 and LF |
| 7–8 | Put `true` in place of the second factor or of the first | 1, E38@4 and LF |
| 9 | Compare two numerals whose numbers name no limb | 1, E38@0 and LF |
| 10 | Let a sum list m twice | 0, K |
| 11 | Claim that `m + m + 1`, listed like that, is `m + 1` | 1, E38@4 and LF |
| 12 | The proof of `n ≤ n + 2` by refl | 0, K |
| 13 | Turn the order around in the claim and in its proof | 1, E38@4 and LF |
| 14 | Turn it around in the claim alone | 1, E38@4 and LF |
| 15 | Let the order be `0 ≤ true` | 1, E38@4 and LF |
| 16 | Give the type `true ≤ 0` itself as a value of `type 0` | 1, E38@4 and LF |
| 17 | Let the proof prove the type `nat` | 1, E38@4 and LF |
| 18 | An induction with an unknown motive p, methods z and s and number n | 0, K |
| 19 | Exchange its methods | 1, E38@4 and LF |
| 20 | Claim `p (n + 1)` for it | 1, E38@4 and LF |
| 21 | An induction whose motive gives `nat` for each number | 0, K |
| 22 | Let its number be 3, although it could compute | 0, K |
| 23 | Let its number be `true` | 1, E38@4 and LF |
| 24–25 | Let `true` be its first method, or the motive its second | 1, E38@4 and LF |
| 26 | Put its methods into a record of another kind | 1, E38@4 and LF |
| 27 | Let its motive take a `u32` | 1, E38@4 and LF |

A sum that lists a product twice is no normal form, but it is still a number. So the
kernel accepts case 10. It refuses case 11 since each product of one side takes a place
of its own on the other. Without that the case gives K.

A copy of the kernel without the check of one of these gives K for its case: the first
and the second part of a sum or a product (5 and 8, 4 and 7), the numeral that counts
(3), the rest (6), both sides of an order (16 and 15), the counts of a proof (13), its
type (17), the number, both methods, the link and the motive of an induction (23 to 27).
Case 9 gives K if a number without a limb reads as zero. No case shows the check of the
order inside of its proof: the kernel compares it with a type that it has checked.

The last filter holds the
[proofs of orders](../../../lyren/compiler/dependent/tests/cases.orders.lyr), for the
[rules of chapter 12](../../../lyren/.x/spec/12-kernel.md#proofs-of-orders). The first
program proves `i * w + j < h * w` by `w * p + q` from `p : i < h` and `q : j < w`.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0 | The proof as it is | 0, K |
| 1 | Turn the order around in the claim and in its proof | 1, E38@4 and LF |
| 2–3 | Let refl prove the claim, or `w * p` alone | 1, E38@4 and LF |
| 4 | Let the number w prove `0 ≤ w` | 1, E38@4 and LF |
| 5 | Let `w + q` prove `j + 1 ≤ w + w` | 1, E38@4 and LF |
| 6 | Let the product of the numbers w and w prove `0 ≤ w * w` | 1, E38@4 and LF |
| 7 | Let p prove `i + 2 ≤ h` inside of the proof | 1, E38@4 and LF |
| 8 | Put `p * q` in place of `w * p` | 1, E38@4 and LF |
| 9 | Refute `n + 1 ≤ 0` for a value of any type | 0, K |
| 10 | Let the motive be about `n + 1 ≤ n`, which is false too | 1, E38@4 and LF |
| 11 | Refute `n ≤ 0` | 1, E38@4 and LF |
| 12 | Let the claim `p 1 refl` hold the proof `1 * refl` | 0, K |
| 13 | Let it hold a proof of `0 ≤ 2` | 1, E38@4 and LF |
| 64–127 | Case 0 with room for 0, 8, 16 and up to 504 records | A limit (E39), then the answer of case 0 |
| 128–191 | Case 1 in the same steps | A limit (E39), then the answer of case 1 |

The orders of cases 4 to 6 are true, and refl proves two of them. But a number is no
proof. Without that check these cases give K, cases 2, 3, 7 and 8 without the comparison
of the counts, case 10 without the check of the motive and case 11 without the search
for the contradiction. Case 12 fails if conversion compares proofs and not their orders.

A filter of its own holds the
[evidence of transports](../../../lyren/compiler/dependent/tests/cases.transports.lyr),
for the [rules of chapter 12](../../../lyren/.x/spec/12-kernel.md#transport). The first
program moves x along a line w from a to b.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0 | The transport as it is | 0, K |
| 1–2 | Let the line claim to be constant, or to be so where its own dimension is 1 | 1, E38@90 and LF |
| 3 | Put a link in place of the face | 1, E38@0 and LF |
| 4 | Let the line, which is no path here, have a face | 1, E38@90 and LF |
| 5 | Move x along the type `a -> b` | 1, E38@90 and LF |
| 6 | Let `w i` keep c as its end, and claim c | 1, E38@90 and LF |
| 7 | Move y, which is in b | 1, E38@90 and LF |
| 8 | Claim a | 1, E38@90 and LF |
| 9 | Move d over the line `f (w i) (h i)`, where h i is the path from x to `w i` | 0, K |
| 10–12 | Let h i be constant where i is 1, or where it is 0 or 1 in either order | 1, E38@90 and LF |
| 13–14 | Let it be constant nowhere, or everywhere | 1, E38@90 and LF |
| 15 | Move d along a line that is the type c | 0, K |
| 16 | Give it a face about a dimension that nothing binds | 1, E38@90 and LF |
| 17 | The square `\| i j -> w (i ∧ j)` with a loop w at x | 0, K |
| 18 | Let the paths in it be constant where i is 0, and claim refl there | 0, K |
| 19 | Let them be constant where i is 1, and claim that w is refl | 1, E38@90 and LF |
| 20–21 | Let them be constant at both ends, in either order | 1, E38@90 and LF |
| 22 | Put a link in place of the face | 1, E38@0 and LF |
| 23 | The path `\| i -> x` | 0, K |
| 24 | Give it a face about a dimension that nothing binds | 1, E38@90 and LF |

For each premise of the kernel, one of these cases gives K without it: 1 and 19 to 21
for a line or path that is constant, 4 and 6 for a line of types, 5 for a line, 7 and 13
for the value that moves, and 16 and 24 for the dimensions of a face. Every loop would be
refl in cases 19 to 21. The faces of cases 2, 10 to 12 and 14 change a type at an end as
well, and the first walk finds the links. A path is refl where its face holds and a
clause elsewhere, so the types at the ends tell two faces apart. That is why no case
shows that conversion compares faces too.

Another filter has the
[evidence of compositions](../../../lyren/compiler/dependent/tests/cases.compositions.lyr),
for the [rule of chapter 12](../../../lyren/.x/spec/12-kernel.md#composition). No
dimension is in scope of the first program. It has a path p from x to y in a, and a path
h over a line of types from x to z in b. Its value x becomes a composition.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0–2 | A box without a side, with `p i` as one side, and with it as two | 0, K |
| 3 | Take the type b | 1, E38@4 and LF |
| 4 | Take the base z, which is in b | 1, E38@4 and LF |
| 5 | Let a side be `h i`, which leaves a | 1, E38@4 and LF |
| 6 | Let it be `p (¬i)`, which starts at y | 1, E38@4 and LF |
| 7 | Two sides `p i` and x, which part | 1, E38@4 and LF |
| 8–9 | A face about the dimension of the box, or about one that nothing binds | 1, E38@4 and LF |
| 10 | Take x as the type | 1, E38@4 and LF |
| 11–14 | Put x in place of the tube, of its sides, of a face or of the next side | 1, E38@0 and LF |
| 15 | Take the type `f (\| k -> g k)` with k in b, where g wants one in a | 1, E38@4 and LF |
| 16 | Claim b | 1, E38@4 and LF |
| 17 | The path `\| j -> p j` with `p j` as the side at both ends | 0, K |
| 18 | The side x at the start alone | 1, E38@4 and LF |
| 19–20 | Claim a loop at x with the side x at both ends, as one side or as two | 1, E38@4 and LF |
| 21 | A side everywhere that parts from the first one at the end of p | 1, E38@4 and LF |

For each premise one of them gives K without it: 3 to 7 and 15 for the parts of a box, 8
and 9 for a face, 19 for the second cell of a face, 20 for the second side and 21 for the
second cell that two sides share. Case 15 shows why the type is derived too. A function
converts to one of its values, and nothing else looks at the domain of k. That the scope
of a side is the one of its cell is noticed by PRF.COMP.010, which would be refused.

Three guards of the shared code have no case, since no evidence that checks leads to
them. A base in a family with an index has moved and is a transport, so it is no
constructor. The constructors of a base and its side cannot differ, and neither can the
types of two boxes with equal bases and sides.

The next filter has the
[evidence of sums with paths](../../../lyren/compiler/dependent/tests/cases.higher.lyr),
for the [rule of chapter 12](../../../lyren/.x/spec/12-kernel.md#sums-with-paths). Below
9 the program maps a circle with a point next to it to its points, and loop to a path
that stays at base. Cases 9 and 10 copy a truncation. Cases 11 to 13 copy
a sum with a point and a square.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0–1 | The map as it is, and with the type of loop built anew | 0, K |
| 2 | Let the path end in a box, which holds a side over the sum | 1, E38@4 and LF |
| 3 | Let it be a path between two numbers | 1, E38@4 and LF |
| 4 | Let it end in the constructor after it | 1, E38@4 and LF |
| 5 | Map a box whose side is loop | 0, K |
| 6 | Give loop, which is a path, for an element | 1, E38@66 and LF |
| 7 | Build the method for loop anew | 0, K |
| 8 | Let the method stay at the other point | 1, E38@66 and LF |
| 9 | The copy as it is | 0, K |
| 10 | Let the method lead from the second hypothesis to the first | 1, E38@78 and LF |
| 11 | The copy with a square as it is | 0, K |
| 12 | Reverse the two paths in the method for the square | 1, E38@70 and LF |
| 13 | Reverse the two paths in the result of the constructor | 1, E38@4 and LF |

Cases 2 to 4 and 13 check the declaration. Cases 8, 10 and 12 check the methods.
The sources PRF.HIGHER.011 to 018 and PRF.SQUARE ask the same of both halves.

The changes to [glued types](glued.md) and to the lines of types in them have a page of
their own.

The kernel checks both arms before comparing their signatures. It opens
the right prefix under the left binder identities, including named levels.
The recorded split must distinguish `u32` from `bool`. The normal signatures
alone cannot distinguish a declared input from a function in a result.
The elaborator still checks the declared arities.

Case 40 keeps all 320 overloads live. Renaming both prefixes to fresh
variables would cost two extra records per shared input, or 64,000
bytes across the unit. That would exceed the arena before rechecking.

The rechecker reconstructs types from binder identities and domains. It
shares the arena representation, natural numbers, substitution and
conversion with the elaborator. It discards what the elaborator kept in
applications, boxes and glued types. It checks the signature separately
before comparing it with the derived type. Cases 18–24 all reduce the call to `true`. They exercise argument
checks that cannot be recovered from that result alone. The kernel checks
the supplied context and argument against the retained lambda domain.
It then repeats substitution and compares the result by conversion.
Case 31 needs a fresh symbolic level during comparison. Replacing that
level with zero would make the changed function appear correct.

Cases 41–44 keep both the argument and the normal value intact. The
kernel must validate the recorded result type in the call's own scope
and compare it with the type derived from that value.

Checking that a function type is well formed requires a domain and
a codomain that each inhabit a universe. Check the codomain under
the new binder. When the function type is itself a value, the kernel
also needs the maximum of those two universe levels. Cases 49 and 50
exercise that distinction.

In cases 56–58 the supplied function ignores its argument and returns
`true`. After substitution the normal result hides both mutations.
In case 60 the two levels coincide only after substitution. Checking the
open body catches each error while the parameter is still symbolic.

Cases 65–74 change the records used to discover obligations. Each
declaration, declared sum or reducing call reserves a second byte beside
its tag. The kernel checks their agreement while rebuilding the list. It
cannot detect coordinated changes that erase both bytes. It has no declaration
at hand then, so the diagnostic uses offset zero.

The input is a graph of records in memory, whose references and numbers the
kernel checks. It takes the end of the records from the header. This check does
not validate serialized bytes, prove that every source call was recorded, or
check effects or ownership.

## Assumption ledgers

The [ledger probe](../../../lyren/compiler/dependent/tests/ledger.lyr) checks
an allowed unit first. It then changes the sets or reference events and asks the
kernel to [check again](../../../lyren/compiler/dependent/trusted.md#cross-checking-dependencies).
A rejection must hide all facts and leave the arena cursor unchanged. Suite 20
checks the status and exact output in [damaged.lyr](damaged.lyr).

The axioms `a` and `b` have the same type. The opaque proof `via` uses only
`a`, so inserting it in `used` requires exactly `a`. The pair `both` also
needs `b`. The function `drop` ignores its argument, but `erased` supplies
`via` and must still report `a`. Both paths in `diamond` lead to that same
grant. The two instances of `choose` use different levels. The schema
`pick` needs two levels, so only `done` has a completed application.

Cases 20–28 remove both sets and all direct references of one declaration.
The kernel still sees the seal in its checked terms. Case 29 keeps the set
to make sure that the walk cannot fill a gap in the log. In case 30 both
paths in `mixed` use the same axiom. The reference to `high` accounts for
the grant and level one, but the stored proof of `boxed` also needs level
zero. The first unit shares an anonymous order lemma between `uses`
and `free`. Only `uses` needs the grant of `a`.

Case 31 checks a separate unit. Both `wide` and `v000` contain `f a a`.
Only `wide` needs `b`. Each of the next 400 declarations supplies the
previous result to both inputs of `f`. Checking the shared terms must
neither require `b` throughout the chain nor exhaust the call stack.

| Byte | Change | Exit and stdout |
| --- | --- | --- |
| 0, 15 | Unchanged, or reverse the grants of `both` | 0, K |
| 1, 2 | Drop the grant of `a` or `via` | 1, E38@4 or E38@51 and LF |
| 3, 4, 7 | Omit, replace or duplicate the grant of `used` | 1, E38@121 and LF |
| 5 | Drop one grant of `both` | 1, E38@140 and LF |
| 6, 11 | Give `clean` a grant or an application | 1, E38@162 and LF |
| 8, 12–14 | Lose, cycle or duplicate the application of `low`, or change its grant | 1, E38@236 and LF |
| 9 | Give `high` the instance at level zero | 1, E38@266 and LF |
| 10 | Lose the instance inherited by `alias` | 1, E38@303 and LF |
| 16, 17 | Complete `midway` too soon or drop the instance of `done` | 1, E38@379 or E38@400 and LF |
| 18, 19 | Drop the grant of `erased` or `diamond` | 1, E38@457 or E38@480 and LF |
| 20, 21 | Lose the reference in `direct` or in the body of `sealed` | 1, E38@507 or E38@523 and LF |
| 22 | Lose the selected proof in `inserted` | 1, E38@554 and LF |
| 23, 24 | Lose the ignored argument of `erased` or `prefix` | 1, E38@457 or E38@640 and LF |
| 25, 26 | Omit the uses in `pair` or in the domain of `in_type` | 1, E38@577 or E38@668 and LF |
| 27, 28 | Lose the proof under a binder in `nested` or the axiom head in `alias` | 1, E38@702 or E38@303 and LF |
| 29 | Remove only the reference event of `direct` | 1, E38@507 and LF |
| 30 | Remove the reference to `boxed` and its level-zero instance from `mixed` | 1, E38@771 and LF |
| 31 | Check the unchanged chain with shared arguments | 0, K |
