# Reading Lyren

The parser needs two bytes. Where should that sentence live? In a comment, it depends on a reader remembering it. In Lyren the compiler reads the condition you wrote to handle a short packet. If you weaken it later, the compiler points to the read that depended on it.

To write your first program, start with [a byte in S0](/learn/hello/) or [the full tutorial](/learn/variants/). To look something up, open [Syntax and clauses](/learn/syntax/), the [Standard library map](/learn/library/) or the [Specification index](/learn/specification/).

Repair a small program in the [repair workshop](/learn/repair-byte/) or start with a working sample in [Lyren by Example](/learn/ex-letter/). Both run in your browser.

Follow [std](/learn/std/) to use the library, [Coda](/learn/coda/) to see how code is optimized, or [Tono](/learn/tono/) to see how a solver finds a proof and checks it.

Can a well-typed program run forever? Why expect the same result after optimization? The six chapters on [soundness](/learn/soundness/) trace these questions through the specification and the implementation.

Each chapter isolates one idea in the Playground. To boot the OS or inspect instructions emitted by the JIT, follow the build and test instructions in the [project directory](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples).

[An OS kernel in miniature](/learn/ex-os/) · [Build a browser](/learn/ex-browser/) · [A JavaScript engine](/learn/ex-js/) · [A compiler with a proof](/learn/ex-compiler/) · [An HTTP server](/learn/ex-server/) · [Galois theory](/learn/ex-galois/) · [An interactive frontend](/learn/ex-frontend/).

## One condition does two jobs {#why}

Suppose a function decodes the first two bytes as a number whenever the length is at least two. With one byte it returns no value. That is the decision the program has to make about incomplete input.

Now read the very same condition as a compiler. On this branch both indices, zero and one, are smaller than the length. Neither load needs a bounds check in the generated code. The programmer has already supplied the proof by making a decision the parser needed anyway.

That proof says the bytes exist. It says nothing about their order. Decode 1 followed by 44 with the high byte first and you get 300. Read them in reverse and you get 11265. Both programs pass the bounds check. In [Borrowed slices](/learn/native/), try drawing the line between what you proved and what you still need to test.

## What can the caller count on? {#promises}

Now suppose the rest of the packet has yet to arrive. Should the parser leave the buffer with the caller and return, or ask for more input halfway through? Two functions that return the same number can fit very different situations. [Loans](/learn/ownership/) tell us who can keep using a value. [Effects](/learn/effects/) tell us what a computation may ask of its surroundings.

Eventually we want the same parser to promise that the payload it returns has precisely the length it decoded. You can explore the mathematics of that promise today in [Dependent types](/learn/types/). For now a separate checker verifies equations about vector lengths.

## Start with a small program {#first-program}

The next example uses S0, the small language that runs in the browser. Start with a boolean and print a plus or a minus. One function chooses a number. Another operation sends a byte to the outside world.

## Read one clause at a time {#input}

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)

let signal : bool -> u32 :=
 // ^?
  | true  -> 43
  | false -> 45
```

The first two lines import the type `bool` with its values and the type `u32` from the modules that declare them.

The next `let` binds the name on the left to the definition on the right. The type stands between them. `bool -> u32` says that `signal` takes a `bool` and produces a `u32`. Each `|` starts a clause, and the expression to the right of its arrow is the result.

The first `true` is a pattern. If the input matches, the result is 43. Trace `signal false` in your head. The first pattern fails, the second succeeds, and the entire expression has the value 45.

## When does a number become a character? {#evaluation}

```lyren
let env.core.bool.(false)
let env.s0.io.(write)

let _ := write (signal false);
write 10
```

Replace the inner expression by 45. What remains is `write 45`. This is the point where a byte reaches standard output. In ASCII, byte 45 prints a minus sign. The following `write 10` ends the line.

[Open the complete example](/playground/?example=functions). Place the caret on a call to `signal` and press F12 to visit its definition. Shift + F12 finds both calls as well. Replace `false` in the call with 45. Predict where Check will report a type error.

## One syntax for three kinds of clause {#clauses}

A bar begins a clause. Read across the arrow from what arrives to what the program does next. These lines come from three separate contexts.

```lyren
let env.core.bool.(true)
let env.core.option.(some)

| true        -> 43
| some n      -> n
| (rate () k) -> k percent
```

The first clause receives an argument. The second extracts a value from `some`, leaving another clause to cover `none`. The third belongs to an [effect handler](/learn/effects/). It receives a request for a rate and passes the answer, `percent`, to the continuation `k`.

The surrounding expression tells you what arrives. Extracting a value and resuming a computation have different meanings. In either case, look left of the arrow to see which names the clause binds.

## Trace the value and the output separately {#sequence}

Read `main` in [Functions and cases](/learn/functions/#section-1) from top to bottom. After each line, note the value of the expression on the right and the bytes written so far. The first `write` returns 43 and the output holds `+`. The second returns 45 and the output now holds `+-`. The last returns 10 and adds a newline. Only that last value becomes the value of the whole group.

The `_` in `let _ :=` discards the returned number. The byte is already on its way to standard output. Replace the first binding with `let _ := signal true;` and trace it again. The right side still gives 43, but nothing has written it. The first visible character is now `-`.

Try dropping just `let _ :=` from the original first line. S0 expects a standalone step before a semicolon to give `()`. Since `write` returns a `u32`, this triggers [E64](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#unit-and-sequences). Restore the binding to discard the number explicitly.

## Repair a call from the inside out {#argument}

In the [earlier edit](#evaluation), `write (signal 45)` fails at the inner call. Read the arrows as two questions. Can `signal` accept 45? It requires a `bool` and the literal has type `u32`. Can `write` accept 45? Yes. Replacing the whole inner call with 45 gives a working program, but it always writes the same sign at that position.

Keep the decision instead. Try `write (signal (45 < 43))`. The comparison takes two numbers and gives `false`, the matching clause gives 45 and the outer call prints `-`. Swap the operands of the comparison and it gives `true`. Now the same two functions produce `+`. Changing just the comparison tests whether the program still makes its choice.

## Workshop — read the contract of a size label {#describe-labels}

You need a short label for the size of a transfer. Sometimes you have the data and sometimes the sender has supplied only a length. Open [Clauses](/playground/?example=clauses) and find the definition of `describe`, a candidate for both jobs. The inputs in this example live in `main`. Leave standard input empty.

Cover the final `0` in each call to `print` with your finger. It gives the position where printing starts. Inside the remaining parentheses, `describe ""` and `describe "lyren"` choose the labels. Run the example and expect `zero` on the first line and `some bytes` on the second. Both newlines come from the strings that `describe` returns.

## Group clauses with the same name by type {#describe-groups}

Can the second row, `(_ : u32)`, catch calls intended for `(text : bytes)` below it? Divide a sheet of paper into two columns. Copy the two `u32` clauses on the left and the single `bytes` clause on the right. The argument type at each call determines the column at compile time.

The argument `"lyren"` takes us to the right column. There `size text` gives 5. The next call to `describe` takes a `u32`, so move to the left column. Only now do we test for zero. The value 5 matches the remaining case, `_`. Calling the same name again never sends us back to measure the string a second time.

## Try two routes to the same label {#describe-routes}

Change the first call to `describe 0` and the second to `describe 5`. Both start in the left column and the display stays the same. A caller with just a length can get the label without manufacturing five bytes of data.

What about `describe "0"`? There is one byte between the quotes, so the number passed to the left column is 1. The result reads `some bytes`. If the sender supplies a length written in decimal digits, you still need a separate step to parse those digits as a number.

## Exercise — give a single byte its own label {#describe-singular}

Display `one byte` only for length 1. Add just one row to the definition so it works for both raw data and a length. Which arguments would you use to check your change?

Insert `| (1 : u32) : bytes -> "one byte\n"` immediately before the `(_ : u32)` row. Both `describe "A"` and `describe 1` should return `one byte` with a trailing newline. Try the original empty string and `"lyren"` as well to check that lengths on either side still get their old labels. With only those two original examples, you could delete the new row without noticing.

## Follow the computation into machine code {#lowering}

Undo the edit and press Run. C0 translates the source to an intermediate instruction stream called B0. The Wasm backend turns B0 into the module your browser executes.

Select a block in the B0 tab and switch to x86-64. The Linux backend turns the same B0 into machine code. It reserves 64 bytes per instruction. The first starts at `0x400140`, the next at `0x400180`. The listing skips the NOPs that fill unused space.

## Find a missing instruction in the listing {#addresses}

Suppose the [x86-64 listing](#lowering) shows a short run of instructions at `0x400140` and then jumps to `0x400180`. Did the compiler drop part of the program? Subtract the addresses in hexadecimal. The gap between starts is `0x40`, exactly 64 bytes. Even a short translation occupies one whole slot.

Predict the fourth slot before scrolling. Starting at slot zero, add three strides, or `0xc0`, to `0x400140`. The answer is `0x400200`. Count B0 instructions to make this prediction. Counting visible x86-64 lines gives a different measure because one B0 instruction can expand to several machine instructions.

## Which programs can I run? {#dialects}

The browser runs S0, the small dialect used to bootstrap the compiler. In the [tutorial](/learn/hello/), you will build up to a program that handles incomplete input.

The following chapters use a [locally built driver](/learn/boot/). Explore slice bounds, effects and ownership in the full dialect. Then use the separate dependent checker to express the length of a vector in its type.

## Choose a chapter by task {#map}

If nothing appears on screen, revisit [the first output](/learn/hello/) and compare returning a value with printing it. For the first byte of a message see [guards](/learn/guards/). To consume the entire input see [streams](/learn/streams/).

Start with [packets](/learn/packets/) to report incomplete input to a caller. Continue to [slices](/learn/native/) to show the checker why an access is safe.

## Quick reference for byte I/O {#io}

S0 reads one byte from standard input with `read 0`. The argument is ignored. An empty stream gives `4294967295`. A single newline gives `10` on the first call and `4294967295` on the next.

The expression `write 65` prints `A` and returns 65. The expression `write 256` traps. Even a program that simply copies input must check for EOF before writing.

In the browser the `wasm1` module imports `env.read` and `env.write` for this exchange. The host supplies bytes from the Playground input and collects the bytes you see in the output.

## Sources {#references}

:::sources
[S0](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
