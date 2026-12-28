# Wire v2 inputs for the WASI replay

The Linux [check job](../../.github/workflows/check.yml) runs
[wasi_tests.lyr](../wasi_tests.lyr) in a copy of the workspace.
[assemble_fixtures](../lane_tests.lyr) builds the packaged assembler and printer
there, assembles each `.coda` input once and checks that the printer returns the
exact source. The compiler and optimizer read the resulting `.cw` files directly.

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

## Shared graph inputs

The driver uses the [graph modules](../../tests/compiler/coda/graph/modules/)
in the copied workspace. As in [the graph suites](../../tests/compiler/coda/graph/modules.lyr),
a shared `.coda` file takes precedence. A failed assembly fails the replay. For
a module still in Wire v1 the driver runs `convert` once at setup. Neither path
needs another fixture here. The five hashes come from `convert` on the original
files at `2eff78797`.

For `wasi_io` and `shown`, converting back recovers the exact JSON used by
[the component tests](../../tests/compiler/coda/component/). The other three
are `moved` cases in [suite 86](../../tests/compiler/coda/wire/README.md#the-way-back).
Wire v2 puts constants at their uses. Compare the canonical bytes for these
cases and keep the original placement and parser checks in the graph suites.

| Module | Compiler input | Observation |
| --- | --- | --- |
| `vectors`, `repaired_lanes` | `compile` on each binary | Both calls of `every_row` return zero. |
| `wasi_start` | `compile_wasi` on the binary | Arguments, large copies, output before traps and exit codes agree. |
| `wasi_io` | `compile_component` on `command.wit` followed by the binary | Input `hi` gives `B!!!hi`. All four embedded glue modules match their stripped WAT builds. |
| `shown` | `compile_component` on `parts.wit` followed by the binary | `peek()` gives 42 and the two calls of `chosen` give 6 and −10. |

To repeat the differential check, use the [graph tools](../../coda/README.md#try-it)
in `P` and [compile_component](../../coda/component/README.md) in `C` (the
executable path). Use a checkout with the original commit available.

```bash
set -eo pipefail
dir=$(mktemp -d)
M=tests/compiler/coda/graph/modules W=tests/compiler/coda/component/worlds
for name in vectors repaired_lanes wasi_start wasi_io shown; do
  git show "2eff78797:$M/$name.json" > "$dir/old"
  "$P/convert" < "$dir/old" > "$dir/expected"
  if test -f "$M/$name.coda"; then
    "$P/coda_asm" < "$M/$name.coda" > "$dir/new"
  else
    "$P/convert" < "$M/$name.json" > "$dir/new"
  fi
  case "$name" in
    wasi_io|shown) "$P/convert" < "$dir/new" | cmp "$dir/old" - ;;
  esac
  cmp "$dir/expected" "$dir/new"
  "$P/coda_dis" < "$dir/new" | "$P/coda_asm" | cmp "$dir/new" -
  for side in old new; do
    case "$name" in
      wasi_io) cat "$W/command.wit" "$dir/$side" | "$C" ;;
      shown) cat "$W/parts.wit" "$dir/$side" | "$C" ;;
      wasi_start) "$P/compile_wasi" < "$dir/$side" ;;
      *) "$P/compile" < "$dir/$side" ;;
    esac > "$dir/$side.wasm"
  done
  cmp "$dir/old.wasm" "$dir/new.wasm"
done
```
