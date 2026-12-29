# Map a Coda function with Vulkan

`compile_spirv` reads a [Wire v2](../graph/wire.md) module on standard input and
writes a little-endian SPIR-V 1.3 compute shader for Vulkan 1.1. Each invocation
reads one word, evaluates the exported function and writes one word at the same
index in another buffer. The caller chooses the dispatch. Compiling the module
needs only Lyren.

## Try it

Run the blocks below in one Bash session at the root of a trusted checkout.
After `./x boot --jobs 1`, build the tools for your host. On Apple silicon the
last two steps for each tool use the Command Line Tools for Xcode.

```bash
set -eo pipefail
D=$(mktemp -d .work/spirv.XXXXXXXX)
lyr=$(cat .work/boot-path)
tools=$(dirname "$lyr")/workspace-tools
for label in graph:coda_asm graph:evaluate spirv:compile_spirv; do
  tool=${label#*:}
  path=coda+${label%:*}/$tool
  case $(uname -sm) in
    'Linux x86_64')
      "$lyr" build "//coda/$label" --profile release
      cp ".work/release/$path" "$D/$tool" ;;
    'Darwin arm64')
      "$lyr" build "//coda/$label" --profile dev
      "$tools/darwin_arm64" < ".work/dev/$path.b0" > "$D/$tool.o"
      cc "$D/$tool.o" -o "$D/$tool" ;;
    *) echo "Use Linux x86-64 or macOS arm64" >&2; exit 1 ;;
  esac
done
```

The [polynomial](../examples/poly.coda) computes `x*x + 2`. With
[SPIRV-Tools](https://github.com/KhronosGroup/SPIRV-Tools) on PATH, check the
shader and inspect it. The interpreter prints `return 51`. The validator
succeeds silently. The body between the load and store has `OpIMul` and
`OpIAdd`.

```bash
"$D/coda_asm" < coda/examples/poly.coda > "$D/poly.cw"
{ echo '100 main 7'; cat "$D/poly.cw"; } | "$D/evaluate"
"$D/compile_spirv" < "$D/poly.cw" > "$D/poly.spv"
spirv-val --target-env vulkan1.1 "$D/poly.spv"
spirv-dis "$D/poly.spv"
```

Check the exit status before loading any output. On a refusal the redirected
file holds a diagnostic line and the tool exits 1. For a Lyren source use
[library mode](../../lyren/coda/README.md) of `next_coda`. Program mode
introduces a wrapper for the host. A helper call can disappear in
[`optimize`](../graph/README.md#optimize-a-module) before the shader compiler runs.

## Contract

The [reader and verifier](compile_main.lyr) check the module, including private
functions, before selecting the export. The work limit is 1,600,000 units,
counting 25 bytes of start data as one unit.
The [scalar writer](scalar.lyr) checks the entire body and assigns IDs before
the [binary writer](emit.lyr) sends even the first word. Only the selected
function contributes instructions.

| Refusal | What this version takes |
| --- | --- |
| `unsupported imports` | No imports |
| `unsupported exports` | Exactly one export, with any name |
| `unsupported signature` | One `i32` in and one `i32` out |
| `unsupported control flow` | A single block |
| `unsupported type` | Literals and arithmetic on 32-bit words |
| `unsupported instruction` | The operations below and a return |
| `unsupported divisor` | A nonzero literal as divisor, including for remainder |

The graph can contain addition, subtraction, multiplication, signed and
unsigned division and remainder, bitwise and, or and xor, all three shifts
and the four [integer comparisons](../graph/README.md#instructions). A shift
uses the low five bits of its distance. A comparison gives a word containing
zero or one. Division by −1 uses subtraction from zero, including at the
smallest signed word. Signed remainder subtracts the product of quotient and
divisor from the dividend. Even an unused result must pass these checks since
a [Coda trap](../.x/spec/semantics.md#traps-and-order) would end the run.

## Compute interface

The [wrapper](kernel.lyr) uses `GLCompute`, logical addressing, the GLSL450
memory model and entry point `main`. The only built-in input is
`GlobalInvocationId`. Its x coordinate indexes both arrays.

| Resource | Layout |
| --- | --- |
| Set 0, binding 0 | Read-only storage buffer, array of words at offset 0, stride 4 |
| Set 0, binding 1 | Write-only storage buffer with the same layout |
| Push constant | Unsigned 32-bit element count at offset 0 |
| Local size | 64 × 1 × 1 |

Bind disjoint ranges covering at least `4*n` bytes each. Check the byte count
without wrapping and respect the device's buffer and workgroup limits. For
`n > 0` dispatch `1 + (n - 1) / 64` groups in x and one each in y and z. For
zero elements the host can skip the dispatch. The selection on `i < n` guards
both accesses. Synchronize writes before the dispatch and make the results
visible before reading them back. Coda flat memory stays separate from these
buffers. No loop or shared memory access is inferred from the scalar function.

See the [Vulkan compute guide](https://docs.vulkan.org/guide/latest/compute_shaders.html)
and the [SPIR-V specification](https://registry.khronos.org/SPIR-V/specs/unified1/SPIRV.html).

## Tests

[Suite 3](../../tests/compiler/coda/graph/spirv.txt) compares the complete
[binary](../../tests/compiler/coda/graph/spirv.hex) for all 17 operations and
checks refusals, including verifier errors. The reference uses the instruction
encodings of `spirv-as --target-env vulkan1.1 --preserve-numeric-ids` with the
generator word set to zero. An unused private function must leave it unchanged.

To replay the optional [Vulkan caller](../../tests/compiler/coda/spirv/map.c),
continue after **Try it** with a Vulkan 1.1 device, headers, loader and
`pkg-config` for Vulkan. On macOS use a loader with portability enumeration and
a Metal device with a MoltenVK driver. Choose the driver with `VK_DRIVER_FILES`
if needed. The caller uses the first device and requires host coherent storage
buffers. Its input consists of up to 4,096 pairs of decimal words.

```bash
cc -std=c11 -O2 -Wall -Wextra -Werror $(pkg-config --cflags vulkan) \
  tests/compiler/coda/spirv/map.c $(pkg-config --libs vulkan) -o "$D/map"
"$D/coda_asm" < tests/compiler/coda/graph/modules/map_words.coda > "$D/words.cw"
"$D/compile_spirv" < "$D/words.cw" > "$D/words.spv"
spirv-val --target-env vulkan1.1 "$D/words.spv"
for x in 0 1 -1 2147483647 -2147483648 7 -7 31 32 33 63 64 65 -32 -33 {2..243}; do
  got=$({ echo "100 words $x"; cat "$D/words.cw"; } | "$D/evaluate")
  [[ $got == "return "* ]] || exit 1
  echo "$x ${got#return }"
done > "$D/pairs"
"$D/map" "$D/words.spv" < "$D/pairs"
```

Expect matches at 0, 1, 63, 64, 65 and 257 elements. Each run also checks all
input words and all untouched output words. A CPU Vulkan implementation such
as SwiftShader exercises the interface in software. Check the printed device
name and type before reporting a hardware run.
