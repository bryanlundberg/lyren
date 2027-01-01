# Types that a pattern leaves out

[lsp_types](pattern_types.lyr) shows the type the checker inferred for an
unannotated name. The [hint rules](../.x/spec/32-toolchain.md#inferred-input-hints)
cover clause inputs, arms of a `match` and a `let` that takes a value apart, including
products, labels and constructor arguments. Annotated names and `_` get no hint.

* In `| (x : u8, y) -> x`, a client that requests inlay hints shows `: u32` after `y`.
* Hover shows `y : u32`. If the type can be written there, the text goes on with how, and
  what of the pattern has to stay, as `Insert y : u32 here. Keep one positional product
  input.` [pattern_advice.lyr](pattern_advice.lyr) has the words.
* A code action of the kind `refactor.rewrite` writes the type. A part of a product and a
  name in a group of its own get ` : u32` behind them, any other name parentheses, so
  `b := y` becomes `b := (y : u32)`. Only text in front of the name and behind it is added.

* Hover at any other name shows the type of that use, as `pick : option u32 -> u32 -> u32`
  at a call of a generic function and `str.len : str -> u32` at a member. The name of a
  declaration shows its own type. The name of a declared type shows nothing, and neither
  does a type with a length whose name another local of the unit has. A name without a
  type in the hole of a text shows the text.

The checker and the settling filter must accept the current unit before it shows
types. A length hidden by another binder cannot name the type of a pattern.
A callback can still bind a length of its own.

The server checks a copy of the unit with the edit. It asks
[`next_groups`](../elaborate/needed.lyr) which core imports the copy lacks.
A comparison such as `u32 2 < 3` produces a `bool` without naming the type.
In `match u32 2 < 3 with | b -> b`, the editor shows `b : bool` but only
offers `(b : bool)` when writing `bool` needs no new import. The action
edits the pattern alone. If an incomplete document already lacks imports,
the missing import rows and their first use positions must stay identical.

The [comparison](pattern_summary.lyr)
uses pattern shape and usage, resolved binders and declarations, types, exclusive
loans and numeral instantiations. An unprintable type, a proof trace or a nonempty
table of other [evaluator answers](../elaborate/answers.lyr) leaves the hint read-only.
This includes the final table of inputs that borrow without a written type.
Even when empty, it ends with a zero word before the end of the answer.
Here are other examples of types shown without an edit.

| Pattern | Shown | Why nothing offers to write it |
| --- | --- | --- |
| `_ xs` below the same type | `xs : array u8 _` | The length has no name here |
| `a` below `a -> a`, for the input `a` | `a : a` | The type would name the input itself |

A document that [imports](README.md#imports) is checked as one unit with its files, which
`lyr lsp joined` gives. A unit over 96 KiB goes without its comments, so its places are
not those of the document, and it shows no types. Neither does a document that the
checker rejects, since the checker leaves no types then.

## Choosing code actions

For `textDocument/codeAction`, omit `context.only` to request all available
actions. In the full dialect, `["quickfix"]` asks for syntax repairs and
skips the type probe. Either `["refactor"]` or `["refactor.rewrite"]` asks
for a type annotation, subject to the same checks as an unrestricted edit.
For example, `let a = 1` offers the replacement `:=` for a quick fix and
returns an empty list for a refactoring request.

The server takes the union of the listed kinds. An empty list or a list
with no applicable kind yields no actions. A value other than an array of
strings gives InvalidParams. The server still validates the requested range
before answering a request that excludes all actions.
