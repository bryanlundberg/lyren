# Recursion beside frames

A module with frames states a [room](../../coda/graph/README.md#actions) for them, which is a
number. If the calls form a cycle and wait for one another, no number is enough for every
run. This page says what a [program](README.md) does then. The code is in
[frame_asks.lyr](frame_asks.lyr).

| Unit | Answer to `P` | A full stack |
| --- | --- | --- |
| No frame anywhere | A module without a room | [`Out of stack`](../../coda/system/README.md#how-a-program-ends), status 2 |
| Frames, and only tail calls in cycles | A module whose room is known | Cannot happen |
| Frames, and a cycle with a call that waits | `unsupported recursion@<offset>`. With an `R` behind the request it gets a module | `Not completed: the call stack is full`, status 3 |

Only the graph of all calls shows whether a unit has frames and such a cycle, and then all
functions are written. So `lyr build` asks a second time, with the `R`. A unit that `P`
accepts never gets one, and its module stays as it was.

## The question

With an `R` a function that can wait for itself starts with a question:

```text
@down(%0: i32) → i32 {
^0:
  %1 := room
  %2 := %1 <u 65536:i32
  ? %2 { 0 ↦ ^2, _ ↦ ^1 }
^1:
  @rt_calls_full()
  ⊥
^2:
  enter 64
```

- **Every activation has a frame of its own.** `enter` takes it from the room, and its address
  is what is left of the room. A call that waits still holds what it took, so nothing below it
  gets the same bytes.
- **The question comes before `enter`**, which would be a trap. `rt_calls_full` sends the line
  behind all output and ends the program, as the [generator](../generate/program.md) does.
- **One question serves all calls below it that do not ask.** They take 65,536 bytes at most,
  or the unit is refused with `unsupported memory`. So they never find the room empty.
- **The room** is what the calls outside of cycles take and 8 MiB more. A frame has 64 bytes at
  least, also that of a function that keeps nothing in memory, since the
  [bound of the stack](../../coda/machine/README.md#the-bound-of-the-stack) counts the charges.
  That is enough for 130,000 small calls. A lowerer refuses a program whose stack would be
  larger than 248 MiB, and the generator takes it.

## Who asks

The scan of the tree finds the cycles before anything is lowered. A call of a value goes to a
row that stands for all functions that somebody has as a value. From there a call goes on to
each declaration that names a function without calling it, that has a lambda, or that is
called with too few arguments. So in

```lyren
let twice : (u32 -> u32 / diverge) -> u32 -> u32 / diverge :=
  | f x -> f x + f x

let go : u32 -> u32 / diverge :=
  | 0 -> 1
  | n -> twice go (n - 1)
```

both functions ask, although `twice` names no other one. A lambda always asks.

Nothing relies on this scan. The graph of the finished functions drops each call of a function
that asks, and what is left must have no cycle with a call that waits. Otherwise the answer is
`unsupported memory`.

## What is left

The language wants more than this. A growth without a bound has to be
[`fail stack_full` in the row](../.x/spec/31-cost.md#depth-and-effects), which a caller can
handle, and a proved bound needs no question. No checker finds either one yet, so the program
ends here, as with the other two ways. Issue
[#3575](https://github.com/ubugeeei-prod/lyren/issues/3575) has the decision.
