# Printing the text of Wire v2

[Wire v1](README.md) · [Reading Wire v2](wire.md) ·
[Reading the text](asm.md) · [Text notation](../.x/spec/wire-v2-text.md)

`coda_dis` reads a module from its input and prints it as `.coda`. It takes a `.cw` module
of [Wire v2](wire.md) or a module of [Wire v1](README.md), and it checks the module as
`verify` does before it prints anything.

```sh
./x build //coda/graph:coda_dis --profile release
.work/release/coda+graph/coda_dis < module.cw
```

A line `ascii` in front of the module asks for the ASCII spellings:

```sh
{ echo ascii; cat module.cw; } | .work/release/coda+graph/coda_dis
```

The specification names a `--ascii` flag. A tool that Coda builds cannot read its
arguments, so the request is part of the input. Another line that begins with `a` answers
`unsupported request`.

| File | Contents |
| --- | --- |
| [dis_main.lyr](dis_main.lyr) | The request, the checks and the two passes |
| [dis.lyr](dis.lyr) | The module, its data, exports, functions and blocks |
| [dis_code.lyr](dis_code.lyr) | Instructions and endings |
| [dis_imports.lyr](dis_imports.lyr) | The `imp` lines |
| [dis_types.lyr](dis_types.lyr) | The order of the types and the `type` lines |
| [dis_names.lyr](dis_names.lyr) | The names of values and blocks |
| [dis_numbers.lyr](dis_numbers.lyr) | Integer and float literals |
| [dis_out.lyr](dis_out.lyr) | Output and its limit |
| [notation.lyr](notation.lyr) | The words of the text |
| [dis_places.lyr](dis_places.lyr) | Where the tables stand |

## What the text looks like

Where the [specification](../.x/spec/wire-v2-text.md) leaves a choice, the tool takes these.
A reader of the text can rely on them.

- A declaration or instruction stands on its own line. The module has two spaces in front
  of a declaration, a label and the `}` of a function, and four in front of an instruction.
  There are no blank lines and no comments.
- `memory` and `room` only show if they are not 0. A segment of data is
  `data ADDRESS = x"HEX"` with a decimal address.
- The `type` lines number the types in the order of the TYPETAB, from 0 up to the last
  one that the text names. A type that only signatures of functions have gets no line unless
  a later one is named, so vector CW01 has none.
- Without the NAMES section, `%n` and `^n` are the numbers of the module. A block or value
  with a name keeps it.
- An integer literal is a signed decimal with `:i32` or `:i64`.
- A float literal is the shortest decimal that reads back as the same bits, without an
  exponent, so it can have hundreds of digits. It has a `.`, as in `2.0:f64`. Infinities
  are `+inf` and `-inf`. A NaN and the negative zero are written with their bits, as in
  `f32#0x80000000`.

## Modules of Wire v1

The text has no `const`, so each use of a constant is a literal, and a constant that
nothing uses is gone. The numbers of values count without the constants.

Wire v2 wants each block behind the blocks that dominate it. Wire v1 does not, so such a
module has no form in the text and is refused with `G1` at the first instruction of the
block, as in a `.cw` module.

## Answers

A refusal is one line with status 1, as of [the reader](wire.md#answers) and the verifier.
The tool prints nothing else then. It adds these:

| Answer | Reason |
| --- | --- |
| `unsupported profile` | The module has vectors, or a profile that the reader does not take |
| `unsupported request` | See above |
| `unsupported size` | More work than the fuel of the tool allows: 32 Mi units in a pass, where a byte of output is one and a step of the arithmetic for a float is four. Thousands of ordinary floats fit, but only a few hundred different ones near the ends of the exponents of `f64` |

The tool goes over a module once without output and then again with it, so this answer
never follows a part of the text.

[Suite 85](../../tests/compiler/coda/wire/README.md) has the expected texts.
