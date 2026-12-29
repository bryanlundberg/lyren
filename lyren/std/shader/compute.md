# Dispatch a compute kernel

[compute.lyr](compute.lyr) is an S0 library for explicit compute plans.
The kernel functions are ordinary, checked Lyren exports. The plan selects
them and specifies how to read and write the arrays. A [Vulkan host](vulkan.c)
performs the dispatch. No GPU, SDK or driver is needed to build the shader.

See [grids](grid.md) for multiple results, coordinates and indirect reads.

See [cooperative kernels](teams.md) for workgroup operations and calls
from a running Lyren program.

## A vector and a scalar

Follow [Try it](../../../coda/spirv/README.md#try-it) through the build of the
tools. Continue in the same Bash session. Lower this source in [library
mode](../../coda/README.md) so the exports stay callable.

```bash
cat > "$D/functions.lyr" <<'LYREN'
let env.core.num.(u32)

let twice : u32 -> u32 :=
  | x -> x + x

let {pub} mix : u32 -> u32 -> u32 :=
  | x y -> match x with
    | 0 -> y
    | _ -> twice x + y

let {pub} square : u32 -> u32 :=
  | x -> x * x
LYREN
printf I | cat - "$D/functions.lyr" | "$tools/lsp_parse" > "$D/tree"
printf M | cat - "$D/tree" | "$tools/lsp_check" > "$D/marks"
printf C | cat - "$D/marks" "$D/tree" | "$tools/lsp_settle" | grep -x accepted
cat "$D/marks" "$D/tree" | "$tools/next_coda" > "$D/functions.cw"
```

The [host plan](dispatch.lyr) names two stages and five elements.

```lyren
let env.std.shader.compute.(kernel, each, broadcast, separate, four, dispatch)

let main :=
  | () -> (
    let k := kernel (["mix", "square"], [each, broadcast], separate, four);
    dispatch k 5
  )
```

Build that plan, send it to the compiler before the library and check the
shader following the 32-byte dispatch record.

```bash
case $(uname -sm) in
  'Linux x86_64')
    "$lyr" build //std/shader:dispatch --profile release
    cp .work/release/std+shader/dispatch "$D/dispatch" ;;
  'Darwin arm64')
    "$lyr" build //std/shader:dispatch --profile dev
    "$tools/darwin_arm64" < .work/dev/std+shader/dispatch.b0 > "$D/dispatch.o"
    cc "$D/dispatch.o" -o "$D/dispatch" ;;
esac
"$D/dispatch" > "$D/request"
cat "$D/request" "$D/functions.cw" | "$D/compile_spirv" > "$D/mix.gpu"
tail -c +33 "$D/mix.gpu" | spirv-val --target-env vulkan1.1 -
```

With the Vulkan headers, loader, `pkg-config` and a Vulkan 1.1 device, run
the optional host. Use only **trusted** kernels, dispatch records and inputs
for which the loops terminate. The host does not validate arbitrary SPIR-V.
On macOS use a loader with portability enumeration and a MoltenVK driver.
Select a driver with `VK_DRIVER_FILES` if necessary.

```bash
cc -std=c11 -O2 -Wall -Wextra -Werror $(pkg-config --cflags vulkan) \
  lyren/std/shader/vulkan.c $(pkg-config --libs vulkan) -o "$D/vulkan"
echo '0 1 2 3 4 10' | "$D/vulkan" "$D/mix.gpu" > "$D/out"
printf '%s\n' 100 144 196 256 324 | cmp - "$D/out"
```

The first five words supply x. The last word is y for every element. The
two stages evaluate `(2*x + 10)²` with no intermediate buffer. The zero
case returns y directly. The host reports the device on standard error.

## Floating-point inputs

Reuse the dispatch request and host from above. The first five words are
the bits of 0, 1, −1, 3 and a NaN. The last word broadcasts 1. Each lane
takes the mean of its two inputs, then squares the result.

```bash
cat > "$D/real.lyr" <<'LYREN'
let env.core.num.(f32)

let {pub} mix : f32 -> f32 -> f32 :=
  | x y -> (x + y) / 2.0

let {pub} square : f32 -> f32 :=
  | x -> x * x
LYREN
printf I | cat - "$D/real.lyr" | "$tools/lsp_parse" > "$D/tree"
printf M | cat - "$D/tree" | "$tools/lsp_check" > "$D/marks"
printf C | cat - "$D/marks" "$D/tree" | "$tools/lsp_settle" | grep -x accepted
cat "$D/marks" "$D/tree" | "$tools/next_coda" > "$D/real.cw"
cat "$D/request" "$D/real.cw" | "$D/compile_spirv" > "$D/real.gpu"
tail -c +33 "$D/real.gpu" | spirv-val --target-env vulkan1.1 -
echo '0 1065353216 -1082130432 1077936128 2139095041 1065353216' |
  "$D/vulkan" "$D/real.gpu" > "$D/out"
printf '%s\n' 1048576000 1065353216 0 1082130432 2143289344 | cmp - "$D/out"
```

The outputs encode 0.25, 1, 0, 4 and the canonical NaN. Each arithmetic
operation has its own [binary32 rounding step](../../../coda/spirv/README.md#binary32-arithmetic),
including across fused stages.

## Operations

Import the constructors and operations from `env.std.shader.compute`.
A `kernel (stages, inputs, output, tile)` describes a plan. Each stage is
an export name. Inputs are `each`, `broadcast` or `reverse`. Output is
`separate` or `replace i` for the zero-based input binding i. Select `one`,
`two` or `four` rows of 64 elements per workgroup. See the [ABI and
restrictions](../../../coda/spirv/README.md#requests).

| Expression | Result |
| --- | --- |
| `valid_plan k` | Check the shape, name bytes and binding numbers without I/O |
| `analyze k` | Write a request for dependence and uniformity analysis |
| `shader k` | Write a request for the SPIR-V module alone |
| `dispatch k n` | Write a request for a launch record and its shader |

The three writers borrow their inputs and stream one line to standard output.
An invalid plan or count traps before writing the first byte. Check the exit
status of each program. The compiler checks export types, calls, control flow
and conflicting access against the module. It writes a diagnostic and exits
1 on refusal. The host reads decimal words in binding order, one for each
broadcast and n for every other input. At n = 0 it consumes no words and
skips execution. Floats use their bit patterns. Each output word is printed
unsigned on its own line. Malformed input returns 2, device errors return 1.

The host takes the first Vulkan device and requires host-visible coherent
storage buffers. It supports little-endian hosts, at most 1,048,576 elements
and 4 MiB of shader code. It allocates separate host and device storage for
each binding, up to four arrays, and releases them on successful completion.
It is a single-launch example. Pipeline caching and automatic offload are open.
