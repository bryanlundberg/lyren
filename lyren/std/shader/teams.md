# Call cooperative kernels from Lyren

Use the [S0 request writers](primitive.lyr) and the optional
[Vulkan host](vulkan.c) to call a kernel and consume its result in a Lyren
program. See the [schedules and ABI](../../../coda/spirv/teams.md) for
accepted expressions, limits and buffer layouts.

## Prepare the shaders

Continue in the Bash session from [the vector example](compute.md#a-vector-and-a-scalar)
with `coda_asm`, `compile_spirv`, `spirv-val` and the host available.
Build [product.lyr](product.lyr), which writes a request, and
[pipeline.lyr](pipeline.lyr), which makes two synchronous GPU calls.

```bash
for tool in product pipeline; do
  case $(uname -sm) in
    'Linux x86_64')
      "$lyr" build "//std/shader:$tool" --profile release
      cp ".work/release/std+shader/$tool" "$D/$tool" ;;
    'Darwin arm64')
      "$lyr" build "//std/shader:$tool" --profile dev
      "$tools/darwin_arm64" < ".work/dev/std+shader/$tool.b0" > "$D/$tool.o"
      cc "$D/$tool.o" -o "$D/$tool" ;;
  esac
done
"$D/coda_asm" < tests/compiler/coda/graph/modules/gpu_team.coda > "$D/ops.cw"
{ "$D/product"; cat "$D/ops.cw"; } | "$D/compile_spirv" > "$D/product.gpu"
tail -c +65 "$D/product.gpu" | spirv-val --target-env vulkan1.1 -
for op in scan sum; do
  { echo "DP $op 4 1 1 sum"; cat "$D/ops.cw"; } |
    "$D/compile_spirv" > "$D/$op.gpu"
  tail -c +65 "$D/$op.gpu" | spirv-val --target-env vulkan1.1 -
done
```

Import `env.std.shader.primitive`. Pass an arithmetic choice, a primitive
and an export name to `valid_primitive`, `analyze_primitive`,
`primitive_shader` or `dispatch_primitive`. The first checks the request
shape. The others write the analysis, shader or dispatch request before
the module. A bad shape traps before the first byte. The compiler checks
the export and proves the required loop properties.

- `exact_words` selects i32. Use `native_f32` only when device rounding
  and reassociation are acceptable. Buffers always carry raw words.
- `sum_rows (n, rows)` and `scan_rows (n, rows)` require an addition.
  The scan includes the current element and restarts for every row.
- `exchange_lanes (n, rows, mask)` requires an identity. Each group of 64
  reads its XOR peers. Missing peers supply zero.
- `matrix_product (m, k, n)` requires multiplication. The example requests
  a 9 × 11 by 11 × 17 native float product.
- `vectorize n` maps a straight-line expression four elements at a time.
- `offload n` requires a [GPU library](#offload-an-ordinary-loop) and
  selects a vector map or reduction for a recognized word loop.

## Run a Lyren program

On a little-endian POSIX host with Vulkan, pass a **trusted executable**
and trusted dispatch files in slot order. The program scans [1, 2, 3, 4]
in slot zero, then adds the prefixes [1, 3, 6, 10] in slot one.

```bash
"$D/vulkan" --run "$D/pipeline" "$D/scan.gpu" "$D/sum.gpu" > "$D/out"
printf '20\n' | cmp - "$D/out"
```

Import `run_gpu` and `finish_gpu` from [`env.std.shader.device`](device.lyr).
`run_gpu slot inputs outputs` borrows two byte regions and blocks for the
result. Concatenate readable bindings in binding order as little-endian
words. Reserve the exact byte length of all writable bindings in that
order. An input may double as an equal-sized result because the program
sends the entire input first. The host creates separate device buffers and
a fresh Vulkan launch for each call. Device data does not persist.

The host starts the program by path without a shell. Standard input and
output are reserved for the session. Each call writes a slot byte (0..254),
two little-endian u32 byte lengths and the payload. The host checks the
lengths against the selected record before accepting the payload and
replies with byte zero followed by the output. `valid_call` checks slot,
word alignment and a 16 MiB maximum per region. A missing slot or shape
mismatch ends the session with status 2. A failed or short reply traps in
Lyren. Call `finish_gpu 0` once to send byte 255 and enable ordinary stdout.
Use the native unbuffered S0 byte streams. The host handles both LGP1 and
LGP2, including the [grid limits](grid.md). No driver is needed for
compilation or the [CPU checks](../../../coda/spirv/README.md#tests).

## Offload an ordinary loop

Opt in at the public function declaration with
[`@gpu`](../../.x/spec/18-interfaces.md#gpu-loop-opt-in). Ordinary builds
and calls still run on the CPU. Use the separate `V` request to collect
marked exports, then select one by name with `auto`. Analysis (`AP`) and
generation (`KP`, `DP`) never launch the shader. Run it explicitly with
the Vulkan host or [`run_gpu`](#run-a-lyren-program).

Here `auto` specializes the first argument to 129 and recognizes a sum.
The only input word is the initial accumulator. The result should equal
1 + 129 × 130 / 2.

```bash
cat > "$D/total.lyr" <<'LYREN'
let env.core.num.(u32)

let {pub} @gpu total : u32 -> u32 -> u32 :=
  | n acc -> match n with
    | 0 -> acc
    | _ -> total (n - 1) (acc + n)
LYREN
printf I | cat - "$D/total.lyr" | "$tools/lsp_parse" > "$D/tree"
printf M | cat - "$D/tree" | "$tools/lsp_check" > "$D/marks"
printf C | cat - "$D/marks" "$D/tree" | "$tools/lsp_settle" | grep -x accepted
printf V | cat - "$D/marks" "$D/tree" | "$tools/next_coda" > "$D/total.gpu-input"
{ echo 'AP auto 129 1 1 total'; cat "$D/total.gpu-input"; } |
  "$D/compile_spirv" | grep -x 'parallel auto-countdown i32'
{ echo 'DP auto 129 1 1 total'; cat "$D/total.gpu-input"; } |
  "$D/compile_spirv" > "$D/total.gpu"
tail -c +65 "$D/total.gpu" | spirv-val --target-env vulkan1.1 -
echo 1 | "$D/vulkan" "$D/total.gpu" > "$D/out"
printf '8386\n' | cmp - "$D/out"
```

For a [memory loop](../../../coda/spirv/teams.md#recognizing-a-loop),
supply the current memory prefix and apply an update result to that prefix.
Offload is explicit. Unrecognized loops fail at compilation.
