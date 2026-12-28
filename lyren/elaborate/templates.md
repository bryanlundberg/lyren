# Templates

A template keeps its fixed text and its holes apart, by
[chapter 14](../.x/spec/14-data.md#templates). The parse filter writes both the type and
the literal out, in [templates.lyr](templates.lyr), so no later stage has a rule for
them:

```lyren
let env.core.num.(nat, u32)
let env.core.text.(str, template)
let env.std.sized.(len)

let holes : {n : nat} -> template u32 n -> u32 :=
  | t -> len t.pieces

let two : u32 -> u32 :=
  | id -> holes "a${id}b${id + 1}"
```

`template u32 n` becomes the product
`(pieces : array (text : str, hole : u32) n, last : str)`, and the literal the value
`(pieces := [(text := "a", hole := id), (text := "b", hole := id + 1)], last := "")`.
The checker, the evaluator and the generator see what a program could write by hand. So
a hole of another type, an owner that two holes take and a loan that ends too early are
the errors that they are elsewhere.

The new texts and the labels are source of their own behind the end of the unit. Each
hole keeps its place, and the product has that of the literal, which is where a wrong
number of holes is told.

## Where a literal is a template

The filter runs before there are types, so it opens a literal where the source shows the
type for it:

- the argument of a function with a signature or with types at its inputs, also through a
  pipeline, of a local function and of an input that is a function,
- the value of a binding or of a function whose signature or result says so, in the end
  of a block, in each arm of a `match` and in parentheses,
- a value with its type behind a colon,
- a hole of a template whose holes are templates.

A name is looked up with its scopes, so a local function that hides another one counts.
Where the type is not shown, a literal stays one text, and the checker refuses it: for a
type that has `template` behind another name, an input whose type is a letter, and an
overload set, which has no single signature. A reading that is wrong here can lose a
program and cannot make one sound that is not.

Not there yet: the function `hole` of the module that declares the type of the holes,
and explicit numbers in braces such as `sql {1} "…"`, which no call takes yet.
