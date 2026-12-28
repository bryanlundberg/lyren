# F2 owned-memory verification, evaluation and lowering suite

[Suite 82](replay.lyr) checks the [rules for owned memory](../../../../coda/graph/owned.md) in
the verifier of the graph, its
[interpreter](../../../../coda/graph/owned.md#in-the-interpreter), the
[lowerer](../../../../coda/ownership/README.md#lowered-to-flat-memory) and the comparison of
[pairs](../../../../coda/ownership/README.md#pairs-of-modules)
against all fifteen scenarios `F2.01` through `F2.15` of
[coda/.x/tests/ownership.md](../../../../coda/.x/tests/ownership.md), plus
execution, OOM, charge, bridge, slot-promotion, heap-reuse and trap controls.

Each line of [cases.txt](cases.txt) has three columns:

```text
NAME | MODULE | ANSWER
```

- `MODULE` names a file under [modules](modules/) without its extension. A valid module is a
  [text of Wire v2](../../../../coda/graph/asm.md). The suite assembles it and makes the
  Wire v1 of that with [`convert`](../../../../coda/graph/wire.md#the-way-back).
- A module that is wrong is a file of Wire v1. `coda_asm`, `coda_dis` and `convert` all refuse
  it, so nothing makes a `.cw` module of it for the other tools.
- `ANSWER` is what `coda/graph:verify` says about the module in either format: `valid` for
  exit status 0 with silent stdout, or an exact refusal line with exit status 1.
- Except for `import_end_accept`, which must get `unsupported imports`, each valid
  module is also lowered by `//coda/ownership:lower` to a text of
  Wire v2, assembled by `//coda/graph:coda_asm`, verified by
  `//coda/graph:verify`, optimized by `//coda/graph:optimize` and re-verified.
  Invalid F2 modules are confirmed to be refused by `//coda/ownership:lower` with
  their exact `P`/`G`/`F` code before it writes any text.

Each line of [pairs.txt](pairs.txt) holds `//coda/ownership:pair` to its answer about two
modules:

```text
NAME | FIRST | SECOND | ANSWER | ANSWER_2
```

- `FIRST` and `SECOND` name [pairs](pairs/) files without `.coda`. For example,
  [f2_15](pairs/f2_15.coda) and [stores_swapped](pairs/stores_swapped.coda)
  write the same two bytes in the same order while storing them in a different order.
- A field starting with `"` still gives what follows the version in Wire v1.
  Keep invalid inputs here, along with literal instructions whose position matters.
  `plain_step_gone` drops an unused literal. In `f2_15_refuse`, printing one literal
  per use would move the refusal from step 7 to 8. Dropping an unused literal in
  `later_block` would move it from step 2 to 1.
- The suite passes each pair in all four mixes of the formats. `ANSWER_2` is about a second
  module in Wire v2, where no literal counts in a place. A refusal of one module alone comes
  before that, so such a pair stays in Wire v1.

For each text in [pairs](pairs/) or [rules](rules/), the suite assembles it once
and passes those bytes directly to the tool. For comparison it also asks `convert`
for Wire v1. Converting back must give exactly the assembled bytes, and
[`coda_dis`](../../../../coda/graph/dis.md) must print the exact file from either
format. The event comparison mutant has to miss every F17 in both formats.

In [rules.txt](rules.txt) and [foreign.txt](foreign.txt), `NAME | valid` checks
[rules/NAME.coda](rules/) in both formats. Keep the following longer form for
refusals and controls that need the original Wire v1 spelling:

```text
NAME | RESULTS | ARGS | BODY | END | MORE | ANSWER
```

- The suite makes a function `f` of the first columns, whose first block has ARGS,
  BODY and END. MORE has the blocks behind it, and `-` stands for nothing.
- `state_empty` and `type_one` compare different spellings of an empty state or a
  pointer aligned to one byte. Wire v2 gives each type just one spelling.
- The rows from `loop_pointer` to `tail_one_way` are about joins, splits and tail calls. A
  program could read or free what is not there without each of these rules.
- The rows from `two_names_read` on are programs that would use memory that is gone or was
  never written, each with a control beside it.
- `literal_bound` and `literal_bound_past` have an amount that names a literal, which
  `convert` writes as a number.
- `empty_behind_all` and `empty_in_front` lend the same ranges in two orders. The
  second needs Wire v1 since canonical Wire v2 sorts grants. In
  `open_end_comes_back` nobody can show that the range lies inside of its object, and it
  comes back as it went.
- In `factor_large_none` a test shows that the index is 0. In `factor_large_one` it can be
  1, and only a wrong quotient by a factor above 2^31 would say otherwise.
- The rows from `shared_store` on are about
  [shared grants](../../../../coda/graph/owned.md#shared-grants).

In [foreign.txt](foreign.txt) the long form adds a final column with the list of
[imports](../../../../coda/graph/owned.md#imports) that `f` can call. In the rows from
`read_back_by_another_name` on, two names stand for one object, or an owner comes from
nowhere. Those from `function_gives_what_the_caller_has` on do the same through a function
around the import, and those from `shared_read_back_to_write` on with shared grants.

Each line of [runs.txt](runs.txt) has four columns:

```text
NAME | MODULE | REQUEST | ANSWER
```

- Runs every accepted single-module F2 case (`f2_01_accept`–`f2_14_accept`,
  `box_use_accept`), `coda/examples/sum.json`, and dedicated F2 execution and
  lowering modules (`slot` loops, loop-carried promoted `slot`s, escaping `slot`
  frame reclamation, `alloc`/`free` generation reuse, free-list loop reuse and
  OOM edges, overlapping `copy_at`/`fill_at`/`address`, `copy_in`/`copy_out`
  flat-memory bridge, `invoke`/`return_as`/`tail`, `spend`/`enter`/`leave`/`room`,
  stream I/O, fuel exhaustion and explicit traps) through
  `//coda/graph:evaluate`, in both formats.
- Every deterministic scalar-export run without `@ALLOCS` is differentially
  checked against `//coda/ownership:lower` -> `//coda/graph:evaluate` both
  before and after `//coda/graph:optimize`.
- Verifies non-escaping scalar `slot` promotion omits `memory`, `ld*` and `st*`
  completely (`f2_01_accept`, `f2_03_accept`, `eval_slot_loop`,
  `lower_promote_slot`), while escaping/memory modules keep flat memory.
- Compiles lowered F2 modules with `//coda/graph:compile` (WebAssembly
  reference engine) and `//coda/targets:x64_linux` (native Linux x86-64 binaries
  wrapped with `wrap.lyr`) and confirms exact execution agreement.

[draw.lyr](draw.lyr) writes 1100 modules, each from a number. `main` has two objects and
calls a function whose inputs, body and results are drawn. A simple model steers the draw,
which believes that two names are two objects. So the verifier accepts about a fifth of
the modules, and many of the others are nearly right. An accepted one runs in
`eval_unchecked`, the interpreter without the rules of ownership. No drawn module can reach a `trap`
of its own, so one that traps shows a hole in the verifier. The number in the message is the
input of `draw.lyr` for that module.

An `s` in front of the number adds `share`, `unshare`, atomic access and shared grants in
types. An `e` writes that same module without them: a shared grant is exclusive there and an
atomic access is a plain one. Rules that let a program reach memory which is gone or never
written would do so in both. So of 700 such pairs each second one has to be valid if the
first one is, and both have to run without a trap. [drawn.lyr](drawn.lyr) has the loops for all
drawn modules.

[draw_foreign.lyr](draw_foreign.lyr) does the same for calls of imports. Its `main` opens two
objects, passes two pointers to an import whose types are drawn, and then reads what these say
that it has. The graph judges the module with the imports. An accepted one runs with functions
in their place that end each object whose owner they keep. Half of the modules make the call
through one more function. Without any one of the rules for
[imports](../../../../coda/graph/owned.md#imports) that name an object, some of the 1100
modules trap.

[draw_trees.lyr](draw_trees.lyr) writes 1200 modules with [trees and nullable
pointers](../../../../coda/graph/roots.md), as `.coda`, since Wire v1 has no words for
these. It has up to three shapes and builds nodes, packs them and takes them apart, also
in loops and through functions with drawn signatures. Its model is exact. So `coda_asm`
has to accept a module unless its last line is `// slipped`. A slip is one step that is
wrong, such as a tree that is used twice, and the number modulo 16 says at which place of
the drawer. Two in five of the modules with one are valid all the same. Every accepted
module has to come to its end in an interpreter without the rules of ownership, with no
object left.

Each line of [trees.txt](trees.txt) is `NAME | NUMBER | REFUSAL | RUN`: a drawn module
that the verifier refuses, and the trap or the leak that it has if nobody asks. Without
the rule behind the refusal the verifier accepts it, so each line shows that this rule is
needed. No drawn module shows that for some parts of the rules. That the object of a
`pack` has ended or has another size, and that there are grants beside those of the node,
is also found by other rules. A place of a child that was written does no harm in a run.
The interpreter refuses a tree of another shape itself.

[draw_slots.lyr](draw_slots.lyr) writes 240 modules in ASCII `.coda`. Their slots
go through a loop, a branch and an `invoke`. In a third of them each slot can
become a value, in another third some can, and the rest need a frame. The suite
checks the exact ASCII text and canonical bytes, then compares both formats
before and after lowering. All runs must write and return the same bytes.
Four mistakes in the lowerer each change the result of a selected seed.

The suite also confirms that `//coda/graph:evaluate` refuses invalid F2
modules before executing them, runs a bypassed-verifier mutant (`eval_unchecked`)
to prove the runtime object table traps directly on generation mismatch,
uninitialized reads, frame-exit `slot` escape, out-of-bounds offsets and
misaligned accesses. Without the refusal of a second use, the rule for two names of the same
bytes, or the comparison of a step, a wrong case is accepted or gets another answer.
