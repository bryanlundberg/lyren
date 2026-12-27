# Reads and checks that ask once

A program of the full dialect checks each address before it reads or writes there. A list
or a text has several words side by side, so a program often checks the same address again,
or the one four bytes behind it, and reads a word that it already has.
[`loads`](README.md#optimize-a-module) and [`checks`](README.md#optimize-a-module) leave the
second one out. This block reads two neighbours of a list:

```text
a = lt_u p 65533; check a; x = load32 p
q = add p 4
b = lt_u q 65533; check b; y = load32 q
```

becomes

```text
a = lt_u p 65529; check a; x = load32 p
q = add p 4
y = load32 q
```

## What a load knows

The memory has a state, and each state has a number. A store, a `copy`, a `fill`, a call and
an atomic form give a new one. Two places with the same state have the same bytes. So a load
takes the value of an earlier one, or of a store, if

- both have the same address and the same width,
- the earlier one dominates it,
- and both have the same state, or only stores beside the address come between.

A block starts with the state that all its edges bring. It starts with a new one if they
disagree, even if each way did the same store. The first block of a loop does so too, since
a round may write. Behind that block the loop knows what it has read.

The access before did not trap, so all the bytes are in the memory, and the load that goes
could not have trapped. A `store8` tells what a `load8` gives only if its word is surely
below 256. `load16` stays, and tells nothing.

Two addresses are the same if they start from the same value, times the same literal, and
add the same number, see [addresses.lyr](addresses.lyr). If they only add other numbers, the
distance tells whether a store touches the bytes of a load. So each state that a store made
has a link to the one before it. A load follows up to 48 of these links, as long as each
store lies beside its bytes, to the state in which the earlier access was. A store at an
address that starts from another value may be anywhere, and there the way ends.

The address chooses one of 4,096 lists of accesses, and a load looks at the last six. A pass that
goes through all accesses in front of a load pays for each of them. In a module whose loads
take turns at 64 addresses that was so dear that the tool spent its budget and gave no
answer, although it had taken the [request](README.md#size-of-a-request).

## Two halves in the memory

A program that knows no words of 64 bits keeps such a word as two halves, and moves each on
its own. `pairs` makes one access of the two:

- The `or` that puts the halves of two loads together becomes a `load64`, if nothing can
  change the memory from the first load up to it. The two loads stay, since they may trap,
  until `dead` finds that they are inside of the memory.
- A `store32` of the upper half becomes a `store64` of the word, and the one of the lower
  half goes, if no instruction between them reads the memory, does something that shows, or
  can trap by itself. A `check` may stand there. If it fails, nobody sees the memory again.

## A load that nobody reads

`dead` drops one if the address is a literal inside of the memory, or if a check on the way
from the block above compares the same value with a literal that leaves room for all bytes,
see [inside.lyr](inside.lyr).

## A check that is there already

A check of a value goes if a check of the same value dominates it. `ranges` finds this too,
but only as long as it has room for what it learns about a block.

## One check for two

`x < 65533` and `x + 4 < 65533` hold together exactly if `x < 65529`. If both checks stand in
one block, the first comparison takes that number and the second check goes. The number is the
lesser one of the first limit and of the second one without the distance. It never grows, so
whatever the first check has let pass was right before too.

The run now traps before it does what stands between the two checks. So the pass only joins
them if nobody can [tell](../.x/spec/semantics.md#joined-checks):

| Between them | Joined |
| --- | --- |
| Operations that cannot trap, `leave` and `room` | Yes |
| A load or a store that is inside of the memory for each word that the first check lets pass | Yes |
| Any other load or store, or a division by a word that may be 0 | No, since it may trap first |
| A call, `spend`, `enter`, `read`, `write`, `send`, `stop`, `copy`, `fill` or an atomic form | No |

And the numbers have to fit:

- Both compare by `lt_u` with a literal, in 32 bits, and both addresses are the same value
  times the same literal plus a literal. The pass follows up to four additions and
  products. An item of a list has the address `4 * (x + 3)`, which is `4 * x + 12`, also
  where they wrap.
- The second address is not below the first one. A check of `x + 4` in front of one of `x`
  says nothing about an `x` for which the sum wraps.
- The first limit is at most 2147483648 and the distance less than that, so the sum cannot
  wrap.
- Nobody but the first check reads its comparison, since that gives another answer now.

## Order

`checks` comes behind `frames`, `once` and the last `line`, which take charges out of the way
and make longer blocks, and behind the last `loads` and `share`, after which more addresses
are one value. The `ranges` in front of it decides the tests on words that `loads` has found.

## What it brings

The [measurements](../../.x/bench/optimizer.md#checks-that-ask-twice--2026-12-26) count 1.02
times fewer instructions for 27 programs of the full dialect on x86-64, from nothing for a
search in a text up to 1.08 times for a list, and 1.2 percent fewer bytes. A processor
foresees each of these checks, so the time gets hardly shorter.

## Files

| File | Contents |
| --- | --- |
| [loads.lyr](loads.lyr) | The states of the memory, and the facts of each block above those of its dominators |
| [pairs.lyr](pairs.lyr) | Two halves in the memory |
| [inside.lyr](inside.lyr) | Which loads are surely inside of the memory |
| [addresses.lyr](addresses.lyr) | Where an address starts from and what it adds, and what a check says about it |
| [checks.lyr](checks.lyr) | Checks that are there already, and one for several |
| [stand.lyr](stand.lyr) | Actions that go, and other numbers in comparisons |

The modules `loads`, `reread`, `accesses` and `rechecked` of the
[suite](../../tests/compiler/coda/graph/README.md#passes) have a function for each rule.
