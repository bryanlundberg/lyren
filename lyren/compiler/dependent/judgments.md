# A model of dependent functions and booleans

The [checked model](../../../tests/dependent/library/kernel.lyr) uses the dependent
dialect of Lyren. Run these commands from the repository root after `./x boot`.

```sh
lyr check --dependent tests/dependent/library/kernel.lyr
lyr types --dependent tests/dependent/library/kernel.lyr
lyr check --dependent tests/dependent/library/wrong_argument.lyr
```

The first command accepts. The second lists no admitted axioms. The last
one must fail with E38. See the [CLI replay](../../../tests/dependent/library/transcript.txt).

## Judgments

A context G is a small type of environments. A type A in G is a function
from G to `type 0`. The extension G.A consists of pairs (r, x) with r in G
and x in A(r). For a type B in G.A write Pi(A,B)(r) for the dependent
function type taking x in A(r) to B(r, x). These are the formation rules
of the model. Type equality uses conversion in the host language.

The judgment G ⊢ A has a derivation of type `derives G A`. To check a tree,
check its children at the indicated indices and compare its result indices
to the expected ones. Each row is one constructor.

| Rule | Premises | Conclusion | Interpretation |
| --- | --- | --- | --- |
| variable | A in G | G.A ⊢ A ∘ first | Return x from (r, x) |
| abstraction | G.A ⊢ B | G ⊢ Pi(A,B) | Map x to the body at (r, x) |
| application | G ⊢ Pi(A,B) | G.A ⊢ B | Apply the function at r to x |
| substitution | G ⊢ A, s maps H into G | H ⊢ A ∘ s | Evaluate in s(r) |
| bit | x is false or true | G ⊢ bool | Return x |
| cases | G ⊢ B(-, false), G ⊢ B(-, true) | G.bool ⊢ B | Select the method at the input |

An argument d of type A determines the environment map taking r to
(r, meaning(d, r)). Thus `apply` derives ordinary dependent application
from the last-variable application rule and substitution. The environment
map determines the result type, even when the argument occurs in it.

## Claims and boundary

By induction, `meaning` maps each derivation of G ⊢ A to a function taking
every r in G to an element of A(r). The corollary `no_empty` uses an actual
environment to refute a derivation of the impossible order 1 ≤ 0. The
equations `beta`, `reindex_twice`, `cases_false` and `cases_true` hold
by computation for arbitrary premises. The final example applies the
identity to true in the environment false. Returning the environment
instead of the argument breaks the test.

This is a semantic model. Contexts, families and environment maps are
Lyren values. Only derivations are inductive syntax. Paths express equations
in the surrounding language. The modeled fragment has no path rule,
Glue, higher sums, quantities, admitted constants or universe hierarchy.
There is no translation from [kernel records](trusted.md) to these trees.
The result depends on the Lyren checker itself. An independent review and a
correspondence proof remain necessary for any claim about the implementation.
