# Shadowing

[S0](README.md) · [Modules and imports](modules.md)

~~~lyren
let env.core.num.(u32)
let env.s0.io.(write)
let env.s0.mem.(bytes, size)

let next : u32 -> u32 :=
  | n -> n + 1

let main : () -> u32 :=
  | () -> (
    let size := size (bytes "abc");
    let next := next 61;
    let next := next + size;
    write next
  )
~~~

The program writes A. An input, a local and a name in a pattern can have the name of an
earlier local, of a declaration of the unit or of an import, and so of a word like
`size`. The innermost one counts, up to the end of its scope. An initializer does not
see its own name yet, so `next 61` calls the function. The full dialect has the same
rule. Names leave no trace in the image.

One clause head or one pattern binds each name once. The second one is E17 at the name.
Two declarations with one name are E15.

In a pattern the name of a constructor is always the constructor. Where every value has
to match, as in a `let` or in a product, it is E50, and in an arm of a number it is E11.
`true`, `false` and the keywords are E14 there. The name of a wrapper is the wrapper if
a pattern follows it, as in `let point (x, y) := p`, and a new name if it stands alone.

Types are not looked up among the locals. Behind `let u32 := 1;` the type `u32` still
has its name. In front of a dot a name is that of a module.
