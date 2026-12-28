# Coda F2 owned-memory verifier and lowerer

`lower` makes a module [without owned memory](#lowered-to-flat-memory). Beside it stands a
standalone verifier (`verify`) for the proposed F2 owned-memory profile defined in
[ownership.md](../.x/spec/ownership.md), [memory.md](../.x/spec/memory.md),
[instructions.md](../.x/spec/instructions.md#6-owned-memory) and
[types.md](../.x/spec/types.md#31-grants-in-a-type).

`verify` in [`coda/graph`](../graph/owned.md) has these rules too, for both
formats and stricter where this one accepts what is wrong. `evaluate`
[there](../graph/owned.md#in-the-interpreter) runs these modules.

## Build and run

```sh
lyr build //coda/ownership:verify --profile release
.work/release/coda+ownership/verify < tests/compiler/coda/ownership/modules/f2_01_accept.json
```

A valid module exits `verify` with status `0` and silent stdout. A refused
module prints one diagnostic line on stdout and exits with status `1`:

- `P<n>@<offset>`: JSON syntax, schema, spelling or size-limit refusal.
- `G<n>@<fn>.<block>.<inst>`: CFG, dominance, type, arity, switch or outcome refusal.
- `F<n>@<fn>.<block>.<inst>`: F2 ownership, linearity, grant, bounds or event refusal.

| Code | Reason |
| --- | --- |
| `F1` | Deterministic work or table limit exceeded (inconclusive; blocks emission) |
| `F3` | Linear `state` or `own` used twice on a path (stale state, duplicate edge arg, double free, outer linear value consumed in loop) |
| `F4` | Linear `state` or `own` never consumed on a path |
| `F6` | Grant mismatch: overlapping `merge`, [two names](../.x/spec/memory.md#two-names-for-the-same-bytes) for the same bytes where a list may not have them, invalid range order (`from > to` or `> 2^63-1`), or join/return losing a grant or initialization fact |
| `F8` | Alignment literal is not a power of two, or pointer alignment is weaker than required |
| `F10` | Read of uninitialized or moved-out (`w`) bytes |
| `F11` | Access or split range not proved inside the object bounds (or offset arithmetic may wrap) |
| `F12` | Access, split or call range not granted by the current `state` (wrong object, missing bytes, suspended parent grant, or writing through `r`) |
| `F13` | Object not proved live (use after `free` or stale generation pointer) |
| `F15` | Invalid `free` (no grants to write for the whole object, surviving split grant, wrong/non-zero pointer, cross-object bytes, or foreign/import object), an `own` that is not what a type says about it, or an import that gets an `own` without the whole object |
| `F16` | Local `slot` escapes its function, crosses `tail` frame destruction, or is re-entered while live |
| `F17` | Externally visible event order (`write`, `read`, calls, `alloc`, `free`, `check`/`trap`) not preserved across a `before`/`after` transformation pair |

Some correct modules are beyond these rules. They get `unsupported profile` and exit status
`1`, since nobody has shown that they are safe:

- an input of a block that gets another object or another offset from another edge,
- a second edge into a block from an `alloc` or an `invoke` that brings a pointer,
- a `split`, a write or a call that cuts a range when the order of two ends is not known,
- a tail call whose callee does not list its results as the function does, entry by entry,
  or that passes two names for the same bytes.

## Transformation pair mode (`F2.15`)

To verify that a transformation preserves observable event order across
independent state edges while rechecking the transformed graph, pass:

```json
{"version":1,"before":{...},"after":{...}}
```

Both `before` and `after` are verified in full as F2 modules, exports are
matched, and per-function observable event sequences are compared in program
order.

## Lowered to flat memory

`lower` takes a module of F2 in either format, refuses it as
[`verify`](../graph/owned.md) of the graph does, and writes one of Wire v1 without owned
memory, which every tool reads:

```sh
lyr build //coda/ownership:lower --profile release
.work/release/coda+ownership/lower < tests/compiler/coda/ownership/modules/f2_01_accept.json
```

| Here | There |
| --- | --- |
| A state or an owner, `split`, `merge`, `share`, `unshare` | Nothing |
| A pointer | An i32 |
| A `slot` that every access uses with one width, and whose pointer goes nowhere else | A value, which other blocks get along their edges |
| Any other `slot` | Bytes in the frame that the function takes at its entry and gives back in front of `return`, `return_as` and `tail` |
| `alloc` and `free` | Calls of a small allocator |
| Several outcomes | The number of the outcome, then room for the values of any |
| `invoke` | A `call` and a `switch` over that number |

- What frames and `alloc` need stands in two pages behind those of the module: 65,504 bytes
  for all frames, and 64 KiB for the heap. A frame without room traps, and `alloc` takes its
  other edge then. A later `alloc` takes the first object of `free` that is
  large enough, as a whole.
- The module itself must not reach these pages, so each of its own accesses gets a check
  against the end of its memory if they are there.
- An export with a pointer gets an address from its caller, who has to keep what the types say.
- A slot becomes a value only if no block gets more than 128 inputs of it and no function more
  than 4,096. A function has at most 512 slots.
- What the lowered module needs of the limits is found out first. So the tool writes a whole
  module or `unsupported size` alone.
- Imports, start data, references, vectors, features, atomic accesses and threads have no
  rule here yet. A module with one gets an `unsupported` answer.

## Files

| File | Role |
| --- | --- |
| [places.lyr](places.lyr), [cells.lyr](cells.lyr) | Arena layout and little-endian memory helpers |
| [num64.lyr](num64.lyr) | Checked signed 64-bit arithmetic and power-of-two alignment helpers |
| [words.lyr](words.lyr), [text.lyr](text.lyr), [names.lyr](names.lyr) | Closed-schema vocabulary, streaming JSON tokenizer and name table |
| [types.lyr](types.lyr), [code.lyr](code.lyr), [read_inst.lyr](read_inst.lyr), [reader.lyr](reader.lyr) | F2 type/grant descriptors, IR cell layout and module/pair JSON reader |
| [flow.lyr](flow.lyr), [status.lyr](status.lyr), [check_end.lyr](check_end.lyr), [check.lyr](check.lyr) | Block survey, RPO, dominators and structural/type/outcome checks (`G1`–`G9`) |
| [exprs.lyr](exprs.lyr), [bounds.lyr](bounds.lyr) | Checked symbolic linear sums and bounded difference-constraint solver |
| [objects.lyr](objects.lyr), [grants.lyr](grants.lyr), [loans.lyr](loans.lyr) | Objects, generations, grant sets, `split`/`merge`, access checks and call loans |
| [paths.lyr](paths.lyr), [endings.lyr](endings.lyr), [rules.lyr](rules.lyr) | Linear token availability, CFG joins/loops, branch facts, endings and instruction rules |
| [events.lyr](events.lyr) | Observable event extraction and comparison for transformation pairs (`F2.15`) |
| [lower_module.lyr](lower_module.lyr), [lower_code.lyr](lower_code.lyr), [lower_ends.lyr](lower_ends.lyr) | The passes over a module that is lowered, its instructions and its endings |
| [lower_plan.lyr](lower_plan.lyr), [lower_runtime.lyr](lower_runtime.lyr) | Which slots become values, and the functions for frames and the heap |
| [lower_out.lyr](lower_out.lyr), [lower_space.lyr](lower_space.lyr) | What the lowerer writes, and where its tables stand |
| [lower_main.lyr](lower_main.lyr) | The entry point of `//coda/ownership:lower` |
| [verify_main.lyr](verify_main.lyr) | The entry point of `//coda/ownership:verify` |

See [Suite 82](../../tests/compiler/coda/ownership/README.md) for all 15
`F2.01`–`F2.15` scenarios, runtime evaluation, lowering and mutant controls.
