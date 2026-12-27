# Frames and tables of Wire v2

[Suites of Coda](../README.md) · [The reader](../../../../coda/graph/wire.md)

Suite 85 runs [replay.lyr](replay.lyr). [builder.lyr](builder.lyr) writes a module from a
text with the content of each section, and makes the frames and the directory on its own. It
shares no code with the reader, and it has to write the bytes of the
[vector CW01](../../../../coda/.x/tests/wire-v2.md#cw01-return-a-constant), which are in
[cw01.hex](cw01.hex). [frames.lyr](frames.lyr) reads the module.

| Table | A line | What it states |
| --- | --- | --- |
| [cases.txt](cases.txt) | `NAME \| MODULE \| EDITS \| BYTES \| ANSWER` | `framed`, which is silence, or the whole refusal |
| [dumps.txt](dumps.txt) | The same | What the tables have, with `; ` between the lines |
| [numbers.txt](numbers.txt) | `KIND \| BYTES \| ANSWER` | Integers of up to 32 bits (`u`), signed (`s`) and of up to 64 bits (`w`) as two halves |

- MODULE is a text here without its extension. The head of builder.lyr has its words.
- EDITS is `-` or `OLD => NEW; OLD => NEW`, which replaces the first OLD each time before
  the module is built. So the lengths and the directory fit the change.
- BYTES is `-`, `OFFSET BYTE` for one byte that changes afterwards, or `cut OFFSET`. The
  offset is decimal and the byte has two digits.

In a dump a star marks a section whose content the reader leaves out. A constant is its
type and its two halves. A function has the eight fields of its row in the directory.

The cases `cw03`, `cw06` and `cw09` are those of the vectors, and `02 00` in numbers.txt is
CW05. CW02, CW04 and CW13 need profiles that the graph does not have.
