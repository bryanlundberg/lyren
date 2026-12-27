# Images

An image holds a header, the source and 20-byte node records. The source
and nodes load at their addresses in the parser's arena. [tree.lyr](tree.lyr)
checks the header against the parser's first 35 kind codes through the hole.
The one later kind it reads, a row of several effects, travels unchecked.
The root must name a record and the end must fall on a record boundary.
A wrong kind code, a misaligned offset or a short read of the source or
records gives an unsupported tree.

The parse filter also writes facts that need no type into the node
records, so each is computed once and its code takes no room in the
readers: the code of the prelude word that a name spells, how many bits
the value of a numeral has, and whether a negated one is a power of two,
as `node_fact` in [arena.lyr](../syntax/arena.lyr) describes. In a complete
tree it also gives each clause under a signature what the clause leaves
out: a name alone in place of an input gets the type of that input as its
child, and a clause without a result gets a result node with an empty
span. Both point at the types in the signature, so `input_type` of
arena.lyr and the slot after the inputs answer as if the clause had written
them, and only the checker asks `writes_result` of tree.lyr. A pipeline
`x |> f a` becomes the call `f a x` there, so no reader needs a rule for it
but the order: its detail says that `x` runs first, and `piped_input` of
arena.lyr gives that input. An operator in parentheses, as `(_ + _)`,
becomes the clause that it stands for, and a call of it with both inputs the
infix expression, see [operators.md](operators.md). `comptime e` becomes a
group that `stage_mark` of arena.lyr tells apart, see
[values at build time](stages.md). This comes before the facts and the links.
Clauses under a signature that a pattern or a guard chooses among become one
clause whose body is a match, see [arms.lyr](arms.lyr), so no reader has a rule
for them either. A `let` that takes a value apart stays an element of its sequence, and
[openings.lyr](openings.lyr) checks it there, see the
[rule](rules.md#bindings-of-a-pattern).
[integers.lyr](../syntax/integers.lyr) counts the bits, for the editor's
hover too, and the checker compares them with the width of the type. An
image starts with `LTI4`, and a reader rejects the `LTI3` images that lack
these facts.
A syntax limit makes the parse filter print only `L<reason>@<offset>`
and trap.
Both filters move the image one byte per call: the 54,776-byte unit
below has a 391,370-byte image, which took 0.21 s of user time to write
and 0.13 s to read and check. The [code generator](../generate/) loads
the same images.
