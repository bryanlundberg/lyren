# Programs of polymorphic inputs

The [value programs](values.md) of inputs that stay
[polymorphic](../../../lyren/generate/polymorphic.md).

| Program | Shows | Observed |
| --- | --- | --- |
| polymorphic_uses | One input at two types, handed on, and one with two parameters in one binder. | `value ((7, true), (7, true), (true, 3))` |
| polymorphic_lent | The function reads a box that main keeps. | `heap+7 heap-7`, then `value 4` |
| polymorphic_owner | The same function takes a box and a word. | `heap+4 heap-4`, then `value 7` |
| polymorphic_effect | Each call logs. | `log seen` twice, then `value 3` |
| polymorphic_again | A recursive function hands its input to itself. | `value 5` |
| polymorphic_wrong | A function on `u32` alone. | unsupported instance at `inc` |
| polymorphic_outer | The input's result is a parameter of the function around it. | unsupported instance at the function |
| polymorphic_named | A name for the type of the input. | `value (7, true)` |
| generic_wide | 301 instances of generic functions, past 192 and 255. | `value 1188` |
| generic_widening | A call whose type grows each time. | unsupported recursion at `grow` |
| generic_widening_mutual | Two functions whose types grow by turns. | limit 10 at `pong` |
| generic_widened_box | A call at `box u32` inside `walk` at `u32`. | `r+3 r+2 r+1 r-1 r-2 r-3`, then `value 121` |
| generic_widened_refused | The same while each call holds a box of its own and the arena has room for three. | `r+20 r+2 r+10 r!1 r-10 r-2 r-20`, then `value 77` |
| generic_deep_owner | Seven instances each of `ping` and `pong` within one another, and in the last one, 16 deep, a function gives three boxes past two arenas of its own. | `r+1 r+2 r+3 r-3 r-2 r-1`, then `value 6` |
| generic_deep_region | A box of such an arena leaves, also 16 deep. | rejected region at `a` |
| generic_deepest_region | The same 24 deep, the most that limit 10 allows. | rejected region at `a` |
| higher_container | `both`, `via`, `keeps`, `fuses` and `moves` over `option`, `result` and a recursive `list`. | `heap 12`, then `value ((ok 2, err 9), ...)` |
| higher_nested | Composed `option (option _)`, multi-parameter `either _ str`, untyped clause callback, `lift` and `{f := option}`. | `heap 0`, then `value ((some (some 14), ...)` |
| higher_owners | Owned `string` records (`admit`-style) and `option (box _)` through `via`, `keeps` and `both` in an arena. | `r+10 r+10 r-10 r-10`, `heap 0`, then `value ((ok ("Ada", 30), err "too young"), (some 10, some 10))` |

The checker rejects polymorphic_wrong as a type error at `inc` and leaves
generic_widening and generic_widening_mutual unsupported, whose recursion nothing
certifies, and generic_deep_region and generic_deepest_region, whose box may need the
local arena. It accepts the others.
The evaluator gives the same values and drops for those that pass and `(3, 3)` for
polymorphic_outer.
