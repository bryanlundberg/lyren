# Changing the usage of an input

The kernel has a [rule](../../../lyren/.x/spec/12-kernel.md#usage-in-a-normal-form) for
the usage that an input states. A source with a wrong one never gets there, since the
checker counts first and reports E49. So the
[kernel probe](mutations.md) first checks a program. Rows 0 to 167
add a usage to an unrestricted input of its last function and to
the stated type. Later rows change [source counts](#source-counts)
and [individual uses](#individual-uses).

The first 168 rows in
[cases.uses.lyr](../../../lyren/compiler/dependent/tests/cases.uses.lyr) use 35
programs with a letter each, a to z and then A to I. A row has three characters:

- the letter of the program,
- the place of the input behind `(q : usage) (z : forall (v @ 0 : nat) -> nat)`,
- the new usage, which is 0, 1 or 2 for q.

The byte is the number of the row. The kernel accepts bytes 0 to 56, the rows of
`accepted`, and refuses bytes 57 to 167, those of `refused`, with E38@418. The last two
are about a sum, so their error stands at its name (E38@4). Four places have a meaning
of their own:

- `n` is the last input with a key that is younger than the call that holds it.
- `c` is no input of the function but that of a call which has already computed.
- `w` is an erased input that goes through two calls of a function, whose own input has
  the usage 2^16 or 10^9. No source has such a usage.
- `s` is the parameter of the sum t.

These rows give another answer if the kernel lacks a part of the rule:

| Part | Rows |
| --- | --- |
| A use at 1, and at q | a00, a11, n22 and n32 |
| Two uses are too many | m21, m41, n62, o01 |
| Sums and products count both sides, and a sum the part that has most | a00 to a40, m41, r01 |
| The inputs, results, carriers and ends of types that are values, at any multiplier | b00 to b61 |
| An inner input is in scope, with its usage | v00, on1 |
| The motive of a path induction, but the method and the path once | c20, c21, c31, c41 |
| Methods and element of an induction, many times | d00 to d21, e10 to e21, f10 to f31 |
| The motive of an induction only over a sum with paths | e00, e01 and x00 against f00, x10 and x11 |
| Paths and their points | g20, h30, s20 |
| A projection, only for an erased input | g30 and s30 against s31 |
| The line of a transport if it varies | h20, h30 and s20 against t31, t41, u41 and u51 |
| The element of a transport, the sides and base of a composition | h40, i10, i40, i50 |
| Nothing that moves, for any other input | h31, t31 |
| The map and proofs of a glued type, but not its two types | j20 to j60 against j00 and j10 |
| The same where they take an element of that type to its base | l20 to l60 against l00 and l10 |
| The base and points of a glued element, and taking one apart | k70, k80, k90, l90 |
| The ends of a path whose dimension moves another path too | A10, A20, A11, G10 and H10 |
| The same with the clause around it, or a face, as the other thing | B10, B20, D80 |
| One path at two places, also as two records | C10, C20, I10, I20 |
| Each side of a composition for itself, with its faces | i11, i20, i30 |
| The types of a glued type if they move with a dimension | E30 and F30 against D00, D10 and j00 |
| These ends at `@ 1` too, in what a path moves and below a projection | G11 and H11 against h31, s31 and t31 |
| The usage of the input that takes an argument | m31, n31, n42 and q00 against n22, n32 and n51 |
| No proof of an order | p00, p10, p20, p21 |
| The parameters of a sum as arguments of a constructor, but not its payload | y00 and y01 against y10 and y11 |
| No reliance on the order of keys if byte 25 is set | on0 |
| The input of a call that has computed | wc1 |
| No numeral but 0 and 1 as a multiplier, since a product can wrap around to 0 | ow0, ow1 |
| No usage for the parameter of a sum, whose constructors can use it as a type | ys0, ys1 |
| One record at two multipliers | z01 |

Program r is `x * (y + 1) + w + w`, and its normal form `x * y + x + 2 * w`. So the
kernel has to accept r01, where computing has copied x. It accepts r21 too, although the
source has w twice. The original input had no usage to check against
a source count. These rows borrow the numeral in the domain of z so
that changing it leaves the source obligations of the clause intact.

## Source counts

Rows 168 to 184 start with a restricted input. Checking each local
entry against its key happens during preparation. A mismatch here
gives E38@0 before any declaration supplies an error position.
Each unchanged control gives K.

| Byte | Change or control |
| --- | --- |
| 168, 169 | Keep a single use in `x * 0` and `x * (y + 1)` |
| 170, 171 | Keep a use under a signature and one at multiplier q |
| 172, 173 | Replace the count of one in 168 with zero or two |
| 174 | Lose the count in 170 |
| 175 | Record one use of an erased input |
| 176 | Substitute one for q in 171 |
| 177, 178 | Change the usage of 168 to zero or remove it |
| 179–181 | Put an out-of-range word in the count, key or usage |
| 182 | Keep an unused proof of an order |
| 183, 184 | Keep or lose a use of an implicit input supplied by a signature |

## Individual uses

Rows 185 to 200 keep the local count. The kernel checks the
[occurrence records](../../../lyren/compiler/dependent/trusted.md#source-demand)
in both directions. The four unchanged controls give K. All other
rows give E38@0 during preparation.

| Byte | Change or control |
| --- | --- |
| 185 | Add a second use of x in a body that reduces to zero |
| 186 | Remove both the use and its link from the local |
| 187 | Give a single use an unrestricted multiplier |
| 188 | Record the key of y for a use of x with the same domain and usage |
| 189 | Point outside the arena for the owner of a use |
| 190 | Link an erased input to a runtime use |
| 191 | Put an out-of-range address in the local's link |
| 192 | Remove the mark from the local alone |
| 193, 194 | Keep or erase the multiplier on the type t inserted in `k v` |
| 195 | Keep two inputs with the same name and distinct keys |
| 196 | Pass an erased input to another erased input |
| 197 | Replace the symbolic multiplier q by one on the use alone |
| 198 | Change the tag of the use while the local still points to it |
| 199, 200 | Keep the multiplier q or substitute the other usage parameter r |

## Runtime lookups and argument products

Rows 201 to 208 keep the normal form. Rows 209 to 212 supply a wrong
product directly to the check that runs before the argument is used.
Rows 204 to 207 give K. The other eight give E38@0.

| Byte | Change or control |
| --- | --- |
| 201 | Remove the event, link and count for x in `x * 0` and set its usage to zero |
| 202, 203 | Report zero or two runtime lookups for a single use |
| 204 | Keep an unused erased input |
| 205 | Apply f twice in `f (f x)` at the same symbolic usage q |
| 206 | Pass `f x` to an erased input when f takes an unrestricted argument |
| 207 | Pass an erased input to one with an inferred zero |
| 208 | Remove the lookup mark for the inserted type in row 193 |
| 209, 210 | Claim zero for 1 times 1 or one for 0 times 1 |
| 211 | Give 1 times q the other parameter r |
| 212 | Give r times q the parameter q instead of unrestricted |

## Lexical scope and nested multipliers

Rows 213 to 235 exercise the [checks during elaboration](../../../lyren/compiler/dependent/trusted.md#source-demand).
The name tests use the spelling of x with the hash of y. Both have the
same type and usage. The controls give K and the faults give E38@0.

| Byte | Change or control |
| --- | --- |
| 213 | Enter an erased argument from q and restore q |
| 214, 215 | Change zero to q or one inside the argument |
| 216, 217 | Change the restored q to zero or one |
| 218 | Find x behind y even with the wrong hash |
| 219, 220 | Miss x or supply y in its place |
| 221, 222 | Supply the hidden x or the nearer x |
| 223, 224 | Find the original key in an inserted term or miss it |
| 225, 226 | Report no local y or supply x where only x is in scope |
| 227, 228 | After looking up y and x, return x or y for the spelling x |
| 229, 230 | Extend that scope with a nearer x and supply the new or old binding |
| 231 | Find the original key through the new binding |
| 232 | Find y again after looking up x |
| 233 | Enter a context at r from q and restore q |
| 234, 235 | Use q inside the context at r or leave r in place of q after return |

To reproduce a missed lookup, replace `terms.lookup b env 0 term` in
`synthesize` with zero in a test build. Check
`let x : nat := 3 let main := | (x @ 0 : nat) -> x * 0`. For a bad
restore, separately make `pop` store zero and check
`let main := | (x @ 0 : nat) -> (| (v @ 0 : nat) : nat -> 0) x + x * 0`.
Both faults give E38@0. Without the faults E49 points to the binder.

## Bindings and visits

Rows 236 to 254 exercise the [source checks](../../../lyren/compiler/dependent/trusted.md#source-demand).
Rows 236, 242, 244 and 249 give K. The other rows give E38@0.

| Byte | Change or control |
| --- | --- |
| 236 | Extend the scope of x with y |
| 237, 238 | Omit the cell or give it the name of x |
| 239, 240 | Supply the wrong local or the wrong previous scope |
| 241 | Give the name x to a cell whose local has a key for y |
| 242 | Keep the scope for an unnamed arrow |
| 243 | Use the local entry itself as a cell |
| 244 | Visit both operands of a product |
| 245 | Visit the right operand twice and omit the left |
| 246 | Check the product once, then skip its left operand on a second check |
| 247, 248 | Omit the right operand of a sum or a pair |
| 249 | Visit both components of a pair with a label on the last one |
| 250, 251 | Omit the right operand of an order or an equality |
| 252, 253 | Skip the operand of a projection or the head of a call |
| 254 | Skip the body after its result annotation |

In separate test builds make each of these changes. The unmodified
checker gives E49 at x. The damaged checker should give E38@0, even
though the value alone would pass.

- In `bound` return `env` for a named binder. Check
  `let x : nat := 3 let main := | (x @ 0 : nat) -> x * 0`.
- In `computed` read the second operand twice. Check
  `let main := | (x @ 0 : nat) -> (x + 1) * 0`.
- In `plain` infer the first component twice. Check
  `let main := | (x @ 0 : nat) -> (3, x).0`.
- In the `is_whole` branch of `term_under` pass `second b term`
  to `check.checked`. Check
  `let main : forall (x @ 0 : nat) -> nat := | x -> x * 0`.
- In `argument` pass `second b value` in place of `value` to `checked`.
  Check `let k := | (v @ 1 : nat) -> v * 0` followed by
  `let main := | (x @ 0 : nat) -> k (x * 0)`.

## Active scope and call arguments

The [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr)
starts its own numbering. It checks a declaration with inputs x and y,
preceded in bytes 0–25 by a sum that uses both parameters. Each change
below gives E38@0 except the controls 0, 9, 15, 17, 19, 20, 22, 23 and
200, which give K.

| Byte | Change or control |
| --- | --- |
| 0 | Visit a literal under both names and again after leaving y |
| 1, 2 | Visit it under x alone or under no name |
| 3 | Substitute a different cell with the same fields |
| 4, 5 | Observe x under the outer scope or spend it in the empty scope |
| 6, 7 | Enter or leave a binder from the wrong scope |
| 8 | Restore the empty scope instead of the one with x |
| 9 | Copy the locals and add the inserted level at the end |
| 10, 11 | Omit the level or the first local |
| 12, 13 | Substitute the entry or the name in the first cell |
| 14 | Change the scope when no level was inserted |
| 15, 16 | Visit a positional argument or skip it |
| 17, 18 | Visit a named value or another literal with the same value |
| 19, 20 | Leave an explicit level or a dimension to its own reader |
| 21 | Skip the motive passed to `elim` |
| 22 | Supply the named level |
| 23, 24 | Skip the implicit level and visit or omit the supplied type |
| 25 | Omit the type under the last label of a pair type |
| 200, 201 | Spend x at multiplier zero under the active scope or the outer scope alone |

For a test build, pass the outer `env` to `clause_body` in `bound`.
The new cell is correct but `let x : nat := 3 let main := | (x @ 0 : nat) -> x * 0`
would then use the global. Separately, infer `second b arg` instead of
`arg` in `inferred_call`. Check `let k := | {a : type 0} (v @ 1 : a) -> v`
followed by `let main := | (x @ 0 : nat) -> k (x * 0)`. The healthy checker
gives E49 at x in each case. Each faulty build should give E38@0.

## Inferred erasure

In the [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr)
each even byte from 26 to 60 keeps the original evidence and gives K.
The next byte makes one of the changes below and gives E38@0.

| Bytes | Change in the second run |
| --- | --- |
| 26–27 | Infer zero for x in `x * 0` |
| 28–29 | Infer zero for x in `(3, x).0` |
| 30–31 | Infer zero for x in `x * 0` under a declared signature |
| 32–33 | Infer zero for the implicit x in `x * 0` |
| 34–35 | Infer zero after two uses that both disappear |
| 36–37 | Infer zero for a type passed as an inserted argument |
| 38–39 | Mark an input with a written `@ 1` as inferred zero |
| 40–41 | Give x a nonzero count when passed only to an erased input |
| 42–43 | Give x a nonzero count when named only in a domain |
| 44–45 | Restore the left arm's zero when the right arm needs x |
| 46–47 | Clear the count of x in `x * 0` |
| 48–49 | Clear the same count and infer zero too |
| 50–51 | Infer zero for an endpoint when two paths share a dimension |
| 52–53 | Change the left arm only during dispatch and restore it before replay |
| 54–55 | Charge an endpoint when only one path takes the dimension |
| 56–57 | Add an inferred zero while copying a used input |
| 58–59 | Lose the inferred zero on a fresh implicit key |
| 60–61 | Lose the braces while keeping the inferred zero |

In a test build of `bound`, replace `usage + third b local = 0` with
`usage = 0`. Check `let main := | (x @ 0 : nat) -> (| (v : nat) : nat -> v * 0) x`.
The healthy checker reports E49 at x. The faulty build must give
E38@0. With `0` for `v * 0`, both accept the program.

For a separate test build, omit the call to `shared_zero` in `split_input`.
Use `(| (v : nat) (u : u32) : nat -> 0 | (v : nat) (b : bool) -> v * 0) x true`
as the body of the same outer clause. The answers should be the same.
The [check at dispatch](../../../lyren/compiler/dependent/trusted.md#inferred-erasure)
matters because the overload itself disappears.

For a partial application, change the byte written by `fresh_key` to
`braces b old + 2` in a test build. Use `(| (n v : nat) : nat -> v * 0) 3 x`
as the body. The healthy checker reports E49 at x and the faulty one
must give E38@0. With `0` as the inner body both should pass.

## Written quantities

In the [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr),
the group `(x @ (0) y @ 1 z : nat)` shares a type. Only y occurs in
`y * 0`. A later input f has type `forall (v @ q : nat) -> nat`.
The probe reads the original binders again and calls
[`verify_written`](../../../lyren/compiler/dependent/trusted.md#written-quantities)
with a key and the preceding scope. From byte 80 it copies the keys
with `kernel_uses.fresh_key`. Each even byte gives K. The next byte changes
one part and must give E38@0.

| Bytes | Change in the second run |
| --- | --- |
| 62–63 | Drop the parenthesized zero on x |
| 64–65 | Drop the one on y |
| 66–67 | Give x the one from y |
| 68–69 | Give z the zero from x |
| 70–71 | Use the other usage parameter r for v |
| 72–73 | With r named q in the nearer cell, keep the outer q |
| 74–75 | Give the nearer q type nat and keep its value |
| 76–77 | Drop the usage on v |
| 78–79 | Keep the key of q but remove it from scope |
| 80–81 | Replace one by zero when copying y |
| 82–83 | Replace zero by one when copying x |
| 84–85 | Add zero when copying z |
| 86–87 | Drop zero when copying x |
| 88–89 | Drop q instead of replacing it with a fresh parameter |

In a test build, make the numeral arm of `terms.usage_of` return 0.
Check `let main := | (x @ 0 : nat) : nat -> x * 0`, then use `@ 1`
with bodies `0` and `x * 0 + x * 0`. The healthy checker gives E49@15
on all three. The faulty build must give E38@0, even for the valid
bodies `0` at zero and `x * 0` at one. Omitting `@ 0` in the first
program must pass both builds.

For a separate test build, return `first b (second b env)` instead of
`first b entry` in the arm for type 35. In
`let main := | (q r : usage) (f : forall (v @ q : nat) -> nat) -> 0`,
this chooses r. Expect E38@0. The healthy build accepts it, and both
builds accept the program with `@ r`.

In a third build, make `fresh_key` store a new numeral zero whenever
the incoming usage is a numeral. Check
`let main := | (x @ 0 : nat) -> (| (n : nat) (v @ 1 : nat) : nat -> v * 0) 3 x`.
Applying the inner function to 3 renews the key of v. Expect E49@15
in the healthy build and E38@0 in the faulty one. Remove `(n : nat)`
and the argument 3 and both must give E49@15.

## Symbolic substitution

The [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr)
opens the usage of v from the same example. The keys q and r are the
two parameters of type `usage`. A fresh key p has the same spelling as q.
Each run first checks `subst` against the expected key. The even byte
then supplies that key to [`fresh_key`](../../../lyren/compiler/dependent/trusted.md#symbolic-substitution)
and expects K. The odd byte supplies the last column and expects E38@0.
The probe discards the synthetic calls before replaying the original unit.

| Bytes | Environment in search order | Expected | Wrong |
| --- | --- | --- | --- |
| 88–89 | q maps to p | p | Absent |
| 90–91 | Empty | q | Literal zero |
| 92–93 | q maps to r | r | q |
| 94–95 | q maps to r | r | Literal zero |
| 96–97 | Only r maps to p | q | p |
| 98–99 | q maps to p before another binding of q to r | p | r |
| 100–101 | q maps to r and r to p | r | p |
| 102–103 | Call binding q to r | r | q |
| 104–105 | Call binding r to p, with a binding for q in the evidence slot | q | r |
| 106–107 | r maps to p before a call binding q to r | r | p |
| 108–109 | Three other bindings before q maps to r | r | q |

In a test build of `substitution.rebind`, make `usage` a new
`node b 2 0 0 0 0` when `tag_of b raw = 1`. Check
`let main := | (q : usage) (f : forall (p : usage) (v @ p : nat) -> nat) (x @ 0 : nat) -> f q x`.
The healthy checker gives E49@73 and accepts `x @ q` instead.
The faulty build must give E38@0 in both cases. Keeping `x @ 0`
and changing `v @ p` to `v @ 0` must pass in both builds.

## Argument bindings

The [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr)
binds q to r. Each even byte from 110 to 130 checks a correct record and
gives K. The following byte changes one part before
[`verify_argument` or `verify_call`](../../../lyren/compiler/dependent/trusted.md#argument-bindings)
reads it and must give E38@0. The probe restores the cursor before
replay since the synthetic calls have no result.

| Bytes | Change in the second run |
| --- | --- |
| 110–111 | Put a literal zero in the binding instead of r |
| 112–113 | Use a fresh key with the same spelling as q |
| 114–115 | Lose the previous binding |
| 116–117 | Attach an extra binding |
| 118–119 | Mark the binding as a call |
| 120–121 | Omit the entire binding |
| 122–123 | Save a call with zero in place of r |
| 124–125 | Save the next lambda as the head |
| 126–127 | Fill the result slot before substitution |
| 128–129 | Mark the call as a binding |
| 130–131 | Drop the prefix of a delayed call |

Bytes 132–134 leave no space for another arena record. Open a function
type with input q and argument r. The results `nat` and `usage` must
each keep their identity and give K. The result
`forall (v @ q : nat) -> nat` still needs a binding. Expect E39@94,
the original allocation error at the end of the source.

In a test build of `kernel_calls.bind_argument`, when the binder's domain
has tag 35, write a new `node b 2 0 0 0 0` instead of `arg` into the
cell of tag 25. Keep the original `arg` for verification. Check
`let main := | (q : usage) (f : forall (p : usage) (v @ p : nat) -> nat) (x @ 0 : nat) -> f q x`.
Expect E49@73 in the healthy build and E38@0 with the fault. The
healthy build accepts `x @ q` instead. The faulty one must still give
E38@0. With `v @ 0`, the binding is unused, but a wrong argument
must still give E38@0.

## Renaming under a binder

In the [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr),
open `forall (r q : usage) (v @ q : nat) -> nat` at zero. Byte 135
leaves room for the binding of r and the fresh key for q. The next
binding must fail with E39@94. Byte 136 leaves six records, enough
for both bindings, two fresh keys and two function types. It requires
the usage of v to be the new q and gives K.

Bytes 137–149 check [the replacement for q](../../../lyren/compiler/dependent/trusted.md#renaming-under-a-binder).
Even bytes give K. Odd bytes give E38@0.

| Bytes | Domain | Correct value | Wrong value |
| --- | --- | --- | --- |
| 137–141 | usage | Fresh key | Zero, old key or a level |
| 142–149 | level | Fresh key at offset zero | Bare key, old base, offset one or a nonempty last field |

In a test build of `substitution.rebind`, pass `node b 2 0 0 0 0`
instead of `parameter b key domain` to `rebind_body` for domain
tag 35. Check
`let main := | (q : usage) (f : forall (n : nat) (p : usage) (v @ p : nat) -> nat) (x @ 0 : nat) -> f 1 q x`
and then replace `x @ 0` by `x @ q`.
Expect E49@83 then acceptance in the healthy build and E38@0 twice
with the fault. Remove `(n : nat) ` and the argument `1 ` to bypass
that renaming. Both builds must give E49@73 then accept.

To check stack use, replace `(n : nat) ` with 180 inputs `(a0 : nat) `
through `(a179 : nat) ` and supply 180 copies of `1 ` before q.
Request D gives E39@4 at the declaration. Moving the limit to the
kernel changes the offset to the end of the unit.

## Comparing two binders

In the [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr),
rename q on the left and r on the right to one fresh key. Each side
already maps the other name to zero. Byte 150 leaves two records and
checks all four lookups. It gives K. Byte 152 leaves room for only the
left binding and gives E39@94. Bytes 151 and 153 pass zero or a different
fresh key as the common parameter. Both must give E38@0.

For a source check, use this single line without a trailing newline.

`let main := | (f : forall (p : usage) (v @ p : nat) -> nat) (g : (forall (q : usage) (w @ 0 : nat) -> nat) -> nat) -> g f`

Request D gives E37@120. Changing `w @ 0` to `w @ q` makes the types
agree. Starting from that version, change `v @ p` to `v @ 0` to get
E37@120 again. In a test build of `substitution.compare_bodies`, set
`arg` to `node b 2 0 0 0 0` when the domain has tag 35. Keep the
saved cursor. Without the [comparison check](../../../lyren/compiler/dependent/trusted.md#comparing-two-binders)
all three pass. With it all three give E38@0. In separate builds
replace just the left or right cell's argument in `kernel_calls.bind_both`
by that zero. Each fault must still give E38@0.

### A variable from outside

In the same probe, bytes 174–179 change the key itself. Even bytes
give K. Reusing q or r (175 and 177) or putting a numeral at the
saved cursor (179) must give E38@0.

`let main := | (r : usage) (f : forall (p : usage) (v @ p : nat) -> nat) (g : (forall (q : usage) (w @ r : nat) -> nat) -> nat) -> g f`

Expect E37@132 at f. Changing `w @ r` to `w @ q` makes the types agree,
as does changing just `v @ p` to `v @ r`. See TYP.USAGE.037 in
[annotations](../../../lyren/.x/tests/types/usage/annotations.lyr)
and TYP.USAGE.038–039 in
[rejections](../../../lyren/.x/tests/types/usage/rejections.lyr).

In a test build of `substitution.compare_bodies`, when the domain has
tag 35, replace `fresh b` with `second b (first b (third b y))`.
This uses r as the common key. Both bindings agree on it, but it
predates the saved cursor. Expect E38@0. Repeat with x in place of y
and the usages `v @ r` and `w @ q` for the other direction.

### Comparing with a full arena

Bytes 180–187 leave no room for a key. The probe checks the answer
to each comparison and gives K, except where allocation must fail.

| Bytes | Bodies or inputs | Expected comparison |
| --- | --- | --- |
| 180 | Each clause returns its own input | Equal |
| 181–182 | Separate records for the same `nat` or `usage` result | Equal |
| 183 | x bound on the left and free on the right | E39@94 |
| 184–185 | `nat` and `usage` in either order | Unequal |
| 186–187 | Same result with different input usages or domains | Unequal |

Byte 202 leaves no room for a key and compares two functions with the
same earlier result `nat -> nat`. Both inputs are `nat`, so it gives K.
Byte 203 sets the unordered graph flag. The result now needs opening,
which gives E39@30. Byte 204 reverses byte 183 with enough room to open
both bodies. The shared x is free on the left and bound on the right.
The probe gives K only if conversion distinguishes the two clauses.

### Repeated type parameters

[Record case 64](../../../lyren/compiler/dependent/tests/cases.records.lyr)
compares `forall (p : type 0) -> p -> p -> p` with a copy binding q in a
full arena. The result must be equality. Cases 65–69 allow space to open
the binders. Each expects inequality after one change to the copy.

| Byte | Change |
| --- | --- |
| 65–66 | Use the free p in the last input or the result |
| 67–68 | Give the last input braces or a written usage |
| 69 | Give the last input the key q, capturing the result |

Case 70 makes the same full-arena comparison with `(p, p, p)` and
`(q, q, q)` after the leading parameter. Cases 71–79 each change the
right pair and require inequality with space for ordinary conversion.

| Byte | Change |
| --- | --- |
| 71–72 | Label the middle or last component |
| 73–74 | Use the free p in the middle or last component |
| 75 | Give the inner pair the key q, capturing the last use |
| 76–78 | Use an arrow inside the pair, omit a component or use two arrows |
| 79 | Mark the inner key with braces |

Case 80 compares `p -> (nat, p -> bool)` with a copy over q in a full
arena. Each step must have the same form and each leaf must refer to
its own parameter or be the same primitive on both sides. Cases 81–88
make one change each and leave room for conversion to find inequality.

| Byte | Change |
| --- | --- |
| 81 | Replace the pair with an arrow |
| 82 | Change the first component from nat to usage |
| 83 | Use free p as the last input |
| 84 | Change the result from bool to u32 |
| 85–86 | Capture q in the pair or label its first component |
| 87 | Change the first input from q to bool |
| 88 | Write a usage on the last input |

Case 89 compares `p -> (p, p)` with a copy over q in a full arena.
Case 90 must fail equality when the pair key q captures the last use.

Case 91 compares `{x : p} -> (l : p, r : p)` with a copy over q in a
full arena. Renaming x preserves equality. Cases 92–95 change or drop
the first or last label. Cases 96–98 remove the braces, write a usage
or leave p free in the result. Each change must break equality.

Case 99 compares `{x @ 0 : p} -> (y @ 1 : p) -> p` with a copy over q in
a full arena. Cases 100–105 omit, flip or replace either usage with a
variable. Case 106 leaves p free. Only 99 expects equality.

For a larger check, start with these declarations.

```lyren
let step :=
  | (a : type 0) (b : type 0) : type 0 -> (a -> b)

let twice :=
  | (g : type 0 -> type 0) (a : type 0) : type 0 -> g (g a)
```

Write `grow a` for eight nested applications of `twice` to `(step a)`.
Expand it in `let left := forall (a : type 0) -> grow a (grow a a)`
and `let right := forall (b : type 0) -> twice (grow b) b`. Both types
take 512 inputs after the parameter. Append
`let f0 := | (x : left) : right -> x` through `f159` in order.
The D request must succeed. Replacing the final b in `right` with
`bool` must give E38 at the returned x of `f0`.

Repeat with `(a, b)` in place of `(a -> b)` in `step`. This builds a
pair with 513 components, all of the same type. The positive and
negative D requests must give the same verdicts as for arrows.

For a chain of 256 arrows alternating with 256 pairs, use
`(a -> (a, b))` in `step` and seven applications of `twice` in `grow`.
Use `bool` as the final argument of both types in place of a and b.
The 160 declarations must check and export. Changing only the right
result to `u32` must give E38 at the first returned x.
Repeat with `({x : a} -> (l : a, r : b))` or `((x @ 1 : a) -> (y @ 0 : a) -> b)`.

### Nested function types

Bytes 188–191 leave three records for a common variable and the two
bindings. Bytes 188 and 189 use the outer input as the usage of the
next input. Bytes 190 and 191 use it as the next domain. On each odd
byte the right side refers to a free variable instead. The probe expects
equality only on the even bytes and gives K for all four checks.
Byte 192 repeats 188 with room for two records and gives E39@94.

For a longer comparison, send this line to the dependent checker.

`let main := | (r : usage) (f : forall (p0 p1 : usage) (v @ p0 : nat) -> nat) (g : (forall (q0 q1 : usage) (w @ q0 : nat) -> nat) -> nat) -> g f`

Extend both groups in order through p127 and q127, with single spaces
and no trailing newline. Both uses refer to the first input, so the
call checks. Changing `w @ q0` to `w @ q1` gives E37@1190 at f.
To count allocations in a separate build, emit the tag once per successful
call to [`node`](../../../lyren/compiler/dependent/arena.lyr). The count
includes elaboration and kernel checks.

### Nested pair types

Bytes 193–199 compare two copies of `(x : type 0, q : x, r : nat)`
with distinct keys for x. Byte 193 fills the arena. The rest leave
three records. All give K if the comparison agrees with the probe.
Only 193 and 194 expect equality. Bytes 195 and 196 rename q or r, 197 and 198
drop one label, and 199 uses a free type in place of x for q.
See also [PRF.PAIR.027–029](../../../lyren/.x/tests/evidence/pairs/structures.lyr)
for a pair where both fields use the first type.

To measure a longer example, send the following line as one unit.

`let main := | (t : type 0) (v : (a : type 0, x0 : a, x1 : a, z : a)) (g : (a : type 0, x0 : a, x1 : a, z : a) -> nat) -> g v`

Extend both sequences through x127 in order, keeping a comma and a
space between fields and no trailing newline. The unit checks. Change
only the last `z : a` to `z : t` to get E37 at v. Count allocations
as for [function types](#nested-function-types) above.

## Function eta

The [scopes probe](../../../lyren/compiler/dependent/tests/cases.scopes.lyr)
leaves no space for another record before it compares the two sides.
Bytes 154 and 156 compare `| x -> f x` with f in both orders and give K.
Bytes 155 and 157 change the head or argument. Byte 158 uses a partial
application as the function and 159 uses x itself. All four need a fresh
key and give E39@94.

Bytes 160–173 check [the two uses of the new input](../../../lyren/compiler/dependent/trusted.md#function-eta).
Even bytes give K with a nonempty application cache field. Odd bytes
give E38@0.

| Bytes | Change |
| --- | --- |
| 160–161 | Give both sides zero instead of the new variable |
| 162–163 | Give only the application zero |
| 164–165 | Apply a different function |
| 166–167 | Use a binding as the application |
| 168–169 | Put zero in the clause's binding alone |
| 170–171 | Reuse the clause's old variable on both sides |
| 172–173 | Allocate a numeral at the address of the new variable |

Check these sources separately, each on one line without a trailing LF.

- `let main := | (f : nat -> nat) : (| (x : nat) -> f 0) = f -> refl`
  gives E38@61. With `f x` it passes. In a test build of
  `kernel_calls.same_at_input`, set `arg` to `node b 2 0 0 0 0`.
  The first check must give E38@0. The second still passes without
  making an argument.
- `let main := | (f : nat -> nat -> nat) (n : nat) : f n = (| (x : nat) -> f n n) -> refl`
  gives E38@82. With `f n x` it passes. In a separate build use
  `second b fn` in place of `fresh b` when fn has tag 10. Both checks
  must give E38@0, including with the two sides exchanged.

See also the [source cases](../../../lyren/.x/tests/evidence/functions/eta.lyr).

## Normal form sharing

The kernel keeps the count of each part in a cell, since records are shared. Without
cells the 40 levels of `shared_counts` in [shared.lyr](shared.lyr) run out of fuel. A cell
is for one term, scope and multiplier. If all cells share one slot of the table, these
rows also notice a missing comparison of any of the three.

Four parts have no row. The kernel skips a term that is older than the input, which only
saves time. It does not trust a slot of the table that names a record that is gone, which
no row reaches. It takes an argument at any multiplier if the head of the call has no
known type, which no evidence that passed the other checks has. It uses the ends of a path
at a dimension from outside of the function, whose clause it does not see.

The rows have small programs. To look for a sound program that the kernel refuses, compare
it with a kernel without the rule on drawn programs, where each input gets the strictest
usage that the checker takes. Draw sums with parameters and indices, paths between types
and opaque functions too. The parameter in program y came from a
[row of the elaborator](erasure.lyr), not from the first programs drawn.
