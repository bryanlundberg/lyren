# What the calls give a function

[`given`](README.md#passes-on-calls) changes the inputs of a function together with all calls
of it. [given.lyr](given.lyr) finds the numbers that every call gives, and
[united.lyr](united.lyr) the inputs that are halves of a word.

An export can get any input, so its inputs stay. So do those of a function that a
[reference](references.md#in-the-passes) or a [`spawn`](threads.md) names, those of an import,
and all in a module with more than 32,768 of them.

The calls and the functions only fit each other after all of them have changed. So the
verifier looks at the whole module then, and if it refuses one function, all stay as they
were. The report says `given refused` and the place.

## Numbers

An input that gets the same number from every call goes, and the function begins with a
literal. The pass counts an input that a function hands on as what its own callers give it,
so a number goes through chains and rings of calls.

A number can also go through the memory. The `main` of a [lifted](../lift/README.md)
program stores where its free memory starts and calls the function that loads this
first. If `main` is the only export, each of the two runs once, and nothing comes
between the store and the load, then the loaded number is known. This makes the
address of the arena a literal in the whole program.

## Halves of a word

S0 has words of 32 bits, so a function takes a `u64` or an `f64` as two inputs and puts them
together:

```text
f (low high)   ...   x = extend_u low or (extend_u high shl 32)   ...   from_bits x
```

Such a pair becomes one `i64`. It becomes one `f64` if the function takes `from_bits` of it. The
function begins with both halves, and each call puts together what it gave for them. A function
that only hands two of its inputs on as such a pair changes too, over up to four calls in a
row. `fold` then finds the words that came apart only for the call.

An input belongs to one pair, that of the first `or` in the text. An input with a known number
is a literal by then and in none.

This halves the inputs of code on floats, of which [eight are in registers](../arch/x64/README.md),
and a float does not go through a register for words. In `cd` of the
[AWFY programs](../../.x/bench/awfy/README.md) 95 inputs are floats after it, and the program
takes 16 % fewer instructions.
