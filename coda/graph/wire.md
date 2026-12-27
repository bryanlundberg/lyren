# Reading Wire v2

[Wire v1](README.md) · [Binary format](../.x/spec/wire-v2-binary.md) ·
[Records](../.x/spec/wire-v2-records.md) · [Suite 85](../../tests/compiler/coda/wire/README.md)

Every tool that takes a module of [Wire v1](README.md) also takes a `.cw` module in the
same place of its input. [reader.lyr](reader.lyr) looks at the first byte: 0x43 begins a
module of Wire v2. These files then write the cells that a text of Wire v1 would give, and
[check.lyr](check.lyr) decides about both. `optimize` and `narrow` still print Wire v1.

The reader takes F0, F1, P2, M2, the flat atomic forms and `spawn` with `join`.

| File | Contents |
| --- | --- |
| [wire_reader.lyr](wire_reader.lyr) | The header, the order of reading, the directory and the profiles |
| [wire.lyr](wire.lyr) | Bytes, integers and refusals |
| [wire_frames.lyr](wire_frames.lyr) | Sections and the frames inside of them |
| [wire_strings.lyr](wire_strings.lyr) | Strings, the names of functions, and which strings are in use |
| [wire_types.lyr](wire_types.lyr) | Signatures and their numbers in the graph |
| [wire_constants.lyr](wire_constants.lyr) | Constants by their number |
| [wire_imports.lyr](wire_imports.lyr) | Imports, with the rules of [boundary.lyr](boundary.lyr) |
| [wire_functions.lyr](wire_functions.lyr) | Signatures and exports of functions |
| [wire_data.lyr](wire_data.lyr) | Start data |
| [wire_blocks.lyr](wire_blocks.lyr) | The numbers in front of a body, its blocks and their endings |
| [wire_code.lyr](wire_code.lyr) | Instructions |
| [wire_calls.lyr](wire_calls.lyr) | Calls, references and threads |
| [wire_cells.lyr](wire_cells.lyr) | Operands and results, and the literals for constants |
| [wire_flags.lyr](wire_flags.lyr) | What the flags of a function have to say |
| [wire_names.lyr](wire_names.lyr) | The optional names of values and blocks |
| [wire_places.lyr](wire_places.lyr) | Where the tables stand |

`wire_reader.module` reads a module that has the input for itself. `wire_reader.program`
takes the first byte, which a tool has read to tell the format, and leaves the byte behind
the module as the next one of the input.

The tables take the second space for code and what each tool needs alone. Tools count on
zeros there, so reader.lyr wipes them once the module is read. Whoever calls wire_reader.lyr
without reader.lyr still finds them.

## The graph of a module

`places.is_second` marks a graph from Wire v2. A pass keeps the mark.

- An operand can be a constant there, while the graph has the operation `const`. Each such
  operand gets a literal of its own in front of the instruction or ending that takes it.
- The literals take room in the graph like other instructions, so they count for the limits
  of a tool. They cost no fuel and no turn of a thread, and no refusal counts them: the
  index in `G2@main.0.1` is that of the module.
- Name n of the graph is function n of the module, with the imports first.
- A type stands once in the module, so `verify` takes signatures whose text in Wire v1 would
  be far too long. `signatures.find_weights` finds how long. A tool that prints Wire v1 asks
  for it before it counts its work, and then says `unsupported size`.
- The names of values and blocks have no place in the graph. The reader checks them and
  leaves them out, so a printer has to keep them itself.
- A block has to stand behind those that dominate it. The first check of a function refuses
  another order with `G1` at the first instruction of the block. A pass can still leave its
  blocks in any order.

## Answers

A refusal is one line such as `D3@19`, with status 1. The number is the offset of the field
that is wrong, or of the byte that is missing. What a module means is refused as in Wire v1,
with a line such as `G1@main.0.0`. The format has the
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
| A body with another number of values or instructions than it says | D9 at that number |
| A function or a constant in a body that is not there | D8 |
| A parameter, a type, a width, an order or an operation with an unknown byte | D6 |
| A switch without a key or with a flag | D5 |
| No segment of start data, or names without a string | D4 |
| Segments that are empty, overlap, have the wrong order or leave the memory | D8 |
| More start data than the limit | D7 |
| Start data without a memory | `G7@data` |
| An import whose origin, lengths or types break its rules | D10 |
| A name that is twice in a list, has no place in the function or is no identifier | D8 |
| A string, a type or a constant that nothing uses | D8 at the entry |
| Flags of a function that are wrong | `G15@functions.NAME` |

The last two only show with the whole module, so they come behind every fault of the frames.
They also wait if an operand names no value, as in vector CW10. The fault is then `G1`,
while the constant that the operand should have named has no use.

These lines are no verdict about a module:

| Answer | Reason |
| --- | --- |
| `unsupported profile` | The header claims, or a table has, a part of F2, F3 with owned memory, F4 or F5 |
| `unsupported export` | An export for C. The graph has no such form |
| `unsupported import` | A service for the environment, or a name for WebAssembly with other characters than those of Wire v1 |
| `unsupported names` | A letter outside of ASCII in a name of a value or block. The tools have no tables of Unicode |
| `unsupported size` | More than 65,536 strings, 4,096 functions with the imports, signatures nested deeper than 16, or 128 KiB for their lists. A function that is too large for Wire v1, a number of 2^31 or more in `spend`, `enter`, `leave` or a system call, and more than 4 MiB of names |

The bits of the header have to be exact: each profile that the module needs and no other.
