# Whole words over calls

[Passes on calls](README.md#passes-on-calls) · [Halves of a word](shorter.md#halves-of-a-word)

S0 has no word of 64 bits. Its programs give a `u64` to a function as two words of 32 and get
one back the same way. The lifter makes [one instruction](../lift/README.md#words-of-64-bits)
of each operation on such words. So the caller takes a word apart in front of a call, and the
function puts it together again. `wholes` passes it in one piece:

```text
low  = wrap w                          v = call f w
high = wrap (w shr_u 32)
v    = call f low high                 f (w):
                                         ... w ...
f (low high):
  w = extend_u low or (extend_u high shl 32)
```

## What changes

Two inputs, or two results, that stand side by side become one i64 if both of these hold:

- Somebody puts them together: the function for its inputs, and one of the callers for results.
- Some way gives both halves of one word, or a word below a literal 0.

A function can hand a pair on, in a call, in a tail call or as its own result. Then the one
that it goes to counts for it, and so does the one that it came from. A tail call gives the
results of the caller, so either both functions change or none.

In the same way an i64 becomes an f64 if everybody who reads it takes `from_bits` of it, and
some way gives the `bits` of a float. The first run of the pass makes one i64 of the halves of
a float, and the second one makes it a float.

| What stays | Why |
| --- | --- |
| The inputs and results of exports, imports, functions with a [reference](references.md) and those that a `spawn` starts | Somebody else knows them |
| Two inputs that a function only reads apart | A caller would put them together for nothing |
| A pair of results that some way gives as two words of their own, other than literals | That way would have to join them, also where nobody wants the word |
| An i64 that somebody reads as a word | It would go to a float and back |
| The inputs and results of a function with 131,072 bytes of code or more, and of all that it calls | No pass writes it again |
| All of them, if another function has no room for its joins and splits | It keeps its code, and that has to fit the others |
| All of them, in a module with more than 65,535 inputs and results, with 32,768 places where one is handed on, or where it takes more than 64 turns to follow these | The tables end there, and so does the time |

An input that some calls give as two words of their own can still become one. Such a call then
does what the function did before. In the same way a caller that reads two results apart takes
the word apart itself, which the function did for it.

## How

[wholes_scan.lyr](wholes_scan.lyr) goes over the module once. It notes for each pair who joins
it, who has it whole, and where it is handed on. [wholes.lyr](wholes.lyr) follows these links
from those that want a word to those that give one, and then back from the whole words. A pair
that no whole word reaches is given up, and that can take the word from others, so it looks
again until nothing changes.

[wholes_code.lyr](wholes_code.lyr) then writes the functions and all calls of them with a join
or a split where the halves were. `fold` finds that a word comes apart only to meet itself
again, and `dead` takes away what is left over. The verifier looks at the module as a whole
behind this pass, as it does for `given`. If it refuses one function, all stay as they were.

The verifier alone cannot tell that a function kept its old code. Where a call gives one word
for two halves, each value behind it gets a lower number, and the old code can be valid with
these. So [wholes.lyr](wholes.lyr) says itself that all have to stay then.

The pass stands in front of `embed`, since a function without joins and splits is lighter, and
once more behind `frames`, when bodies have moved and more pairs meet.

## Files

| File | Contents |
| --- | --- |
| [wholes_rows.lyr](wholes_rows.lyr) | A row for each input and result of the module, and what becomes of it |
| [wholes_scan.lyr](wholes_scan.lyr) | What a function does with its pairs |
| [wholes.lyr](wholes.lyr) | Which of them change |
| [wholes_code.lyr](wholes_code.lyr) | The new functions |
| [seams.lyr](seams.lyr) | The instructions that join two halves and take a word apart, also for the [inputs of a block](shorter.md#halves-that-a-block-gets) |
