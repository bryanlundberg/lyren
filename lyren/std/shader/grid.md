# Map several outputs over a grid

Import `env.std.shader.grid` for a fixed one-, two- or three-dimensional
domain. The [views](views.lyr) describe binding numbers and offsets in
elements. Storage is supplied by the host. The functions still operate
on single values.

- `grid (width, height, depth, lengths, jobs)` uses one to four physical
  buffers and one to four jobs. Bindings start at zero. Set unused dimensions
  to one. Each job is `apply (name, destination, arguments)`.
- `affine_view (binding, offset, sx, sy, sz)` indexes one word at
  `offset + sx*x + sy*y + sz*z`. Use `forward n` and `backward n` for
  signed strides. Zero broadcasts a dimension. A view can be a destination
  or a source through `load view`.
- `x_coord`, `y_coord`, `z_coord`, `width`, `height` and `depth` are i32
  arguments. `indexed (k, name)` calls an index function of three coordinates.
  `gather (k, j)` takes the index from buffer j in row-major order.
  Both read binding k with zero padding for indices outside that buffer.
- `valid_grid plan` checks syntax, arities of the plan and binding numbers.
  [The writers](grid.lyr) borrow the plan and stream one request without
  allocating array storage. Bad syntax traps before the first output byte.
  `analyze_grid`, `grid_shader` and `dispatch_grid` select analysis, shader
  generation and generation with a launch record respectively.

The compiler checks the actual exports, the [bounds and independence of
the views](../../../coda/spirv/README.md#grids) and the single element type
of each binding. A rejected or inconclusive dependence test blocks code
generation. Different bindings must be disjoint. No loop is extracted
automatically. Only launch trusted, terminating kernels.

## Two outputs from one launch

Continue in the Bash session from [the vector example](compute.md#a-vector-and-a-scalar)
with `functions.cw`, `compile_spirv` and the optional Vulkan host built.
[transpose.lyr](transpose.lyr) applies `square` to six words and writes
`mix(x, y)` to a second output at `2*x + y`.

```bash
case $(uname -sm) in
  'Linux x86_64')
    "$lyr" build //std/shader:transpose --profile release
    cp .work/release/std+shader/transpose "$D/transpose" ;;
  'Darwin arm64')
    "$lyr" build //std/shader:transpose --profile dev
    "$tools/darwin_arm64" < .work/dev/std+shader/transpose.b0 > "$D/transpose.o"
    cc "$D/transpose.o" -o "$D/transpose" ;;
esac
"$D/transpose" > "$D/grid.request"
cat "$D/grid.request" "$D/functions.cw" | "$D/compile_spirv" > "$D/grid.gpu"
tail -c +65 "$D/grid.gpu" | spirv-val --target-env vulkan1.1 -
echo '1 2 3 4 5 6' | "$D/vulkan" "$D/grid.gpu" > "$D/out"
printf '%s\n' 1 4 9 16 25 36 0 1 2 3 4 5 | cmp - "$D/out"
```

The host consumes every readable binding in order and prints every writable
binding in order. It initializes write-only storage to zero. A read-write
binding participates in both streams. Zero width skips both streams and
the launch. The example host limits the grid to 1,048,576 points and each
binding to 1,048,576 words.

## Computed and data-dependent indices

Here the first result uses the export `lookup(x, y, z) = x*x + y - z`.
The second gathers through buffer 1. In each result the third index lies
outside the four-element source.

```bash
"$D/coda_asm" < tests/compiler/coda/graph/modules/gpu_grid.coda > "$D/look.cw"
{ echo 'DG 4 1 1 4,4,4,4 copy 2:0:1:0:0 0@lookup copy 3:0:1:0:0 0#1'
  cat "$D/look.cw"
} | "$D/compile_spirv" > "$D/look.gpu"
tail -c +65 "$D/look.gpu" | spirv-val --target-env vulkan1.1 -
echo '7 8 9 10 3 0 4 1' | "$D/vulkan" "$D/look.gpu" > "$D/out"
printf '%s\n' 7 8 0 0 10 7 0 8 | cmp - "$D/out"
```

Compare interleaved fields with an in-place transpose. Only the former
is safe for parallel execution.

```bash
for line in 'AG 4 1 1 8 copy 0:0:2:0:0 0:1:2:0:0' \
            'AG 3 2 1 6 copy 0:0:1:3:0 0:0:2:1:0'; do
  { echo "$line"; cat "$D/look.cw"; } | "$D/compile_spirv"
done
```

Expect `parallel control=uniform result=may-vary` and
`serial: cross-lane dependence` in that order.
