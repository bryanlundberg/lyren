# Atomic forms

[Wire v1](README.md)

An atomic form reads or writes a word of the memory in one piece and says how it orders the
accesses around it. Together with [threads](threads.md) this is the profile
[Flat F3](../.x/spec/extensions.md#flat-f3) without volatile access. The verifier, the interpreter, the passes, the
[compilers for WebAssembly](#in-webassembly) and the lowerers for
[x86-64 and aarch64](#on-a-processor) know these forms.

```json
{"version":1,"memory":1,"exports":["main"],"functions":[
  {"name":"main","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["const","i32",0],["const","i32",1]],"end":["jump",[1]]},
    {"args":[],"body":[["atomic_cas","i32","acquire","relaxed",1,1,2]],"end":["switch",4,[[0,1]],[2]]},
    {"args":[],"body":[["const","i32",4],["load32",5],["add",6,0],["store32",5,7],["atomic_store","i32","release",1,1]],"end":["return",7]}
  ]}
]}
```

`main` takes the lock at address 0, adds its input to the word at 4 and gives the lock back.
With the input 7 it returns 7.

## Form

| Form | Inputs | Result |
| --- | --- | --- |
| `["atomic_load",W,order,a]` | An address | The word there |
| `["atomic_store",W,order,a,b]` | An address and a word | No result. Writes b |
| `["atomic_rmw",op,W,order,a,b]` | The same | The word that was there. Writes what op makes of it and b |
| `["atomic_cas",W,yes,no,a,b,c]` | An address and two words | The word that was there, and an `i32`. If the word is b, writes c and gives 1. Else writes nothing and gives 0 |
| `["fence",order]` | | No result. Orders the accesses before and behind it, and touches none |

- W is `"i8"`, `"i16"`, `"i32"` or `"i64"`. The words are `i64` for `"i64"` and `i32` for the
  others. Of an input only the low bits of the width count, also in the comparison, and a
  narrow result has zeros above. The lowest byte comes first.
- op is `"xchg"`, which writes b, or `"add"`, `"sub"`, `"and"`, `"or"` or `"xor"`. The result
  is taken modulo the width.
- The address is an `i32` without a sign and has to be a multiple of the bytes of W. Another
  one traps, and so does a word that leaves the memory. The address is looked at before
  anything is read or written, so a trap has changed nothing.
- A compare-and-swap never fails for equal words. It does not notice a word that was changed
  and changed back.
- All forms but `fence` need the field `memory`.

## Orders

What an order means is the [memory model](../../lyren/.x/spec/22-memory.md) of Lyren.

| Form | Orders |
| --- | --- |
| `atomic_load` | `relaxed`, `acquire`, `seq_cst` |
| `atomic_store` | `relaxed`, `release`, `seq_cst` |
| `atomic_rmw` | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `fence` | `acquire`, `release`, `acq_rel`, `seq_cst` |

`atomic_cas` has two of them. The first is for a run that writes, the second for one that only
reads.

| `yes` | `no` |
| --- | --- |
| `relaxed`, `release` | `relaxed` |
| `acquire`, `acq_rel` | `relaxed`, `acquire` |
| `seq_cst` | `relaxed`, `acquire`, `seq_cst` |

## Refusals

These come beside the [others](README.md#refusals).

| Code | Reason |
| --- | --- |
| P8 | A width, an order or an operation that is not a word of this page |
| G2 | An address that is no `i32`, or a word of another type than W has |
| G7 | A form other than `fence` in a module without memory |
| G11 | An order that the form does not permit, or a pair of them |

The order is looked at first (G11), then the memory (G7) and then each input (G1, G2). An
older tool refuses all of these forms with P8.

## In the interpreter

Each load gives the last word that was written, whatever its order is. A run therefore shows
the values and the traps but never a weak outcome. The orders count where the interpreter
looks for a [race](threads.md#in-the-interpreter) between threads. Each form is one step. An `atomic_rmw` with `and`, `or` or `xor` counts for as much
[work](README.md#run-a-module) as the plain operation.

## In the passes

No pass drops, joins, shares or moves an atomic form or a fence, whatever its order is and
whether anybody reads its result or not. None adds one to a path that did not have it.

| Pass | With atomic forms |
| --- | --- |
| `loads` | Forgets the memory at each of them, also at a relaxed one and at a `fence`. So no plain load takes a word from in front of it, and none takes the word that it read or wrote |
| `given` | Takes no number from the memory over one, neither in front of the call nor behind it |
| `dead`, `pure` | A function with one of them acts, so each call of it stays. The form itself stays, too |
| `share` | Two equal ones stay two |
| `charges` | Joins no `spend` and no `enter` over one, as with a store |
| `hoist` | Leaves each where it is. What only computes can leave a loop with one |
| `thread` | Lets no jump go through a block with one, so none is copied |
| `inline`, `embed` | Write a function with one in the place of its call, in the same order |

## In WebAssembly

`compile` and `compile_wasi` write the instructions of the
[proposal for threads](https://github.com/WebAssembly/threads), so an engine for such a module
needs it. Each of them is `seq_cst`, whatever order the form states.

| Form | Instruction |
| --- | --- |
| `atomic_load`, `atomic_store` | `atomic.load` and `atomic.store` of the width. A narrow load ends in `_u` |
| `atomic_rmw` | `atomic.rmw` with the same operation |
| `atomic_cas` | `atomic.rmw.cmpxchg` returns the old word. An equality test gives the success flag without reading memory again |
| `fence` | `atomic.fence` |

For `i8` and `i16`, `cmpxchg` wraps the expected word b to the access width before
comparing it and returns the old word with zeros above. The separate `i32.eq` compares
all 32 bits, so the compiler masks b to the same width for that test. For example, if
the byte is 255 and b is -1, the exchange succeeds and the flag must be 1.

The instruction itself traps for an address that is no multiple of the width, and for a word
that leaves the memory. Behind the memory of `compile_wasi` lies a page for the exchange with
the host, so there the code compares the address with the end first.

The memory is not `shared`, which these instructions do not need. A host with threads cannot
share it, and that comes with a compiler for the [forms that start one](threads.md#the-other-tools).

## On a processor

The programs for x86-64 and aarch64 have these forms. Two processes that share the memory
through an [import](imports.md) see each other's accesses as the orders say.

| Form | x86-64 | aarch64 |
| --- | --- | --- |
| `atomic_load` | `mov` | `ldr`, or `ldar` if it is not `relaxed` |
| `atomic_store` | `mov`, or `xchg` for `seq_cst` | `str`, or `stlr` if it is not `relaxed` |
| `atomic_rmw` | `xchg` or `lock xadd`. For `and`, `or` and `xor` a loop with `lock cmpxchg`. If nobody reads the old word, the operation itself with `lock` | A loop with `ldaxr` and `stlxr` |
| `atomic_cas` | `lock cmpxchg` | The same loop, which ends if the word is another one |
| `fence` | `mfence` for `seq_cst`, or else nothing | `dmb ishld` for `acquire`, or else `dmb ish` |

An address that is no multiple of the width traps before the access, as one outside of the
memory does. An entry for C has no memory, so the [library form](../arch/aarch64/README.md#object-file)
of aarch64 refuses a module with an atomic form. The pages of [x86-64](../arch/x64/README.md#atomic-forms)
and [aarch64](../arch/aarch64/README.md#atomic-forms) have the details.

## The other tools

| Tool | Answer |
| --- | --- |
| `narrow` and the lowerers for the other processors | `unsupported instruction`, also in a function that nothing calls |

[kinds.lyr](kinds.lyr) gives this answer as it does for [floats](floats.md#the-other-tools).

## In the cells

An atomic form has a cell for its terms behind the operation, and then its values.
[orders.lyr](orders.lyr) packs the width, the orders and the operation into it and says which
orders a form permits. `code.terms` has the cell. The upper byte of the operation has the type
of the words. The form is `words.atomic`, and a compare-and-swap defines two values.

## Not yet

- **Volatile access.** The [contract](../.x/spec/extensions.md#flat-f3) wants a mapping that
  was approved, but the format has [no field](../.x/spec/types.md#9-open-points) for one, and
  the [proposed forms](../.x/spec/instructions.md#7-atomic-volatile-and-device-access) take a
  pointer to owned memory, which Flat F3 does not have. So `volatile_load` and
  `volatile_store` are P8. [Issue 3537](https://github.com/ubugeeei-prod/lyren/issues/3537)
  has the questions of this list.
- **`min_u`, `max_u`, `min_s` and `max_s`.** The proposed table and the memory model have them,
  and the list of the contract does not. They are P8. A loop with `atomic_cas` does the same.
- **The other lowerers.** One drops the question to `kinds.lyr` and has a module `atomics` of
  its own in the place of [atomicless.lyr](../machine/atomicless.lyr). It has to check the address before the access and to keep each order or a stronger
  one. No instruction may be read twice or moved over a form where the order forbids it, and
  that holds for its own rules that join a load with its use as well.
