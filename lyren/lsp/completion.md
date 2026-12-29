# Completion

In a source of the full dialect `textDocument/completion` offers what the name in front
of the cursor may become. [completion.lyr](completion.lyr) lists the names in scope that
start with the letters already written: the locals from the innermost one on, then the
declarations and imports of the document, then the words of the prelude. A name that
another one hides is not in the list. Take this source, with the cursor at its end:

```text
let counter := (start : u32, step : u32)

let main := | () -> (let count := 1; coun
```

It has no answer, since the parenthesis is open: an answer needs a source that parses, as
those about [a name](README.md#sources-in-the-full-dialect) do. With `)` behind the cursor the list
is `count` and `counter`. A name that introduces something has no list, and neither has
the label or the member of a record.

Inside a name, only the letters before the cursor select the candidates. Each
item has a `textEdit` replacing the whole name, with both columns in UTF-16
units. For example, choosing `counter` after `coun` in `count` replaces the
final `t` too. At the end of a name the editor gets the label and kind alone.

Two clauses can bind the same name with different spellings. For instance, one
can write `é` as a single scalar and the other as `e` followed by a combining
accent. References use [NFC identity](../.x/spec/03-syntax.md) within each clause.
Completion matches the prefix in bytes against the spelling in that clause and
offers that spelling.

An answer looks at 1,024 names at most. If there are more, it has `isIncomplete`, so an
editor asks again behind the next letter. An answer that lacks names changes nothing else:
the checker, the formatter and a build do not read it.

`lyr complete [--steps N] LINE COLUMN FILE` prints the same list, with N in place of
1,024. LINE and COLUMN count from 1, as in an error message, and the column is that of
the first byte behind the name:

```console
$ lyr complete 3 42 FILE
count local
counter type
```

A line has a name and what it is: `local`, `function`, `constructor`, `type`, `value`,
`import` or `word`. A note on stderr says if the steps ran out, and the exit status is 0
all the same.

## Math symbols

In either dialect, a backslash followed by lowercase ASCII letters asks for
[math symbols](README.md). The letters before the cursor select the list. If
the whole word is a mnemonic or the start of one, the edit replaces it along
with the backslash. With the cursor after `n` in `\neg`, both `¬` and `∉`
replace all four characters.

A backslash alone replaces only itself. When the following letters cannot
continue the mnemonic, they stay in the document. Choosing `π` just after
`\pi` in `\pivalue` leaves `πvalue`.
