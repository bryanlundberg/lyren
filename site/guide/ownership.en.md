# Loans and moves

Read the same book twice, then hand it over. A change to one parameter type determines whether the caller can keep using a value.

## Read the signatures {#section-1}

```lyren
let book := (
  title : string,
  pages : u32,
)

let title : ref book -> string :=
 // ^?
  | b -> b.title

let shred : book -> u32 :=
  | b -> b.pages
```

The full dialect treats this record as an owned value. `title` borrows the book for the read. The parameter of `shred` takes ownership of the book itself. Both calls can look identical at the call site.

## Follow the owner {#section-2}

```lyren
let main :=
  | () ->
    let novel := book (title := "Lyra", pages := 212)
    log (title novel)
    log (title novel)
    shred novel
```

After the first read, `novel` is available again. After the second, it can still be passed to `shred`. That final call consumes the record and returns the page count, 212.

## Find the invalid use {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/owners.lyr
"$lyr" check lyren/compiler/examples/next/reject/owners.lyr
```

The second example tries `shred novel + shred novel`. N30 points at the second use. If the operation only needs a page count and callers should keep the book, choose a borrowed parameter such as `ref book`. These examples require the local full dialect. S0 has different storage rules.

## Mark the last use {#order}

Imagine calling `title novel`, `shred novel` and `title novel` in that order. Check each parameter for `ref`. The first read leaves ownership with the caller. The second call consumes the book. Even borrowing it for the third call now fails.

When the operation really consumes the book, finish the reads first. If all you need is the page count, design a function that borrows the book to read it. Decide by asking whether the caller still needs the book afterward.

## Follow the title into the log {#title-view}

Open [owners.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) alongside the [signatures above](#section-1). There is an important difference if you want to run the example. The field has type `string`, which owns its text. Returning that field as an owned `string` would take it out of a borrowed book. Use the file's `title : ref book -> str` and `string.view b.title` together.

Follow the first call. The view refers to the letters in the book. The log message reads those letters and has no further use for the view. The second call can read the same letters. The transcript shows `Lyra` twice, then `value 212`. The number comes from the final call to `shred`.

## Save a result for later {#saved-result}

Suppose you bind `let label := title novel` using the file's version, call `shred novel`, then print `label`. The call to `title` has finished. Why does moving the book still fail?

Draw a line from the creation of `label` to its last read. The view [keeps the loan](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/loans.md#what-keeps-a-loan) across that whole interval. Moving the book in the middle would leave the final read without its owner. Print the label first. Once its last read is over, you can move the book even if the name is still in scope.

## Double the page count with one book {#double-pages}

The [rejected sum](#section-3) needs two numbers. Can you get 424 and still consume the book exactly once?

Bind `let pages := shred novel` and return `pages + pages`. The call transfers the book once and produces 212. A `u32` copies, so both operands are available. Binding `let other := novel` instead would move the book to `other`, leaving no book at `novel` for the first call.

If the book must stay on the shelf, use a reader of type `ref book -> u32` with body `b.pages`. Its numeric result holds no loan. You can keep that 212, hand over the book later and still use the number.

## Sources {#section-4}

:::sources
[owners.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
