# Reading Wire v2

[Wire v1](README.md) · [Binary format](../.x/spec/wire-v2-binary.md) ·
[Records](../.x/spec/wire-v2-records.md) · [Suite 85](../../tests/compiler/coda/wire/README.md)

These files read the frames and the tables of a `.cw` module. No tool uses them yet, so
every tool still takes only Wire v1. The blocks of functions, the contents of imports,
start data and names are left out. So silence is no verdict that a module is valid.

| File | Contents |
| --- | --- |
| [wire_reader.lyr](wire_reader.lyr) | The header, the order of reading, the directory and the profiles |
| [wire.lyr](wire.lyr) | Bytes, integers and refusals |
| [wire_frames.lyr](wire_frames.lyr) | Sections and the frames inside of them |
| [wire_strings.lyr](wire_strings.lyr) | Strings, the names of functions, and which strings are in use |
| [wire_types.lyr](wire_types.lyr) | Signatures |
| [wire_constants.lyr](wire_constants.lyr) | Constants by their number |
| [wire_functions.lyr](wire_functions.lyr) | Signatures and exports of functions, and the numbers in front of each body |
| [wire_places.lyr](wire_places.lyr) | Where the tables stand |

`wire_reader.module` reads a module that has the input for itself. `wire_reader.program`
takes the first byte, which a tool has read to tell the format, and leaves the byte behind
the module as the next one of the input.

The tables take the second space for code, which nothing uses until a module was read. The
cells of the graph, its names and its signatures stay free for the module itself. Only the
pages of memory and the room go to their final place.

## Answers

A refusal is one line such as `D3@19`, with status 1. The number is the offset of the field
that is wrong, or of the byte that is missing. The format has the
[codes](../.x/spec/wire-v2-binary.md#10-limits-refusals-fuel-and-pass-obligations). It does
not give a code to each fault, so the reader takes these:

| Fault | Code |
| --- | --- |
| A count of 0 for pages, room or blocks, as well as one above its limit | D7 |
| `cfg_flags` of 0 or with a reserved bit | D4 |
| A string, a type or a flag of `FUNC_SIGS` that is not there or has the wrong kind | D8 |
| Two functions with one name | D8 |
| No export, an export of an import or of no function, or a second one of a function | D10 |
| A body that is longer than what is left of its section | D1 at its length |
| A directory whose section has another length than its counts need | D9 at that length |

These lines are no verdict about a module:

| Answer | Reason |
| --- | --- |
| `unsupported profile` | The header claims, or a table has, a part of F2, F3 with owned memory, F4 or F5 |
| `unsupported export` | An export for C. The graph has no such form |
| `unsupported size` | More than 65,536 strings, 4,096 functions with the imports, signatures nested deeper than 16, or 128 KiB for their lists |

The profile bits for memory, room, data and imports have to be exact. For floats and
references the reader refuses a bit that is missing. Whether the others are right, and whether
a bit is set without need, depends on the blocks. So does whether each type and constant is
in use, and each string of a module with imports.
