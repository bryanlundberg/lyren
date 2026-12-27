# Reading the text of Wire v2

[Wire v1](README.md) · [Wire v2](wire.md) · [Printing the text](dis.md) ·
[Text notation](../.x/spec/wire-v2-text.md)

`coda_asm` reads a module as `.coda` from its input and writes it as a `.cw` module.

```sh
./x build //coda/graph:coda_asm --profile release
./x build //coda/graph:coda_dis --profile release
P=.work/release/coda+graph
"$P/coda_asm" < module.coda > module.cw
"$P/coda_dis" < module.cw
```

The text becomes the same graph that [the reader of `.cw`](wire.md) makes. So
[check.lyr](check.lyr) decides whether the module means anything, and
[the writer](wire.md#the-way-back) makes the bytes. One module has one form there, however
its text is written. What `coda_dis` prints comes back as it was, with the names of values
and blocks, and the bytes are those that it had read if this writer made them.

| File | Contents |
| --- | --- |
| [asm_main.lyr](asm_main.lyr) | The order of reading, checking and writing |
| [asm.lyr](asm.lyr) | The module, its declarations and exports |
| [asm_blocks.lyr](asm_blocks.lyr) | Functions, blocks and endings |
| [asm_code.lyr](asm_code.lyr) | Operands and instructions |
| [asm_lanes.lyr](asm_lanes.lyr) | Shapes, lanes, the literals of [vectors](vectors.md), and features |
| [asm_imports.lyr](asm_imports.lyr) | The `imp` lines |
| [asm_types.lyr](asm_types.lyr) | Types and the `type` lines |
| [asm_names.lyr](asm_names.lyr), [asm_named.lyr](asm_named.lyr) | The names of values and blocks, and their section |
| [asm_numbers.lyr](asm_numbers.lyr), [asm_floats.lyr](asm_floats.lyr) | Literals, and decimal fractions as floats |
| [asm_strings.lyr](asm_strings.lyr) | Strings and start data |
| [asm_words.lyr](asm_words.lyr), [notation.lyr](notation.lyr) | The words of the text, which `coda_dis` has too |
| [asm_text.lyr](asm_text.lyr) | Characters, spaces, lines and refusals |
| [asm_cost.lyr](asm_cost.lyr) | What a text costs |
| [asm_places.lyr](asm_places.lyr) | Where the tables stand |

## What it takes

Where the [specification](../.x/spec/wire-v2-text.md) leaves a choice, the tool takes these:

- Each symbol in Unicode or in ASCII, also both in one text.
- Spaces and tabs around any token. A line ends with LF or CRLF, and a CR alone is refused.
  Empty lines and comments can stand anywhere between two lines. No instruction or
  declaration goes over the end of its line.
- An integer in decimal, or its bits behind `0x`, in small or large digits: `0xffffffff:i32`
  is `-1:i32`. There is no sign in front of `0x` and no zero in front of a decimal number.
- A decimal fraction rounds to the nearest float, and to the even one of two. One that
  rounds to an infinity, or to zero although it is none, is out of range.
- Each number of `v128(1, 2, 3, 0x9)` in decimal or behind `0x`, without a sign. The numbers of
  lanes and those in the list of a `shuffle` are decimal.
- `(i32) → (i32)` for `(i32) → i32`.
- A value or block with a name has only that. Its number in the place of the name is
  refused, and so is a number at a definition that is not the next one.
- The same name can stand in several functions, and for a value and a block.
- The cases of a `switch` in ascending order, as in the module.

A name has letters, digits and `_` of ASCII. The specification permits the letters of all
scripts in the form NFC. To decide about them needs the tables of Unicode, which the tools of
this folder do not have, so any other one is `unsupported names`, also a name that is right.
[The reader](wire.md) says the same about a module with such a name.

## Answers

A refusal is one line with status 1, and nothing else is written. `T5@58` is code 5 at byte 58
of the text, which counts from 0.

| Code | Reason |
| --- | --- |
| `T1` | The bytes are not UTF-8 |
| `T2` | A character that changes the direction of the text, or one in a name that nobody sees. The line names it, as in `T2@12 U+202E \u{202E}` |
| `T3` | Something else has to stand here |
| `T4` | Not a word, or not one for this place |
| `T5` | A number in a wrong form or out of range |
| `T6` | A definition has another number than this one |
| `T7` | A second definition, or a second line for one type |
| `T8` | Nothing defines this up to here, or nowhere in the case of a function |
| `T9` | No type of the module is that of this `type` line |
| `T10` | Something in the wrong order, start data outside of the memory, or a module without exports or functions |
| `T11` | A string that does not end in its line, with a wrong escape, or empty start data |
| `T12` | A call gives another number of results than names stand in front of it |
| `T13` | An import against [the rules](imports.md), or an import as an export |
| `T14` | More than 128 inputs or results, or more than 1,024 cases |

A text with a fault can also have bytes for `T1` or a character for `T2` further on. Then
the line says that instead. An [escape](../.x/spec/wire-v2-text.md#3-literals) in start data
can name such a character. Only the check finds the type of a function behind a reference,
so for such a call `T12` has the place that the rules of the graph name, as in
`T12@main.0.1`.

The verifier answers for all other rules, with [its codes](README.md#refusals). A block in
front of one that dominates it is `G1`. The writer would move it, but its number in the text
would then be wrong.

These are no verdicts about a text:

| Answer | Reason |
| --- | --- |
| `unsupported profile` | Owned memory, trees, `wait` or `wake` |
| `unsupported feature` | A feature in `cpu` or `!need` that the graph does not have |
| `unsupported import`, `unsupported export` | A form that Wire v1 does not have either |
| `unsupported names` | See above |
| `unsupported size` | A module beyond the [limits of the graph](README.md#refusals), a text of more than 10 MiB, more than 65,535 names or 1 MiB of them, 200,000 definitions with one, 1,024 bytes in one, 4,096 digits in a number, or too much work in all |

The [cost](asm_cost.lyr) of a text is known before the tool writes its first byte, and it
leaves enough of the budget for the output. A module of 4 MiB as text takes half of it.
Names that want the same slot of a table count for each other, so a few hundred of them can
be too much. Behind 10 MiB, after too much work, or when the code of the graph is full, the
tool stops at once. It then has not looked at the rest for `T1` and `T2`.

[Suite 2](../../tests/compiler/coda/wire/README.md#the-text) has the cases.
