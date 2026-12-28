# Choosing a provider in Coda modules

`with (alloc p) (e)` runs `p` once under the surrounding provider. Then `p` serves the
requests of `e`, as in [`lyr exec`](../interpret/storage.md), also those of the
functions that `e` calls. [providers.lyr](providers.lyr) lowers it.

## Bodies that ask nothing

With `alloc r`, `(cons (5, rest))` needs no slot when `rest` is an existing `box list`,
since the [placement rule](../.x/spec/25-placement.md#finite-representation-and-costs)
puts `cons` in line. Even an empty arena suffices, and the list can outlive it. See
[RUN.UNIT.277 and .278](../.x/tests/evaluation/units/boxed_sums.lyr) and [`boxed_scope`
in suite 75](../../tests/compiler/coda/next/memory_programs.txt).

[properties.lyr](properties.lyr) checks the whole body, including each payload. It
accepts numbers, truth values, `none`, locals it can pass on directly, tuples, nullary
constructors and inline sum constructors built from those forms. Such a scope evaluates
`r` and then the body, in every mode.

## The word of the provider in place

Any other body is for Program mode. A word of the request header, behind the free lists,
holds the address of the counter of the provider in place. It is 0 for the heap, as the
memory is at the start.

- A scope saves the word, writes the address that `p` gives and lowers the body without
  tail calls. Behind the body it writes the saved word back. So a function that calls
  itself from there is a recursion that is no tail call, which the program may refuse as
  `unsupported memory`.
- A failure that leaves the body writes it back too. The saved word is an entry among
  the [owners](drops.lyr), so each exit that drops what the body holds restores it, in
  the reverse order of the scopes, and an `attempt` inside of the body leaves it alone.
- A `box` asks the provider that the word names when it runs. So a function or a closure
  asks where it runs and not where it was made.

## A request

| Step | Rule |
| --- | --- |
| No provider | Take a block from the heap |
| A counter at 0 | No block, and the request is `fail oom` |
| Otherwise | Take a block and count it. A heap without one keeps the slot |

`box e` runs `e` first, so a refused request drops the value. `box.init e` asks first
and skips `e`. The slot stays spent when `e` then fails, and a drop gives no slot back,
as [chapter 25](../.x/spec/25-placement.md) lets an arena do. A vector asks the provider
that it was made with and never the word.

A `box` may be lowered before the scope that serves it. So
[`fr_find_scopes`](providers.lyr) goes through the node records first, and only in a
program with such a scope does a `box` read the word. Other modules are as before.

## What is refused

- Such a body in a library or a world, whose recursive sums lie in the bump heap and
  would charge nobody.
- In a program with such a scope, a function, a closure or a constructor clause whose
  result holds a provider. The counter of `arena n` lies in the frame of the function
  that makes it, so the result is the address of a frame that has ended.

A program without such a scope still takes a provider from a function, and a vector made
with it counts in the ended frame. It can answer otherwise than `lyr exec`.
