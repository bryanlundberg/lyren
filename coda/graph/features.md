# Features of the processor

A **feature** is a group of instructions that only some processors of a kind have. A module
can ask for one while it runs and choose between two functions. This is
[chapter 4 of the proposal](../.x/spec/vectors.md#4-processor-features), as far as it is there.

| Form | Meaning |
| --- | --- |
| `%r := cpu(x64.avx2)` | An `i32`: 1 if the processor has it and the system keeps its registers, else 0. It is no action, and the answer never changes during a run |
| `!need(x64.avx2)` behind the result of a function, in front of its `{` | Only a processor with these features runs this function. The lowerer may use their instructions there |

| Name | The processor has |
| --- | --- |
| `x64.avx2` | AVX2, and the system keeps the upper halves of the registers |
| `x64.sha` | The SHA extensions, with SSSE3 and SSE4.1 |
| `aarch64.sha2` | FEAT_SHA256 |

Any other name is `unsupported feature`. An empty list is T3, and a name that stands twice
is T7.

## Guarded functions

A function that needs a feature is guarded. A call, `⇒`, `&@` or `spawn` names it only
where the feature is known:

- in a function that needs it, too, or
- behind the edge for 1 of a switch on the `cpu` value, if no other edge leads to that
  block. The edge of `_` counts as the one for 1 if there is one for 0 and none for 1.

What a block knows holds in all blocks that it [dominates](README.md#values). Anything else is
`G14@FUNCTION.BLOCK.INSTRUCTION`, and `G14@exports.NAME` is an export that needs something.
[guards.lyr](guards.lyr) looks at a function only if it names a guarded one.

```text
coda 2 {
  export @sum
  @wide(%0: i32) → i32 !need(x64.avx2) {
  ^0:
    ← %0
  }
  @plain(%0: i32) → i32 {
  ^0:
    ← %0
  }
  @sum(%0: i32) → i32 {
  ^0:
    %1 := cpu(x64.avx2)
    ? %1 { 1 ↦ ^1, _ ↦ ^2 }
  ^1:
    ⇒ @wide(%0)
  ^2:
    ⇒ @plain(%0)
  }
}
```

`!need` says which processor may run a function and never what it computes. The interpreter
runs `wide` like any other function, and a tool that has no use for a feature can drop it.

## Steps of SHA-256

Five [operations on vectors](vectors.md#steps-of-sha-256) belong to a feature, since without it
each would be a long calculation that the program writes better itself. Only a function that
needs `x64.sha` or `aarch64.sha2` may have them. Else it is G14, and a test in front of the
block does not change that. So a pass can move a step within its function like any other value.

| Step | `x64.sha` | `aarch64.sha2` |
| --- | --- | --- |
| `sha256_two` | `sha256rnds2` | G14 |
| `sha256_abcd`, `sha256_efgh` | G14 | `sha256h`, `sha256h2` |
| `sha256_mix` | `sha256msg1` | `sha256su0` |
| `sha256_next` | `palignr`, `paddd`, `sha256msg2` | `sha256su1` |

A lowerer writes a trap for a step that its target lacks, since no call leads there. So one
module can have a function for each kind of processor, and the program chooses.

The instructions of x86-64 have no form of AVX. A function that needs both `x64.sha` and
`x64.avx2` therefore has the old form for all its vectors.

## Who answers

| Tool | Answer |
| --- | --- |
| The interpreter | 0. With `+x86_64.avx2`, `+x86_64.sha` or `+aarch64.sha2` behind the fuel of its [request](README.md#run-a-module) that one is 1 |
| `x64_linux`, `x64_windows` and the lowerer for a linker | They ask the processor [when the program starts](../arch/x64/README.md#avx2) |
| `aarch64_linux`, also for a linker | It asks for `aarch64.sha2` [when the program starts](../arch/aarch64/processor.lyr). The others are 0 |
| `aarch64_macos` | 1 for `aarch64.sha2`, which every Mac with such a processor has. The others are 0 |
| All other lowerers, and the tools for WebAssembly | 0. [features.lyr](features.lyr) turns each `cpu` into a literal behind the verifier and forgets the needs |
| The pass `bare` | 0, before the other passes. What only the edge for 1 reached is gone then |
| The pass `bare_a64`, which `bare lanes aarch64` has in its place | The same for the features of x86-64 |

A producer for one of the others writes `bare` in the place of `all` in its
[request to `optimize`](README.md#optimize-a-module), so that the program does not carry the
code for a processor that it never meets.

## In the passes

- `inline` and `embed` write a function only into one that needs at least the same.
- `embed` lets a function with needs [weigh eight times as much](embed.md). Its caller chose it for its
  speed, and each call would take its vectors out of their registers.
- A `cpu` in a function that needs its feature is the literal 1.
- `share` keeps one `cpu` of several, as of any operation without an action.
- No pass moves a `&@` out of its block or turns a call through a reference into one by name.

## What is not there

- Other features: `fma`, `avx512f`, `ssse3`, more of aarch64. A name in
  [words.lyr](words.lyr) and a test in the start code are what each one takes. A set of them
  has seven bits.
- Features that imply each other, and a target that promises one.
- `cpu` in an `ET_REL` library for x86-64. There it is 0.
