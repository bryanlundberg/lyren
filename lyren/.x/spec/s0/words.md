# Where the words of S0 come from

[S0](README.md) · [Primitives](README.md#evaluation)

A file says at its top where each name comes from, as for any
[other module](README.md#modules-and-imports). Four modules declare all words of S0
that are no keywords:

| Module | Words |
| --- | --- |
| [env.core.bool](../../../std/) | bool, false, true |
| [env.core.num](../../../std/) | u32 |
| [env.s0.io](../../../std/s0/io.lyr) | read, write |
| [env.s0.mem](../../../std/s0/mem.lyr) | alloc, bytes, get, get4, put, put4, size, slack |

~~~lyren
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | (_ : u32) : u32 -> write 65
~~~

The first two also serve the full dialect. The words of `env.s0` exist in S0 alone.
C0 knows what all of them do, so an import changes no byte of the image.

A word that the module does not declare is E19 at the word, and so are a path without
a list, at its last name, and an import with a scope. `lyr` says E26 there, and it
refuses a word that a file imports twice (E15) and an import behind a declaration
(E10). C0 alone takes both, so the sources of S0 can stand one behind the other. None
of the words can get another name yet. A word without an import still works, until all
sources of the tree say where they have theirs from.
