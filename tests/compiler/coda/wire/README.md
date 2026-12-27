# Frames and tables of Wire v2

[Suites of Coda](../README.md) · [The reader](../../../../coda/graph/wire.md)

Suite 85 runs [replay.lyr](replay.lyr). [builder.lyr](builder.lyr) writes a module from a
text with the content of each section, and makes the frames and the directory on its own. It
shares no code with the reader, and it has to write the bytes of the
[vector CW01](../../../../coda/.x/tests/wire-v2.md#cw01-return-a-constant), which are in
[cw01.hex](cw01.hex). [frames.lyr](frames.lyr) reads the module. The last three tables
give modules to the tools themselves.

| Table | A line | What it states |
| --- | --- | --- |
| [cases.txt](cases.txt) | `NAME \| MODULE \| EDITS \| BYTES \| ANSWER` | `framed`, which is silence, or the whole refusal |
| [dumps.txt](dumps.txt) | The same | What the tables have, with `; ` between the lines |
| [numbers.txt](numbers.txt) | `KIND \| BYTES \| ANSWER` | Integers of up to 32 bits (`u`), signed (`s`) and of up to 64 bits (`w`) as two halves |
| [graphs.txt](graphs.txt) | `NAME \| MODULE \| EDITS \| BYTES \| ANSWER` | What `verify` says: `valid`, which is silence, or the whole refusal |
| [runs.txt](runs.txt) | `NAME \| MODULE \| EDITS \| REQUEST \| ANSWER` | What `evaluate` says, with a request as in [runs.txt](../graph/README.md#runs) of suite 51 |
| [prints.txt](prints.txt) | `NAME \| MODULE \| EDITS \| BYTES \| TEXT \| TOOLS` | The module in Wire v1 as `optimize` prints it, with `; ` between the lines. Each of the tools has to make the same from both formats |

- MODULE is a text here without its extension. The head of builder.lyr has its words.
- EDITS is `-` or `OLD => NEW; OLD => NEW`, which replaces the first OLD each time before
  the module is built. So the lengths and the directory fit the change.
- BYTES is `-`, `OFFSET BYTE` for one byte that changes afterwards, or `cut OFFSET`. The
  offset is decimal and the byte has two digits.

In a dump a constant is its type and its two halves. A function has the eight fields of its
row in the directory. The tables of constants do not outlive the names of values.

The cases `cw01` to `cw21` are those of the vectors, and `02 00` in numbers.txt is CW05. CW02,
CW04, CW13, CW14 and CW20 need profiles that the graph does not have. The other cases about
one rule differ from a valid module only in what breaks it.
