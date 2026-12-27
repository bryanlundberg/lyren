# Owned memory in the graph

[Wire v1](README.md) · [Wire v2](wire.md#owned-memory) ·
[Suite 82](../../tests/compiler/coda/ownership/README.md)

`verify` reads the [types](../.x/spec/types.md#31-grants-in-a-type) and the
[instructions and endings](../.x/spec/instructions.md) of the profile F2 in both formats.
It holds them to the rules of the [graph](README.md#refusals) and to those below, and a
fault gets its `P` or `G` code. The [rules of ownership](../.x/spec/memory.md) are still
those of the [standalone verifier](../ownership/README.md). So a module that keeps all
others gets `unsupported profile`, which is no verdict. Every other tool says that at the
end of the module, and each one, `verify` too, at an import with a type of F2.

| Rule | Code |
| --- | --- |
| Two types agree if both are pointers, owners or states. Their parts belong to the rules of ownership. In the signature of a reference the parts have to be the same | G2 |
| A place in the inputs of a block names an input of the function, an input of the same block or an earlier value. It is a pointer where a grant or an owner begins and a word in an amount | G1 or G2 |
| `return_as` names an outcome of its function, which `return` and `call` do not have. An `invoke` has an edge for each outcome of what it calls | G3 |
| An edge of `alloc` or `invoke` gives its own values and then those that the ending makes | G2 or G3 |
| `copy_in` and `copy_out` need the field `memory` | G7 |

For the verifier, each grant in the type of a block's input is one more unit of the
[work](README.md#refusals) for a module. Too much of it is `unsupported size`.

An export can take and give the types of F2. The tables of
[suite 82](../../tests/compiler/coda/ownership/README.md) compare both verifiers.

## Files

| File | Contents |
| --- | --- |
| [owned_types.lyr](owned_types.lyr), [owned_code.lyr](owned_code.lyr) | The cells of the types, and of the instructions and endings |
| [owned_text.lyr](owned_text.lyr), [owned_forms.lyr](owned_forms.lyr) | How they are read from Wire v1. Every tool has these |
| [owned_check.lyr](owned_check.lyr) | The rules of the graph for them, in `verify` alone |
