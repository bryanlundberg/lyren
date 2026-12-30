# Storage, failures and instances in the direct compiler

[Direct compiler](README.md) · [Order of work of Coda](../../coda/.x/spec/overview.md#7-order-of-work)

This proposal covers storage, failures and generic functions in Program mode.
The [supported fragment](README.md#supported-fragment) records what runs. The
remaining steps add no form to Wire v1 and change no rule of the language.
Where a proposal differs from a chapter, the chapter wins.

Futures, handlers and workers are in [a text of their own](suspension.md). The
[coverage](coverage.md) goes through the chapters and says what is designed, what is not,
and what needs more than flat memory.

## 1. What the contracts ask

| Contract | Consequence here |
| --- | --- |
| An array is an inline value, a cell is a place, and a box, a recursive payload and a vec buffer each need a request ([21](../.x/spec/21-resources.md#placement-and-costs), [25](../.x/spec/25-placement.md#finite-representation-and-costs)) | Two kinds of storage, see [section 2](#2-two-kinds-of-storage) |
| A function value is code and a product of places. No heap promotion, no universal form ([28](../.x/spec/28-computation.md#functions)) | Captures lie in line |
| A request that finds no room is `fail oom`, and never retries elsewhere ([25](../.x/spec/25-placement.md#finite-representation-and-costs)) | The memory running out is that failure too |
| Safe code reaches no trap, and the stack is compared before it grows ([30](../.x/spec/30-execution.md#panic-free-safe-code), [31](../.x/spec/31-cost.md#stack-capacity)) | Failures are edges. Frames are charged to `room`. What happens when it is used up is [open](#10-differences-and-questions) |
| Every exit cleans up once, in reverse order of acquisition ([26](../.x/spec/26-destruction.md#exit-paths)) | A list of owners for each scope |
| `main` names a failure on the error stream and leaves with 1, and an `exit` is the status ([30](../.x/spec/30-execution.md#program-entry)) | `send` and `stop` |
| The type chooses the memory, never whether a proof was found. Flat memory comes first ([overview](../../coda/.x/spec/overview.md#5-duties-of-the-lowering)) | One table by type |
| Type parameters are specialized ([overview](../../coda/.x/spec/overview.md#4-how-lyren-reaches-words-calls-and-branches), [F9](../../coda/optimizations/facts.md#f9-one-version-per-type-and-dictionary)) | Instances, see [section 6](#6-instances) |
| A tail call reuses its frame. One with cleanup behind it is no tail call ([ADR-072](../../coda/.x/spec/decisions.md#adr-072)) | It is an ordinary call, see [section 3](#calls) |
| Size, alignment, stride and tags are those of the target ([24](../.x/spec/24-layout.md#a-checked-domain-per-type)) | One [layout](#layout) for everything in memory |

[Frames](frames.lyr) already hold fixed arrays, cells and captures that stay
in the call. [Request blocks](requests.lyr) for boxes and vec buffers go back
on drop. Program mode refuses uses of the bump heap, including captures that
escape. The tables below describe the intended layout also for those cases.

## 2. Two kinds of storage

| Type | Value in registers | In memory | Storage |
| --- | --- | --- | --- |
| [Numbers](coverage.md#numbers) up to 64 bits, `bool`, `()`, loans, slices, `str` | Its words | Its [layout](#layout) | None |
| Product, record, `option`, `result`, sum that is not recursive | The words of its parts, up to 16. A larger one is the address of a place | Its layout | None |
| `array t n` | The address of a place | n elements, each a stride apart | Frame |
| `cell t` | The address of a place | The contents | Frame |
| `vec t` | The address of a place | Buffer, length, capacity, provider | Frame, and a request for the buffer |
| `box t`, recursive sum | A handle, one word. A constructor without a payload is an odd number, as now | The handle | A request for the payload |
| Function | A tag and the captures | The same | None |
| `provider` | The address of its counter | The address | Frame of the place that [ends the arena](../interpret/storage.md), or fixed for a constant |

- **Frame storage** lives as long as a scope. It is no request, no effect and no failure.
  Its size comes from the type, or it has a
  [region of its own](#places-of-a-size-that-is-an-input).
- **Requested storage** comes from a provider, belongs to one owner, and goes back at the
  owner's drop.

Words have types, and an edge cannot pass an `i64` where another passes an `i32`. So the
alternatives of a sum, of a failure and of a function share columns by type: as many
`i32`, `i64`, `f32` and `f64` as the alternative with the most of each needs. A list in
Coda has at most 128 entries, so a value of more than 16 words goes by address, and the
type alone decides that. A function that still has too many inputs is refused by name.

Which sum is recursive follows [chapter 25](../.x/spec/25-placement.md#finite-representation-and-costs):
one whose way back leads through a box, a vec or a function stays in line. Chapter 21
says otherwise ([#3588](https://github.com/ubugeeei-prod/lyren/issues/3588)).

An array in a box, a field or an element lies there in line. A copy into it writes its
bytes and nothing else, as [chapter 21](../.x/spec/21-resources.md#copying) counts it. Only
a large `nat` or `int` inside of it needs [more](coverage.md#numbers).
A value that moves into a new place is written there too, so no pointer to an old place
survives. The checker has shown that no loan of it lives then.

`mut e` makes a place in the frame for a value of any type, laid out as in memory. So a
loan `mut t` is one address for every t.

### Layout

Words in registers are the compiler's own affair. Bytes in memory are not: the stride of
an array, a view of bytes, a foreign call and `mem.size_of` show them
([24](../.x/spec/24-layout.md#addresses-and-offsets)). So one function gives size,
alignment, stride, offsets and tag of a type, and every access and query asks it.

- An `array u8 4` has 4 bytes and is read with `load8`. A `bool` has
  one byte, a tag the fewest whole bytes, and an `option (fin 255)` one byte in all.
- `layout packed`, `layout c` and `layout (align n)` are cases of the same function.
- An address in flat memory is an offset of 4 bytes, and the native profile promises 8.
  Where somebody can see it, memory has the
  [address of the machine](hosts.md#2-addresses-in-memory) instead.
- N is a multiple of 8. If a place needs more than that, its address is rounded up, and N
  has the bytes for it.

### Towards owned memory

Frame places and blocks resemble the `slot` and `alloc` of
[step F2](../../coda/.x/spec/memory.md#2-objects), but step P3 is no exchange of forms.
F2 cannot yet say who owns an object inside a tree or a sum
([gap 6](../../coda/.x/spec/overview.md#10-what-is-missing-for-all-of-lyren)), a `slot`
never leaves its function while section 3 hands bytes to the callee of a tail call, and
a cell that several loans reach needs a grant for each access. These stay in flat memory
until P3 has an answer.

## 3. Frames

### The address of a frame

The module states a `room`, and flat memory has a region of just as many bytes. A
function whose frame has N bytes does this at its entry:

```json
[["enter",64],["room"],["const","i32",1024],["add",0,1]]
```

The sum is the address of its frame, here for N = 64 and a region that starts at 1024.
Each thread has [a room of its own](../../coda/.x/spec/host.md#4-threads), so with workers
the start differs for each, and functions get it as an [input](suspension.md#6-workers).
The rest of the code sees only an address for each place. That address can also lie in a
[state](suspension.md#3-the-state-of-a-computation).
`leave` ends the frame. So there is no second stack pointer, and what the program charges
is what it uses. No pass changes a charge
([rules](../../coda/.x/spec/semantics.md#charges)), so the addresses stay disjoint.

- N has the places of the function and its inputs that lie in
  memory. A function without any has N = 0 and no charge.
- A function in a cycle of calls that are no tail calls has a charge too, since the
  [bound of the machine stack](../../coda/machine/README.md#the-bound-of-the-stack) needs
  one there. Each N that is not 0 is at least 64. The bound multiplies the room by the
  worst number of stack bytes for one charged byte. It has to stay below 247 MiB, and
  with N = 8 in one small function a room of 8 MiB was refused.
- **Only a cycle compares** ([Coda](../../coda/.x/spec/memory.md#10-stack-capacity)). For
  calls without a cycle the deepest way is known, and the module states a room that is
  larger by that much. That includes what a tail call copies below its frame. So a
  function in no cycle never fails here. The cycles are those of the graph of calls, with
  every candidate of a `switch`, so a call of an unknown function can close one that no run
  takes.
- A room for which the system has no stack is refused by the lowerer of the processor. A
  large array beside a recursion can cause that, since the whole room is multiplied.
- In a cycle the caller compares `room` with N + W + D. W is the deepest way through calls
  that leave the cycle. D is the deepest frame of a cleanup: a drop, a
  destructor, a `defer` or a `release`. So a cleanup never asks for room. One without a
  bound is refused.
- If less is left, no callee starts and the comparison takes its failure edge. By
  [chapter 31](../.x/spec/31-cost.md#depth-and-effects) this is `fail stack_full`, built
  like any failure, so that it runs all cleanup and `attempt stack_full` takes it. No
  checker infers it yet. Until then the comparison
  [ends the program](recursion.md) with `Not completed: the call stack is full` and status
  3, as the [generator](../generate/program.md) does, and no cleanup runs.
- Each call from outside starts with the [full room](../../coda/graph/imports.md), also one
  that comes from inside of an import. It would write over the frames of the call that
  waits. So a unit with such an import has the start of its frames as
  [one more input](hosts.md#exports). The lowerers refuse such an import so far.
- A place is live from its initializer to the end of its scope, and scopes without a
  common point share bytes. Its bytes are not zero, so `stack.array` writes the default of each
  element, which is not always zero.
  The [note on `fill`](README.md#forms-for-memory) is no longer true then.

### Calls

| | Rule |
| --- | --- |
| Loan | The address. The place stays in the frame of its owner |
| Owned input that lies in memory | It belongs to the frame of the callee, at its top. The caller has compared the room, so it writes the bytes below its own frame, once all inputs are evaluated and right before the call |
| Result that lies in memory | The caller passes the address of a fresh place, and the callee writes there. A tail call passes it on ([destination passing](../.x/spec/25-placement.md#destination-passing)) |
| Failure | The place of the result then has no value, and nobody drops it. A payload that lies in memory needs a place too: the caller passes one that fits the largest, a tail call passes it on, and it belongs to the `attempt` that takes the failure |
| `box.init`, a field or an element that is built for the first time | The address of the final place is passed in the same way, for a value of any type that has more than 16 words or lies in memory. `box.init` takes the block first and skips its body if there is none. If the body fails, the block goes back without a drop of what it should hold. An assignment to a place with a value gets a fresh place first and moves, since the new value may read the old one or fail |

For fixed sizes, [fr_prepare_tail_args](frame_calls.lyr) can move one place
directly when no owner remains to drop. Otherwise it stages the arguments
below the frame, drops the remaining owners and copies the staged bytes to
the callee's frame. The caller ends with `leave` and `tail`. This keeps such
a loop in one frame:

```lyren
let turn : u32 -> array u32 3 -> u32 / diverge :=
  | 0 xs -> xs[1]
  | n xs -> turn (n - 1) [xs[1], xs[2], xs[0]]
```

A module written by hand in this form, with a frame of 32 bytes and a room of 96, made ten
million turns on x86-64 Linux in 0.1 s. With an ordinary call in place of the tail call
and a room of 65,536 bytes, 1,000 turns gave their value and ten million ended with status
3. All three ended the same way behind the passes of `optimize`.

A call in tail position is an ordinary call in each of these cases:

- One of its inputs *holds* a loan of a place of this frame: directly, in a part, in a
  capture, in a cell or a state, or as a [link or a provider](suspension.md#links). The
  [captures of a lent function](#functions-as-values) and a
  [description](#types-without-an-instance-of-their-own) made here count as loans too.
- An entry of [section 5](#who-owns) is still live. The drop then follows the call. It may go
  before the call only if nobody can tell: it is no `defer`, no destructor and no provider
  of the program is in it, and no input of the callee holds a loan of it.
- The two functions do not have the same failures in the same order. A tag of the callee
  would mean another failure to the caller's caller, although Coda sees equal types. The
  ordinary call translates the tag.

A box or a node that a pattern takes apart ends there: its block goes back once the parts
are out, before the arm runs. So `len` over a list by `cons (_, xs)` is a loop in one
frame. If a provider of the program can see the release, it comes at the end of the arm.

### Places of a size that is an input

`let data : array u8 n := take n` has a size that no text shows, and `enter` takes a
literal. By [chapter 10](../.x/spec/10-elaboration.md#runtime-indices) it asks for no frame
of a variable size and no heap. So such places have a region of their own behind the
frames. Two words in the record of the [worker](suspension.md#6-workers) say how much of it
is used from its lower and from its upper end. A sum, a pair with its length, or a
function whose captures have such a size is also such a place. Its size follows from the
tag and the numbers in it.

| Place | Rule |
| --- | --- |
| Never changes its size | At the lower end. A scope takes the bytes at the start of the place and sets the end back at every exit |
| Can change its size, as `mut` with a pair `(size : nat, array u8 size)` | The frame has a *handle*: address, capacity, size. The bytes are at the upper end. A value that fits is written there. A larger one gets new bytes, at least twice the old capacity, and the old ones are *dead* |
| A result, or the payload of a failure | The callee drops the rest, moves the value down to where the lower end was at its entry, and sets the end behind it. The caller takes it over from there, with its size |
| An owned input of an ordinary call | It lies in the region, and the callee gets its address |
| An owned input of a tail call | Move all the inputs in parallel to the lower end at entry, then set the end behind them and issue `tail` |

A [`copy`](../../coda/.x/spec/semantics.md) acts as if it first read its whole source.
For a tail call with arguments `b, a`, copying `b` over `a` can destroy
bytes of `a` that the next instruction still needs.

1. Evaluate the arguments and save their addresses and sizes in the frame.
   Compute their final offsets with alignment. Check all sizes and sums for
   overflow before moving anything.
2. To break cycles, stage the entire argument list in a disjoint range above
   both the current lower end and the end of the destination. Allow one
   argument layout plus the padding to align its base. Check that it fits
   below the upper end with the cleanup reserve intact. On failure take
   the [full room](#the-address-of-a-frame) edge before transferring ownership.
3. Copy each argument to its slot in that range. Keep the range live through
   cleanup and drop only the owners left in the caller. Move each staged value
   to its final slot, fix its address and release the scratch space. The move
   transfers each duty once. Release any vacated upper-end slots without
   dropping the moved values. Charge dynamic scratch to the [bounds](coverage.md#bounds).

For a regression, take adjacent byte arrays `a = [1, 2]` and `b = [3, 4, 5]`
with lengths supplied at run time. Swapping them must give `[3, 4, 5, 1, 2]`.
The sequential moves give `[3, 4, 5, 3, 4]`. Five spare bytes suffice here.
With four, the staged move must fail before either source changes. For the
fixed-size control see [frame_swap_widths](../../tests/compiler/coda/next/frame_programs.txt).

- The upper end is a stack with dead entries, each with its size and a mark. When an entry
  dies, all dead ones at the end of the stack go. So a callee or an inner scope can
  enlarge a place of an outer one, and no other place moves. At the lower end the new
  bytes would go with the inner scope. The value itself does move: only an assignment of
  the whole changes its size, and the checker rejects that while a loan of it lives.
- Since a capacity doubles, the old bytes of one place are together less than its capacity.
  Another waste has no such bound by itself: if an outer place grows while an inner one
  lives, the bytes of the inner one stay behind its end, until the outer one ends.
  Another growth of the outer one does not free them, since its new bytes are taken before
  the old ones are dead. Each growth can hold back what lived at that time, and a place
  that doubles grows only a few times.
- A model with 20,000 random programs found no overlap and an empty stack at the end. A
  version that kept dead entries was caught.
- The size is computed from the lengths and compared with what is left between the ends
  before anything is written. A refusal takes the same edge as a
  [full room](#the-address-of-a-frame), and here a function in no cycle can take it too.
  The row has no failure for that either, which is part of
  [#3575](https://github.com/ubugeeei-prod/lyren/issues/3575).
- **A cleanup asks for nothing here.** A drop and a destructor get such parts at the place
  where they lie, and not as a copy. If a destructor or a `defer` has such places of its
  own, their size has to follow from the sizes in the value. The entry of the value then
  compares it too and raises a word for the *reserve*, which every other comparison leaves
  free. The largest one is enough, since cleanups run one after the other. If the size
  does not follow, the unit is refused.
- The machine stack does not grow with it, so its bound stays right.
- In a [state](suspension.md#3-the-state-of-a-computation) such a place is possible if its
  size follows from the captures. The state is then itself a value of such a size. If
  the number is found while the computation runs, the unit is refused. A vec does
  the same with a provider.

A module written by hand nested 400 such places of 1 to 400 bytes, found all bytes right,
and had its end back. With 700 the region was too small. It took the failure edge and had
its end back, too. That module did not exercise the upper end or tail calls.

#### Replaying the swap

This hand-written module isolates the moves. The inputs are the length of
`a` out of five bytes and the available scratch bytes. It returns a refusal
flag and all five bytes. A refusal here tests the preflight check only.
The program's response to a full region remains open in #3575.
The fixed-size controls, `frame_turn_small` and `frame_swap_widths`, are in
[frame_programs.txt](../../tests/compiler/coda/next/frame_programs.txt). The second
swaps a three-byte array before a two-byte one, so writing the first destination can
destroy both bytes of the second source. Its result must be `(3, 4, 5, 1, 2)`.

```json
{"version":1,"memory":1,"data":[[0,"0102030405"]],"exports":["swap"],
 "functions":[{"name":"swap","results":["i32","i32","i32","i32","i32","i32"],
 "blocks":[
   {"args":["i32","i32"],"body":[["const","i32",0],["const","i32",5],
     ["lt_u",3,0],["lt_u",1,3],["or",4,5]],"end":["switch",6,[[0,1]],[2]]},
   {"args":[],"body":[["sub",3,0],["add",3,7],
     ["copy",3,0,7],["copy",8,2,0],["copy",2,3,3]],"end":["jump",[2]]},
   {"args":[],"body":[["const","i32",1],["const","i32",2],["const","i32",3],
     ["const","i32",4],["load8",2],["load8",9],["load8",10],["load8",11],
     ["load8",12]],"end":["return",6,13,14,15,16,17]}
 ]}]}
```

Give [evaluate](../../coda/graph/README.md#run-a-module) one request and
the module per run. Check the same answers after `optimize all`.

| Request | Answer |
| --- | --- |
| `100 swap 2 5` | `return 0 3 4 5 1 2` |
| `100 swap 3 5` | `return 0 4 5 1 2 3` |
| `100 swap 2 4` | `return 1 1 2 3 4 5` |
| `100 swap 6 5` | `return 1 1 2 3 4 5` |

Replace the three copies with `["copy",2,0,7],["copy",7,2,0]` to reproduce
the sequential move. The first request now gives `return 0 3 4 5 3 4`.

## 4. Requests

Behind the frames lies the rest of the memory. A block has 8 · 2^k bytes and no header,
since whoever drops it knows its [layout](../.x/spec/26-destruction.md#storage-obligations):
the type for a box or a payload, the capacity and the stride for a buffer. Fixed words in
front of the frames hold the cursor and one list of free blocks for each k. A free
block has the address of the next one in its first word. Address 0 stands for none.

1. A request first asks its provider. An arena counts slots and gets none back, also when
   the block is used again ([25](../.x/spec/25-placement.md#destination-passing)). A
   vec asks for its slots as the
   [evaluator](../interpret/storage.md#vecs) does.
2. It then takes a block from the list, or a new one at the cursor. All sums are checked
   against the end without wrapping.
3. If either refuses, the answer is `oom`: the failure of a box or a constructor, and
   `err (x, oom)` of a push. A count that was taken for a block that is not there goes
   back, so a refusal changes nothing.
4. A drop puts the block in front of its list.

A vec takes its new buffer before it gives the old one back, so a refused push leaves
it as it was ([43](../.x/spec/43-operations.md#reserve-and-relocation)). Blocks of
different sizes never join. That wastes at most half of a block, and for sizes that a
program has stopped using their high water mark.

### Other providers

`arena` is one case of a provider. A provider that a program supplies has the
[operations](../.x/spec/43-operations.md) `reserve` and `release` for a layout. A
provider value is then a tag and an address, and a request is a `switch` over the
providers of the unit, as for [functions](#6-instances).

| Subject | Rule |
| --- | --- |
| Request | Size and alignment, not a number of slots. `arena` counts one slot and takes a block as above |
| Release | Has to reach the provider that gave the block ([26](../.x/spec/26-destruction.md#storage-obligations)). A vec has it in its header. If a unit has such a provider, every other block gets a word in front of it that names its provider. That is decided for the whole unit and never by a proof |
| Alignment above 8 | The block is larger by that alignment, and its address is rounded up. The drop computes the start from the layout and a word in front |
| Reset of an arena | The checker has shown that nobody reaches its blocks. Those of owners that were dropped are back already. `no_drop` and a cycle of `rc` leave some behind, so in a unit with either, each block of an arena is in a list of that arena, by two addresses in its [header](#headers). A drop takes it out, and the reset gives back what is left |
| Renewal | A provider may enlarge a block in place. The vec then keeps its elements |
| `fixed` vec | A length and N slots in line, in the frame or in its owner. It asks nobody |
| Capacity | A size that does not fit in the memory is compared before the multiplication and is the failure that [chapter 43](../.x/spec/43-operations.md#reserve-and-relocation) names, before any request |
| Provider that a function returns | The caller passes a place for its counter, as for a result in memory |

### Headers

Some blocks have words in front of the address that their owner has. The type and the
unit decide which, never a proof, so whoever drops a block knows its header. From the
block outwards:

| Words | When |
| --- | --- |
| The parent and the edge of the [walk](#drops-without-recursion), then the fields that a destructor took | The type is in a cycle that needs them |
| The next and the previous block of an arena | The unit has a reset, and `no_drop` or `rc` |
| The provider | The unit has a provider of the program |
| The start of the block | The alignment is above 8 |

They belong to the block that is taken from the lists, and no view shows them. But a
provider of the program is asked for the size, and a vec asks for
[exactly its slots](../.x/spec/43-operations.md#reserve-and-relocation). So a type that
needs a header is refused with such a provider until the language says whether a request
may be larger ([#3598](https://github.com/ubugeeei-prod/lyren/issues/3598)).

### Operations on raw blocks

`mem.reserve` gives an `owned_block`: the address, the layout and the provider. It has an
entry like a box, but its drop only releases. `mem.release` ends that entry. A place that
is *pinned*, as a [state after its first poll](suspension.md#3-the-state-of-a-computation),
is never copied. The checker rejects a move of it and the growth of a vec that holds
one, and the lowering refuses the unit if it meets such a move.

### Counted owners

`rc` and `arc` have one block with the strong count, the weak count and the payload. All
strong owners together hold one weak count. The last one drops the payload and then gives
up that count. Only the step of the weak count to 0 gives the block back. So a weak handle
inside of the payload cannot free the block under it. `arc` counts with atomic forms, `release`
on the way down, and `acquire` before the payload is dropped and before the block goes back.

## 5. Drops

### Who owns

The checker decides moves and loans, but `next_coda` does not get all of that today. The
[marks](../elaborate/marks.lyr) have types and what a name denotes. Which field moves out,
where a value is lent without a sign for it, and what an argument that no input names
stands for is in the answer of `lsp_settle` to its request
[`E`](../elaborate/README.md), and [the build](../cli/program.lyr) does not hand it on. The
lowering must not find this out a second time by its own rules. So step 0 brings that
answer here.

Each scope has a list with an entry for each value that owns a request.
Whether a type does follows from its parts, after the parameters of an instance are
replaced.

- A binding, an input and a temporary that waits for later arguments add an entry. An
  owned input belongs to the callee from the call on.
- A move, the result included, ends the entry. A move of one field leaves entries for
  the others.
- Each exit drops the live entries, the last one first: the end of a scope or an arm, a
  call in tail position after it returned, and every failure edge up to its `attempt`.
- If one arm moved a value and another did not, the value has a word that says so, as an
  input of the block where they meet. The drop at the end of the scope reads it. It is
  no part of the value.
- An assignment evaluates the new value, stores it, and then drops the old one if there
  was one. After a move there is none, and after a move in one arm the word says so. The
  word is set again. The entry keeps its place in the order.
- `no_drop x` makes no entry. `into_inner` makes one again.

Frame storage needs no entry. A cell or an array has one if what it holds owns a request.

- `let _ := with defer e;` adds an entry whose drop runs e. An `e` that can stop makes the
  exit [a point of the state](suspension.md#4-scopes-and-cancellation).
- A value that has to be consumed never has an entry at an exit. If one is left, the
  checker has made a mistake, and the unit is refused.

### How a value is dropped

One function for each type runs the destructor of the type if there is one, drops the
fields that are still live in reverse order, and then gives the block back. A type with
a destructor always has an entry, also without a request.

- The destructor gets the live parts as owned inputs, and never a loan of a whole with a
  hole in it. A field that it consumes is
  [no longer live](../.x/spec/26-destruction.md#exit-paths) behind it. If only some paths
  consume it, the destructor gives back a word for it. On a cycle that word has to wait
  during the walk. So it writes 0 into a field that leads down, which is no address, and
  for other fields there is a mask in the [header](#headers).
- A value that a field was moved out of has entries for the rest and one for its
  destructor, which runs first. The checker has made sure that the destructor does not
  need the moved field.
- A destructor has no failure and no stop. Its deepest frame is part of D.

The checker does not take destructors with effects [yet](../interpret/README.md), so no
test can see their order so far.

### Drops without recursion

[Chapter 31](../.x/spec/31-cost.md#stack-capacity) counts destruction as part of the
stack, and cleanup must not ask for room that may be refused. A list of a million nodes
is a legal value. So a type that contains itself is not dropped by a call of itself. This
holds for a recursive sum and for a cycle through a box, a vec, an `rc`, the captures
of a function, a [package](#6-instances) or a [state](suspension.md), as in
`cons (u32, box list)`.

A *container* is a block or an element of a buffer. An *edge* is a place in a container
that leads to a container of the same cycle. Its number says type, alternative and field,
and which element if the field is an array in line. The walk has the address of its
container, and the parent with the edge that led here. To go down it has to keep the
parent of the parent, and nothing else. There are two ways, and the type decides:

| Cycle | Where that is kept |
| --- | --- |
| At most 4 edges, every container a multiple of 4, and no mask | In the field that leads down, which nobody reads any more. Two bits of the address have the number of the edge |
| Any other | In the header of each block and buffer of the cycle: the parent, the edge, and the mask of the container in which the walk is. If a parent is an element, the field that led down has its index |

- For a box or a node the dead word of the field is the handle. For a vec it is the
  length. Buffer and capacity stay, and the walk knows the first element by its address.
- The tag is never read again, since it could be a niche in the word that was overwritten.
- A walk starts at a block of the cycle, or at an element of a buffer of it, with 0 as its
  parent. What holds that block is a place in a frame, a type outside of the cycle or a
  package. It is no container and has no header: its own drop starts one walk for each
  such field, and for each element of a vec.
- On the way up the walk goes on at the edge below, or at the element before. A block goes
  back when its last field is done.
- Fields whose types are not in the cycle are dropped by a call. Those calls are as deep
  as the types are nested, which is a constant.

A model on bytes and addresses ran both ways against a recursive drop, for 54,000 random
types with handles, options with a niche, vecs, arrays in line, packed containers,
places in a frame, and destructors that consume a field on one path. Destructors, fields
and releases had the same order. Four broken versions of the walk were caught. It has no
`rc`, functions, packages or states, and it is not in the repository.

The generator [waits](../generate/program.md) with the children until their block is used
again. That is shorter at the drop, but `drop x` is to run the destructor
[now](../.x/spec/21-resources.md#usage-and-lifetime), and destructors of a program will
make the difference visible.

## 6. Instances

[Marks](../elaborate/marks.lyr) give each node its type and the head of a call the type of
that use. The lowering starts at `main`, or at the exports of a library, and keeps a list
of instances in the order in which it finds them, so equal sources give equal modules. The
key of an instance has:

| Part | Because |
| --- | --- |
| The declaration | |
| The type of each letter, without aliases and regions | It decides words, layouts, copies and drops |
| Each number in a type that is known in the build, as 3 in `array t 3` | It decides sizes. Any other number is an input, and a letter with a type that holds one gets a [description](#types-without-an-instance-of-their-own) |
| The failures of each effect letter, in the [order of chapter 21](../.x/spec/21-resources.md#typed-failure-composition) | They decide the result list. `each : (u32 -> u32 / e) -> u32 -> u32 / e` gives a plain word for one e and a tag for another |
| The operations that each effect letter stands for, and those of the program that never come back | They decide which [links](suspension.md#links) are inputs, and more tags |
| The evidence for each interface, unless it comes in as a value | `read (ticket 2)` and `read {d := bonus} (ticket 2)` have equal types and [different answers](../.x/spec/18-interfaces.md) |
| Which inputs are erased, if a quantity is a parameter | An input at 0 [does not exist](../.x/spec/10-elaboration.md#checking-relevance) at run time. An argument with effects is still evaluated |
| The code of each function input that is known at the call | Then the body calls it [directly](../.x/spec/28-computation.md#functions), and only its captures are passed |

The body is lowered once for each key with the letters replaced. Its marks speak of the
letters, so the replacement happens where a type is read.

- Whether keys grow without end is decided before, on the *graph of uses*. Its nodes are
  the letters and the function inputs of all declarations, and an edge leads from what a use
  puts in to the input that gets it. The edge *grows* if the use builds something around
  it, as `(a, a)`, `box a` or a closure. If a cycle has an edge that grows, also one over
  several functions, its nodes are in no key. A letter there gets a description, and a
  function input is [a value](#functions-as-values).
- A function in an existential package ([28](../.x/spec/28-computation.md#functions)) has
  no type that says how large its captures are. The package is a number, the address of
  the captures in the storage that the source supplies, and a loan or a duty for it. A
  call and a drop are a `switch` over the functions that the unit puts into such a
  package. `dyn` with several operations is the same with one `switch` for each.
- Equal code of two instances is not joined here.
  [Chapter 32](../.x/spec/32-toolchain.md#optimization-budgets) has conditions for that.
- The [worklist](instances.lyr) already starts at `main` in Program mode.
  A checked declaration it never reaches needs no instance. See
  [inst_dead_code](../../tests/compiler/coda/next/instance_programs.txt), where
  unused local and imported declarations leave the program compilable.

### Functions as values

An input whose code is not known has the tagged form of [section 2](#2-two-kinds-of-storage): a
number for the code, and its captures. Which functions can be there is found by following
values from the closures that make them to each place, through inputs, results, fields and
captures. So `pick true` that gives `compose (add 1) (add 2)` or `add 5` has two
alternatives, and the first holds two captures whose code is known.

A set can lead to itself, as in `sum (n - 1) (| r -> k (r + n))`, where the new closure
holds the old one. Then the captures have no finite size in line. What happens depends on
what the callee does with its input:

| The callee | Lowering |
| --- | --- |
| Only calls it, or passes it to an input of which the same is true | The function is *lent*: a number and the address of its captures, which stay in the frame of the caller. The call is then no tail call. The depth is that of the recursion, and its comparison covers it. If the captures own something, the duty goes to the callee, and only the bytes stay |
| Lets it out, in a result, a cell, a block or a task | Refused. By [chapter 28](../.x/spec/28-computation.md#functions) there is no hidden storage. A package with storage from the source does it |

`ping` and `pong` that pass such a closure to each other are the first case. The
[generator](../generate/program.md) puts such captures into blocks that nobody asked a
provider for.

A function input with letters of its own, as `({a} -> a -> a)`, has alternatives that take
a description for each letter.

### Types without an instance of their own

`nest a` that holds a `nest (a, a)` meets a new type at each level, and a value of type
`array u8 n` with an n that was read has no size in the build. A letter that gets such a
type has one instance for *any* type, with a *description* as an input: size, alignment,
whether it copies, how deep a drop of it goes, the number of its constructor, the addresses
of the descriptions of its parts, and its numbers. `wrap (n - 1) (box x)` needs one too:
the size is always that of a handle, but the drop is another one at each level.

- A use at `(a, a)` makes a description in the frame of the caller, out of that of `a`. The
  unit has finitely many constructors, so a copy or a drop is a `switch` over them that goes
  on with the parts.
- A value of the letter is an address. Its places have a
  [size that is an input](#places-of-a-size-that-is-an-input).
- A function that the letter's evidence brings comes in as a value. Evidence for `(a, a)`
  that is built from that for `a` holds the one before, and is
  [lent](#functions-as-values) as such a closure is.
- The depth of a drop stands in the description, so the comparison before a call can add
  it. Then a cleanup never asks for room here either.
- A result that shows its letters needs nothing, since the caller has their
  descriptions. A closure or a package hides them. If one leaves the function, its
  captures include a copy of each description that they need, with the parts behind it and
  addresses relative to it. Its size then follows from the depth, so it is a value of a
  [size that is an input](#places-of-a-size-that-is-an-input).

All other letters have an instance for each type.

### Several units

Today a build lowers all modules together, and this design needs that: the `switch` over
functions, providers and packages, and the instances, are known only then. Checking stays
separate, since it reads only [interfaces](../.x/spec/34-artifacts.md). A key names all
that the code of an instance depends on, so a build can keep the lowered functions and use
them again. Units that are linked apart need a convention and flat data that can move
([gap 3](../../coda/.x/spec/overview.md#10-what-is-missing-for-all-of-lyren)).

## 7. Failures and the end of a program

`fail zero_divisor`, `bounds`, `invalid_shift`, `out_of_range` and `oom` become ordinary
failures. A result starts with a tag: 0 for `ok`, then one number for each failure in the
row in canonical order, then one for each operation that [never comes back](suspension.md#what-a-clause-does),
and the columns of the payloads. `with attempt` over
several builds the right-nested sum from that number. `check` stays only where the
checker has a proof that this filter cannot see, with the trap that
[the overview](../../coda/.x/spec/overview.md#5-duties-of-the-lowering) allows.

The tag of a `result` that is data keeps its present code. The two meet only at `?` and
`attempt`.

The program around `main` prints `main failed with` and the value on the error stream and
stops with 1, or stops with the number of an `exit`. All drops have run then. The output
comes first, since `send` keeps that order.

## 8. Size of the memory

The number of pages is part of the module. A unit that needs no memory states none. Any
other gets 256 MiB, as from the generator, and a byte behind the `P` of the request says
another size. So `--memory` need not go around this compiler.

On x86-64 Linux a module of 4,096 pages that touches two of them had 136 KB resident,
as one of 16 pages had. The [interpreter](../../coda/graph/README.md#run-a-module) takes
216 pages at most, so suite 75 asks for a small size, which also tests `oom`.

## 9. Order of work

These are acceptance criteria for the proposal. Parts of steps 1, 2a, 3
and 4 already run in [suite 75](../../tests/compiler/coda/next/README.md).
In particular, specializing reachable declarations does not yet provide
descriptions for arbitrary growing types. Step 2b runs as far as
[recursion beside frames](recursion.md) says: the failure edge ends the program.
[Chapter 31](../.x/spec/31-cost.md#depth-and-effects) wants `fail stack_full` in the row,
which no checker infers yet.

| Step | Adds | Done when |
| --- | --- | --- |
| 0 | The answer to `E` as an input of `next_coda`, and for a function with a [bound](coverage.md#bounds) the counts of its loops that the proof used | Suite 75 is unchanged. A program that moves a field out shows the move in a test of the reader |
| 1 | Failures of section 7, `exit`, on targets with `send` and `stop` | Each failure of the prelude leaves `main` with the text and status of the generator, and `attempt` catches it |
| 2a | Layout, and section 3 with arrays, cells, `mut` places and captures. Program mode takes units with frame storage only and no recursion but tail calls | `turn` runs 10 million times in one frame. Sizes and strides agree with the table of chapter 24 |
| 2b | Recursion with a frame | An array in a deep recursion takes the failure edge and no trap |
| 3 | Instances, reachable declarations only | A function at two types, at two rows and at two functions agrees with the evaluator. A type, a closure and evidence that grow by a level in each call give the value of the evaluator, also over two functions. A pair with its length grows in a loop beside a second one |
| 4 | Section 4 and drops of boxes and vecs, constants with a provider | A loop that makes and drops a vec runs longer than the memory would allow without reuse. An arena refuses at the same request as in the evaluator |
| 5 | Recursive sums and other cycles, destructors, `rc` | A list of a million nodes, one through a box and a tree of vecs are dropped in a small room, in the order of a recursive drop |
| 6 | Strings | As step 4. It waits for the first question below and follows the moves of texts in [#3558](https://github.com/ubugeeei-prod/lyren/pull/3558) |

Then [steps 7 to 12](suspension.md#8-order-of-work). Other providers and packages follow
step 5 as soon as the checker takes a program with one.

Steps 1 to 4 are what the [library benchmarks](../../.x/bench/std/README.md) need by their form. Whether their
functions use something else that is missing shows when they are lowered. The proofs of
their indices do not reach this filter, so they keep their comparisons.

Each step adds programs to the tables of [suite 75](../../tests/compiler/coda/next/README.md):
the evaluator says value, log and failure, the interpreter of Coda and the Linux program
have to agree, and each refusal that stays has a row.

- The interpreter ends after 3,000,000 steps and has no stream 2 and no imports. So each
  step has a small case for all three, and the long ones and the text of a failure run
  natively.
- For drops the test program counts its own free blocks after `main`: all that were taken
  are on a list. No tool shows the memory of a run.
- A second build with a mistake, such as a forgotten and a double drop, has to fail.

## 10. Differences and questions

| Subject | State |
| --- | --- |
| Text with holes | [Chapter 14](../.x/spec/14-data.md) gives an owned interpolation the effects of its construction. The checker accepts `u32 -> string := \| n -> "${n}"` without `alloc` or `fail oom`. So a full memory there has no failure to take. Either the row changes or a limit ends the program. To be decided before step 6, in [#3566](https://github.com/ubugeeei-prod/lyren/issues/3566) |
| Memory full, arena not | The generator ends the program with status 3. Here it is `oom`, which chapters 25 and 30 ask for. The difference shows only when the memory is full. Asked in [#3567](https://github.com/ubugeeei-prod/lyren/issues/3567) |
| Order of steps 2 and 4 | The old text of the [README](README.md) asked for freeing at the end of a call. That is right for frames and wrong for requests: a push into a `mut` vec of the caller makes a buffer that outlives the call |
| Room used up | [Chapter 31](../.x/spec/31-cost.md#depth-and-effects) names the failure `stack_full`, and a row has it where no bound is proved ([#3575](https://github.com/ubugeeei-prod/lyren/issues/3575)). No checker infers it yet. So a [recursion beside frames](recursion.md) ends the program with status 3 and runs no cleanup, and one without a frame ends with `Out of stack` and status 2. Work behind `k` and places of a size that is an input wait for the same checker |
| Copies of a `nat` | A pure function may use a number twice, and its digits may be in a block. Asked in [#3597](https://github.com/ubugeeei-prod/lyren/issues/3597), see [numbers](coverage.md#numbers) |
| Calls of C | A Linux module with a `room` cannot import a function of C. Asked in [#3560](https://github.com/ubugeeei-prod/lyren/issues/3560). Without an answer a unit with a frame calls none there |
| Room and size of N | The room decides how deep a recursion goes. Today that is the machine stack, and the program ends with `Out of stack` and status 2. The number is to be measured, so that no program of suite 75 nests less deep |
| macOS | The lowerer for aarch64 has no `send`, `stop` or bound from the room. The first two can be [imports](hosts.md#5-targets), and the frames of the machine are compared at the end of its stack |
| A large array as an input | A move through scratch writes the bytes twice. Count both copies in the cost. A loan copies nothing |
