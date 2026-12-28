# F2 owned-memory verification, evaluation and lowering suite

[Suite 82](replay.lyr) checks the standalone F2 owned-memory verifier
([`//coda/ownership:verify`](../../../../coda/ownership/README.md)) and the verifier,
the [interpreter](../../../../coda/graph/owned.md#in-the-interpreter) of the graph and the
[lowerer](../../../../coda/ownership/README.md#lowered-to-flat-memory)
against all fifteen scenarios `F2.01` through `F2.15` of
[coda/.x/tests/ownership.md](../../../../coda/.x/tests/ownership.md), plus
execution, OOM, charge, bridge, slot-promotion, heap-reuse and trap controls.

Each line of [cases.txt](cases.txt) has four columns:

```text
NAME | MODULE | EXPECT_OWN | EXPECT_GRAPH
```

- `MODULE` names a JSON file under [modules](modules/) without `.json`.
- `EXPECT_OWN` is the exact answer expected from `coda/ownership:verify`
  (`valid` for exit status 0 with silent stdout, or an exact refusal line with
  exit status 1).
- `EXPECT_GRAPH` is the exact answer of `coda/graph:verify`, which has the
  [rules](../../../../coda/graph/owned.md) too, about the module in either
  format. It only differs for the pairs of `F2.15`, which are no module.
- Every `valid` single-module case is also lowered by `//coda/ownership:lower`
  to Wire v1 JSON, verified by `//coda/graph:verify`, optimized by
  `//coda/graph:optimize` and re-verified. Invalid F2 modules are confirmed to
  be refused by `//coda/ownership:lower` with their exact `P`/`G`/`F` code
  before emitting any JSON.

Each line of [rules.txt](rules.txt) holds both verifiers to the same rule:

```text
NAME | RESULTS | ARGS | BODY | END | MORE | EXPECT_OWN | EXPECT_GRAPH
```

- The suite makes a function `f` of the first columns, whose first block has ARGS,
  BODY and END. MORE has the blocks behind it, and `-` stands for nothing.
- `EXPECT_OWN` is `-` for a form that the standalone verifier does not know.
- The two have to agree on each `P` and `G` code.
- The rows from `loop_pointer` to `tail_one_way` show where the graph can judge more than
  the standalone verifier, whose answer is `unsupported profile` then. A program could read
  or free what is not there without each of these rules.
- The rows from `two_names_read` on are programs that would use memory that is gone or was
  never written, each with a control beside it.
- `literal_bound` and `literal_bound_past` have an amount that names a literal, which
  `convert` writes as a number.
- In `factor_large_none` a test shows that the index is 0. In `factor_large_one` it can be
  1, and only a wrong quotient by a factor above 2^31 would say otherwise.
- The rows from `shared_store` on are about
  [shared grants](../../../../coda/graph/owned.md#shared-grants), which the standalone
  verifier does not have.

Each line of [foreign.txt](foreign.txt) has the same columns and then the list of the
[imports](../../../../coda/graph/owned.md#imports) that `f` can call. EXPECT_OWN is also `-`
where the standalone verifier accepts too much or has another code. Those it accepts are the
rows about grants behind the end of an object, and about places and alignments of an import.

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
- Verifies non-escaping scalar `slot` promotion omits `"memory"`, `load*` and
  `store*` completely (`f2_01_accept`, `f2_03_accept`, `eval_slot_loop`,
  `lower_promote_slot`), while escaping/memory modules keep flat memory.
- Compiles lowered F2 Wire v1 modules with `//coda/graph:compile` (WebAssembly
  reference engine) and `//coda/targets:x64_linux` (native Linux x86-64 binaries
  wrapped with `wrap.lyr`) and confirms exact execution agreement.

[draw.lyr](draw.lyr) writes 1100 modules, each from a number. `main` has two objects and
calls a function whose inputs, body and results are drawn. A simple model steers the draw,
which believes that two names are two objects. So each verifier accepts about a fifth of
the modules, and many of the others are nearly right. An accepted one runs in
`eval_unchecked`, the interpreter without the rules of ownership. No drawn module can reach a `trap`
of its own, so one that traps shows a hole in a verifier. The number in the message is the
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
in their place that end each object whose owner they keep. Without any one of the rules for
[imports](../../../../coda/graph/owned.md#imports) that name an object, some of the 1100
modules trap. The standalone verifier is not held to these, since it accepts such ones.

[draw_slots.lyr](draw_slots.lyr) writes 240 modules for the lowerer, whose slots go through a
loop, a branch and an `invoke`. In a third of them each slot can become a value, in another
one some can, and the rest needs a frame. A module and what it is lowered to have to write
and return the same. Four mistakes in the lowerer show in one of these each.

The suite also confirms that `//coda/graph:evaluate` refuses invalid F2
modules before executing them, runs a bypassed-verifier mutant (`eval_unchecked`)
to prove the runtime object table traps directly on generation mismatch,
uninitialized reads, frame-exit `slot` escape, out-of-bounds offsets and
misaligned accesses, and runs three weakened-verifier mutants (disabling linear
double-use detection, writable call-argument aliasing detection, and observable
event-order comparison).
