# Wire v2 inputs for the WASI replay

The Linux [check job](../../.github/workflows/check.yml) runs
[wasi_tests.lyr](../wasi_tests.lyr) in a copy of the workspace.
[assemble_fixtures](../lane_tests.lyr) builds the packaged assembler and printer
there, assembles each input once and checks that the printer returns the exact
source. The compiler and optimizer read the resulting `.cw` files directly.

| Input | Independent observation in Wasmtime |
| --- | --- |
| [poly.coda](poly.coda) | The [caller](../../tests/compiler/coda/polynomial.lyr) checks x² + 2 for every signed 16-bit input. |
| `wrong.coda` | Replacing the product with a sum in a scratch copy must make that caller trap. |
| [isolated.coda](isolated.coda) | With the argument service present, a store at 65536 must still trap just beyond the one user page. |
| [full.coda](full.coda) | With 65,536 pages, `clear(-4, 8, 1)` must return 2021960035 before and after `abreast`. The first word is at the end of memory and the next seven wrap to zero. |

[inputs.sha256](inputs.sha256) pins the canonical bytes from the **old** inputs.
At `e96853f79`, run [convert](../../coda/graph/wire.md#the-way-back) on the
polynomial example, its `mul` → `add` mutation, the module built by
`start_isolated_memory` and the entire `abreast` module with its memory raised
from 1 to 65536. Keep all the functions and data, even though only `clear` runs.
Compare each result with the assembled bytes and compare the two Wasm outputs
with `cmp` before updating a fixture. Use `compile_wasi` for the isolated store
and `compile` for the others. Check the optimized module separately by printing
and reassembling it byte for byte. Its code may change as the pass evolves.

## Remaining inputs

The same driver still reads five shared graph fixtures in Wire v1.
Move `vectors`, `repaired_lanes` and `wasi_start` with their graph tests,
then `wasi_io` and `shown` with the component tests. For the latter pair
prepend the same WIT bytes directly to the assembled module. Keep the runtime
answers, the checks on embedded glue and the negative Wire v1 cases in their
own suites. The [migration order](../../coda/.x/spec/roadmap.md#the-order-of-phase-5)
leaves the shared reader and printer until the last consumer has moved.
