# Generated modules

[grow.lyr](grow.lyr) writes a random module and a request for it, with the numbers of
[dice.lyr](dice.lyr), the floats of [drawn.lyr](drawn.lyr), the kinds of
[kinds_drawn.lyr](kinds_drawn.lyr), the vectors of [lanes_drawn.lyr](lanes_drawn.lyr) and the
pairs of [twos_drawn.lyr](twos_drawn.lyr). It takes a kind and a seed, and the same two always
give the same module. Every run of such a module ends, since each block that a loop can
come back to takes one from a budget. The last function of a module is a small leaf, so that
`inline` has calls to replace. The interpreter and the compiled code have to agree on 40 tame
and 40 wild modules, before and after the passes, without adding a step to any of them.

| Kind | Loops |
| --- | --- |
| `tame` | Each has one entry, so the compiler has to support the module |
| `wild` | An edge may lead to any segment, so some modules are unsupported |
| `real` | As in a tame one, but with floats, their conversions and calls that pass them. The [programs for Linux](../linux/README.md) use it |
| `lanes` | As in a `real` one, but with vectors too, which are operands of each operation on them, inputs of blocks and of all functions but the export |
| `pairs` | As in a `lanes` one, but most operations on vectors come in twos with operands that belong together or not |
| `crowded` | As in a tame one, but many more values live at once, also across calls. A function has up to 30 inputs and 20 results. [Suite 55](../machine/README.md) uses it |

To look for faults with more seeds, build `grow`, `run`, `compile`, `optimize` and `engine` as
the suite does and repeat its steps. A reduced failing seed becomes a module in runs.txt.
