# Reading Lyren

Lyren is a functional language for systems programming. A function that reads the first two bytes of a packet, for example, starts with the condition that there are two. The compiler uses this condition to check that both reads are in range. If the condition is too weak, it reports an error at the read.

To write your first program, start with [your first line of output](/learn/hello/) or [the full tutorial](/learn/variants/). To look something up, open [Syntax and clauses](/learn/syntax/), the [Standard library map](/learn/library/) or the [Specification index](/learn/specification/).

Repair a small program in the [repair workshop](/learn/repair-byte/) or start with a working sample in [Lyren by Example](/learn/ex-letter/). Both run in your browser.

Follow [std](/learn/std/) to use the library, [Coda](/learn/coda/) to trace a loop in Wire v2 and see how code is optimized, or [Tono](/learn/tono/) to see how a solver finds a proof and checks it.

The six chapters on [soundness](/learn/soundness/) explain what holds for a program that passes the checker, and how we test that optimization keeps its result. They cover the specification and the implementation.

The next seven chapters run larger programs in the browser. To boot the OS or inspect instructions emitted by the JIT, follow the build and test instructions in the [project directory](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples).

[An OS kernel in miniature](/learn/ex-os/) · [Build a browser](/learn/ex-browser/) · [A JavaScript engine](/learn/ex-js/) · [A compiler with a proof](/learn/ex-compiler/) · [An HTTP server](/learn/ex-server/) · [Galois theory](/learn/ex-galois/) · [An interactive frontend](/learn/ex-frontend/)

## Bounds from a condition {#why}

Suppose a function decodes the first two bytes as a number whenever the length is at least two. With one byte it returns no value.

In the branch where the condition holds, the compiler knows that the indices 0 and 1 are smaller than the length. So neither read needs a bounds check in the generated code, and the programmer writes no separate proof.

That proof says the bytes exist. It says nothing about their order. Decode 1 followed by 44 with the high byte first and you get 300. Read them in reverse and you get 11265. Both programs pass the bounds check. [Borrowed slices](/learn/native/) shows what the bounds check covers and what is left to tests.

## What the type of a function says {#promises}

Besides inputs and a result, the type of a function says two things. The first is whether it borrows an argument or takes it, which decides if the caller can use the value afterwards ([loans](/learn/ownership/)). The second is what it asks the caller for while it runs, such as more input or a tax rate ([effects](/learn/effects/)).

[Dependent types](/learn/types/) can also say that the payload has exactly the length that was read. For now a separate checker proves such equations.

## Start with a small program {#first-program}

Start with [Functions and cases](/playground/?example=functions) in the full dialect. A function chooses a plus or a minus. Its caller prints the mark.

## Read one clause at a time {#input}

```lyren
let env.core.(bool.(bool, false, true), text.(string))

let signal : bool -> string :=
 // ^?
  | true  -> "+"
  | false -> "-"
```

The import brings in the Boolean type and its two values, along with the type of a string.

The next `let` names the function. Its type `bool -> string` says that it takes a Boolean and returns text. Each bar starts a clause. The expression after the arrow gives its result.

The first `true` is a pattern. If it matches, the result is `"+"`. Trace `signal false` in your head. The first pattern fails, the second succeeds and the result is `"-"`.

## From a value to a visible mark {#evaluation}

```lyren
let env.core.io.(print, println)

let main :=
  | () -> (
    print (signal true);
    println (signal false)
  )
```

Read the last call from the inside out. Substituting the result of `signal false` gives `println "-"`. This call writes a minus and a newline.

[Open the complete example](/playground/?example=functions). Replace the argument `false` with `45`. Predict which call Check will reject.

## One syntax for three kinds of clause {#clauses}

A bar begins a clause. Read across the arrow from what arrives to what the program does next. These lines come from three separate contexts.

```lyren
let env.core.(bool.(true), option.(some))

| true        -> 43
| some n      -> n
| (rate () k) -> k percent
```

The first clause receives an argument. The second extracts a value from `some`, leaving another clause to cover `none`. The third belongs to an [effect handler](/learn/effects/). It receives a request for a rate and passes the answer, `percent`, to the continuation `k`.

The surrounding expression tells you what arrives. Extracting a value and resuming a computation have different meanings. In either case, look left of the arrow to see which names the clause binds.

## Trace the value and the output separately {#sequence}

Trace `main` in [Functions and cases](/learn/functions/#section-1). The first call of `signal` returns `"+"` without printing it. Then `print` writes the plus and returns `()`. After the second call of `signal`, `println` adds the minus and a newline and returns `()` too.

Replace the first step with `let _ := signal true;`. The pattern `_` discards the text. Now the first visible character is `-`. Try `let _ := print (signal true);` instead. The output already includes the plus by the time you discard the result.

## Repair a call from the inside out {#argument}

In the [earlier edit](#evaluation), `println (signal 45)` fails at the inner call. The argument of `signal` must be a Boolean. The argument of `println` must be text. Replacing the whole inner call with `"-"` works, but always prints the same sign.

Try `println (signal (45 < 43))`. The comparison gives `false`, the matching clause gives `"-"` and the outer call prints it. Swap the numbers and the comparison gives `true`. Now the same functions produce `+`.

## Workshop — read the contract of a size label {#describe-labels}

You need a short label for the size of a transfer. Sometimes you have the data and sometimes the sender has supplied only a length. Open the S0 example [Clauses](/playground/?example=clauses) and find the definition of `describe`, a candidate for both jobs. The inputs in this example live in `main`. Leave standard input empty.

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

## Programs that you can run today {#dialects}

The [tutorial](/learn/hello/) starts with the full dialect in the browser. In [guards](/learn/guards/) and [packets](/learn/packets/) edit the string in `main` and read its bytes by index. The [stream lesson](/learn/streams/) scans
the bytes of `input` and prints whole slices. For standard input in the
bootstrap dialect, see [S0](/learn/s0/#eof).

The following chapters use a [locally built driver](/learn/boot/). Explore slice bounds, effects and ownership in the full dialect. Then use the separate dependent checker to express the length of a vec in its type.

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
