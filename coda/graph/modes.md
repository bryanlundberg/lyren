# Copies for a constant mode

A function with a mode can be too large for `embed`, and small once the mode is known.
`modes` in [modes.lyr](modes.lyr) gives it a copy for each number that calls name, which is
[I3](../optimizations/program.md). All other calls keep the function, and so do references,
threads and exports.

```text
%1 := @step(1:i32, %0, 4:i32)    %1 := @step_1(1:i32, %0, 4:i32)
⇒ @step(%0, %1, 7:i32)           ⇒ @step(%0, %1, 7:i32)
```

The pass only copies code and changes the names in calls. `given` stands behind it in `all`.
It finds that all calls of `step_1` agree, drops the input and puts the number into the
copy. Then `fold` and `line` leave out the blocks that nothing reaches. So traps, charges and
effects stay those of the function without a rule of their own here. If nothing is worth a copy,
the module keeps every byte.

## Which calls get one

| Rule | Reason |
| --- | --- |
| The input is one of the first eight, an `i32` that a switch reads, or a comparison of it with a literal that a switch reads | No other number removes a block |
| At least a quarter of the weight goes. At most 160 units stay | The walk over the blocks that are left is in [mode_gains.lyr](mode_gains.lyr). Each block and each instruction but a literal counts one |
| One of the calls can run again. The only export of a program runs once if the program does not call it, and so does each block of it that lies in no loop | A copy for a call that runs once saves next to nothing |
| Some call of the function does not name the number | Else `given` needs no copy |
| A function that calls itself hands the number on as it is | Else the copy runs once in front of the function. `permute` of [AWFY](../../.x/bench/awfy/README.md) took 19 % more instructions with such a copy |
| The function does not come back to itself through another one, among the first 1,024 that it reaches | The same |
| All copies together take an eighth of the work of the module and 512 units more | The module can only grow that much |

Calls with the same number share one copy. The pass looks at 128 pairs of an input and a
number, in the order of the functions and their calls. So the choice depends on the module
alone. A copy has the name of the function, `_` and the first free number.

## What it gains

Instructions and cycles of whole programs on an Apple M2 Max, the best of five runs with and
without `modes` in `all`:

| Program | Instructions | Cycles | Copies |
| --- | --- | --- | --- |
| [Json](../../.x/bench/awfy/json.lyr) | 171 M → 153 M | 33 M → 33 M, 34 M → 31 M in another run | `new_value` for each kind of value |
| [Storage](../../.x/bench/awfy/storage.lyr) | 1,164 M → 1,143 M | 347 M → 357 M | The allocator for one size |
| [documents](../../.x/bench/std/documents.lyr) | 1,077 M → 1,064 M | 274 M → 273 M | |
| [finds](../../.x/bench/std/finds.lyr) | 1,555 M → 1,571 M | 338 M → 335 M | |
| List, digits, rows and samples | Within 0.1 % | Within 1.3 % | |
| 30 others | The same bytes | | |

The machine was busy, so a few percent of the cycles say nothing. The module of Json grows
from 25,592 to 27,656 bytes, that of `optimize` from 572,560 to 573,064. Optimizing the latter
took 2.6 s without and 3.1 s with the pass in a single run each. The tables lie in the room that passes
on all functions share, so the tool asks for no more memory.

[decisions.md](decisions.md) shows what changes for `embed`. In
[modes.coda](../../tests/compiler/coda/graph/modules/modes.coda) it first says
`@main 0.0 @step stays limit budget`. Behind `modes` and `given` that line is gone, since `inline`
takes the single block that is left of `step_1`.
