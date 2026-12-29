# Multiline strings

[multiline.lyr](multiline.lyr) reads a multiline string for the
[lexer](README.md#grammar), from the run of quotes that opens it to its closing line,
and the runs that open none. `lex_quote` in [lexer.lyr](lexer.lyr) hands it each run of
three or more quotes. What the lines of the string hold once their indentation is gone
is for [text.lyr](text.lyr) to read, see [literal contents](literals.md#contents).

## Runs

A run of three or more quotes followed by a line break opens a multiline string. It ends
on the first line that holds optional spaces and tabs, exactly as many quotes and then a
space, a tab, a line break, the end of input or one of `) ] } , ;`. Shorter and longer
runs inside are text, so `""""` can enclose `a"""b`. Every nonblank line in between, one
with more than spaces, tabs and carriage returns, must start with the closing line's
indentation, byte for byte, or the whole literal is one error token. Without a closing
line the rest of the input is one error token. Reading the lines after an unclosed run
as code would let every later run scan to the end again, and 10,000 lines of `a """`
then ran out of native fuel. A run of three or more on one line, as in `"""x"""`, stays
one error token, and so does a run before a line break that closes such a run on its
line, as in `let c := """abc"""`, so the declaration below keeps its tree. Runs pair by
width from the start of their line, and a run in a hole pairs with none outside it.

## A blank behind the opening run

A space or a tab behind a run, before its line break, keeps the run from opening, as
text behind it does, and so does such a blank beside characters that no source may
hold. The run is one error token, and the lines below it stay code. Its width waits for
a run alone on a later line, behind its indentation and right before the line break.
One of as many quotes closes what the first run would have opened, so it opens nothing
either, and the code below it keeps its tree. One of fewer quotes is text of that
string, as it would be had the string opened, so it is an error token too and the
width still waits. So the declaration after a string of four quotes whose text holds a
line of three keeps its tree even with a blank, shown as `␠`, behind the first run:

```text
let s := """"␠
  a
  """
  """"

let g := 2
```

The three runs are error tokens, and the editor reports each. A run alone with more
quotes still opens a string, and any other run ends the wait. A run in a hole keeps no
width, so it pairs with no run outside the hole.

## Holes

A hole in a multiline string reads as in an ordinary one and must close on its line, so a
multiline string embedded in the hole closes itself before the hole does, not the string
around it. A hole that its line break leaves open, also after a line comment in it or
through an ordinary string in it that the line break leaves open, stays in the literal,
which reads on to its closing line, and the parser gives the hole `(missing close)` and
the open string an error, so a declaration after the literal keeps its tree, as in an
editor while `${f "` is typed. A literal in a hole that fails, as a multiline string
short of its closing indentation does, ends an error token right after it, as a malformed
byte does, and the hole reads on, so the literal around it still ends at its own quote or
closing line, and the declaration after it keeps its tree.
`\$` keeps `${` as text, and a raw multiline string has no holes. The lines of an
embedded string must carry the closing indentation of the outer one too.

The [token cases](../../tests/compiler/syntax/tokens.md#cases) check each of these rules
token by token, and the cases from SYN.LIT.780 to SYN.LIT.785 of the
[corpus](../.x/tests/syntax/literals/) check the trees that a blank behind a run leaves.
