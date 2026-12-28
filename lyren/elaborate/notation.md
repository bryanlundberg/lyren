# Grouping, expansion and selection

Save either example as `example.lyr`. Run it with
`lyr exec --dialect full example.lyr`.

## An interval test

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)

let band := precedence (above := sum, below := product, associativity := nonassoc)

let (_ ∈ _ to _) := mixfix band contains

let contains : u32 -> u32 -> u32 -> bool :=
  | x low high -> match low ≤ x with
    | true  -> x ≤ high
    | false -> false

let twice := macro (| (x : u32) : u32 -> x + x)

let main :=
  | () -> (twice 4 ∈ 3 to 9, twice 5 ∈ 3 to 9)
```

The two results are `(true, false)`. To read the first one, follow the
three decisions the compiler makes.

1. The [header pass](../syntax/fixity.lyr) orders `band` between `sum` and `product`.
   Application binds more tightly, so the first hole contains `twice 4`.
   The word `to` ends the second hole. The call has the same three inputs
   as `contains (twice 4) 3 9`.
2. [Expansion](expand.lyr) binds `4` to a fresh typed local and adds that
   local to itself. A second local checks the result type. The argument
   still runs exactly once when it has an effect or the body ignores it.
3. The ordinary checker sees the resulting expression. The two bounds
   include their endpoints. Eight falls inside the interval, ten outside.

A use of `(_ ∈ _ to _)` gives the function itself. The continuation word
has its usual meaning elsewhere. Write `operator band combine` for a
two-hole spelling such as `(_⊗_)`. One spelling always has one target.
Overload the target to support more input types.

The [bar rule](../.x/spec/05-bars.md) still applies in a middle hole.
In `(x ∈ a | b to high)`, the lower bound is the bitwise OR of `a` and `b`.
At the outer depth of a clause body, a bare bar ends the clause.

## One name, two inputs

```lyren
let env.core.bool.(bool, true)
let env.core.num.(u8, u32)

let apply : (a -> a -> b) -> a -> b :=
  | f x -> f x x

let combine :=
  | (x y : u8)  : bool -> true
  | (x y : u32) : u32  -> x + y

let main :=
  | () -> (apply combine (u8 7), apply combine (u32 7))
```

This returns `(true, 14)`. The final argument fixes `a` in each call.
[Callback checking](callbacks.lyr) can then select the corresponding
clause of `combine` by its input. The result type follows from that choice.
Writing a result type cannot select between ambiguous inputs. Evaluation
keeps its source order. Parentheses around `apply combine` would close
that application before the argument that resolves the choice arrives.

## What runs today

The full front end accepts top-level notation in one unit that imports nothing but words
of [env.core](modules.md#declared-words). No such import may bind the name of a group or
of a descriptor, as `sum` or `left`.
Each group names one lower and one upper bound. It can refer to a later
group. The parser checks transitive reachability and rejects cycles.
Two distinct groups between the same bounds have no relative order.
Use parentheses when that order would change the tree. A group marked
`nonassoc` also needs parentheses for repeated uses.

There is space for 24 groups and 32 fresh mathematical symbols in
U+2200–U+22FF or U+2A00–U+2AFF. Each mixfix symbol can introduce one to
six continuation words. The target must directly declare a function
with one input per hole in every clause, including when the operator is
unused. Built-in signs keep their grammar. Local syntax
declarations and imported groups remain open work.

## What the errors say

The first rule that a unit breaks is N29, at the token that breaks it. No
other syntax error shows until it is repaired, since the rest of the tree
depends on the operators.

| Input | N29 stands at |
| --- | --- |
| A group that is above itself through the groups it names | its `precedence` |
| `1 ⊗ 2 ⊙ 3` for two groups without an order | the second operator |
| `1 ⊗ 2 ⊗ 3` for a group marked `nonassoc` | the second operator |
| `x ∈ 3` without the `to` of its pattern, also if the next declaration is `let to` | the sign |
| A second declaration of one sign | its sign |
| `(_:=_)`, `(_ + _)` or another token of the grammar as an operator | the token |
| A declaration of an operator inside an expression | its sign |
| A sign that no declaration makes an operator, beside others that are | the sign |
| A target that is no function with one input per hole | its name |
| A group that no declaration gives | its name |
| `(_∈_to_)`, which reads as the sign and the name `_to_` | its parenthesis |

[break_rule](../syntax/expressions.lyr) keeps the rule and its span while the
unit is read. The parse filter puts them in front of the declarations of the
tree as an error node, and [notations.lyr](../lsp/notations.lyr) has the
messages. A unit that shadows a descriptor or imports another module gets the
errors of a unit without operators.

The checker does not take every N29 for a rejection, since some of these rules also stop
a valid unit that the parser does not read yet. Two modules of a unit may each declare
`⊗`, for example. So [refuse_recovered](refusals.lyr) answers `rejected operator` at the
token only for a cycle, two groups without an order, a repeated `nonassoc` operator and
a token of the grammar, which [chapter
02](../.x/spec/02-language.md#declaring-operator-groups) forbids. Every other row stays
`unsupported tree`.

The header pass has to know what each name in a group means before it judges the order,
so these units are `unsupported tree` as well:

- A declaration inside a block may give a sign another group.
- A binding of `sum`, `left` or another descriptor changes its meaning, with any scope,
  as `let {self} sum := top`.
- A top-level pattern that is no name may bind such a name.
- A constructor may be named `precedence`. Its values are no groups.

[Groups](../.x/tests/inference/operators/groups.lyr) has the rejections and [group
scopes](../.x/tests/inference/operators/group_scopes.lyr) the valid units. With a comma,
a colon or a bar, as in `(_ | _)`, the parentheses may hold an ordinary pattern, so that
stays an error of the parser.

The expander accepts one private, nonrecursive `u32 -> u32` macro in a
unit. Its body can use the parameter, literals, parentheses, addition,
subtraction and multiplication. Each use must be a direct unary call.
A shadowed descriptor, a free name or an escaping macro falls back to
ordinary name resolution. No user code runs to recognize a descriptor.
The ordinary node and nesting limits also apply to expanded terms.

See the executable cases for [groups](../.x/tests/inference/operators/groups.lyr),
[applications](../.x/tests/inference/application/boundaries.lyr),
[evaluation](../.x/tests/effects/staging/values.lyr) and
[rejected terms](../.x/tests/effects/staging/phases.lyr).
