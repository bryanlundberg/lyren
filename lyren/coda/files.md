# Files, the time and random bytes of a command

[`next_coda`](README.md) · [Commands of WASI](command.md)

A command of WASI Preview 1 or 0.3 answers the effects `fs.read`, `fs.write`, `clock` and
`random` of [`env.std.host`](../std/next/host.md) and [`env.std.fs`](../std/fs/README.md)
itself. Each operation is a call of a function that the module has only if something calls it.
So a program for Preview 1 that reads the time takes 422 bytes, and one that writes a file and
reads it again 3,070. As [components](#a-component) of WASI 0.3 they take 1,239 and 5,998.

| | |
| --- | --- |
| [files.lyr](files.lyr) | The imports, and the call for each operation |
| [figures.lyr](figures.lyr) | The time and the random bytes, also in a component |
| [files_rt.lyr](files_rt.lyr) | Opening, reading and writing |
| [folders_rt.lyr](folders_rt.lyr) | Listing a folder, removing one with all that is in it, and copying a file |
| [file_paths.lyr](file_paths.lyr) | Which folder of the host a path stands in |
| [kept_files.lyr](kept_files.lyr) | A file that is open while a function runs |
| [component_files.lyr](component_files.lyr) | What the four above ask of the host in a component |

What a program sees is that of the [generator](../generate/program.md), and
[wasm.md](../build/wasm.md#files) has the rules. The [WASI checks](../../.x/command_tests.lyr)
run one list of [110 requests](../../tests/next/commands/files.txt) on the host, in a module
of Preview 1 and in a component of WASI 0.3.

## Errors

An operation answers the number that Linux has for an error, since `named` of `env.std.host`
knows those. WASI has other numbers. A table of 77 bytes in the module translates them, once
for each program that can meet one, and gives 5 for those that no name of `io_error` tells
apart. The errors of WASI 0.3 have other numbers again, and a component a table of 37 bytes.

A function that answers a length or an address gives 0 minus the number of an error. So a
call has one result, and one comparison finds the failure.

## Where the bytes go

Nothing waits in the [buffer](command.md#where-things-stand) while an operation runs. It holds
what the host says about a file, the name of a folder, and a path with a single dot.

- `read_to_string` reads to the heap where that has never been used, so it needs no guess of how
  long a file is and copies it once. A file with 30,000,000 bytes fits. A longer one ends the
  program with `Not completed: the text space is full`, as every text does.
- `read_into` and `read_from` let the host write behind the bytes of the vec. Once that has no
  room left, the next bytes come to the buffer first, so a vec grows only for bytes that are
  there.
- `copy` takes the last 64 KiB of the heap for a while and fails in the same way if they are in
  use.
- The names in a folder come to the unused part of the heap too. Each record of the host is
  longer than what becomes of it, so the list for the program grows at the same place.

## Open files

`fs.open path body` closes the file at each end of `body`: a value, a failure that the caller
handles, or one that ends the program. The [parse filter](../elaborate/cleanups.lyr) writes that
as two attempts. `next_coda` makes the file an owner instead, as a box is one, so nothing is
caught and the body may fail in ways that only its caller knows.

## A component

A component of WASI 0.2 or 0.3 has a [function for the
time](../../coda/component/README.md#time-and-random-bits) and one that gives eight random bytes,
and no import that fills a range. A `J` in place of the `I` of the [request](command.md) asks for
those.

Files are other interfaces there, which only WASI 0.3 has. The module imports the functions of
[`wasi_filesystem`](../../coda/component/README.md#files-of-wasi-03), and
[component_files.lyr](component_files.lyr) puts one function in front of each. That takes the
inputs of the function of Preview 1 with the same task and answers the number that Linux has
for an error. So reading, saving, listing, copying and the search for a folder are written once
for both hosts.

- **The program keeps the place in a file.** The host has none, and each call says where it
  reads or writes. A record of 16 bytes has the handle and the place. That of `fs.open` is a
  block of the heap, and without room for it the operation fails with the number 12. All other
  operations need two records at most, one to read and one to write, which are in the first page.
- **The first page belongs to the host**, which answers there from 1,024 on. So the texts, the
  frames and the heap of a program with files begin at the second page, and what a program
  writes waits in 964 bytes in place of 4,096.
- **A listing comes one entry at a time** and not in records behind each other. `rt_listed` makes
  the same list of both.

`next_coda` does not know the version of WASI. A program with files for WASI 0.2 becomes a module
too, but its world has none of these functions, so `compile_component` ends with `W9`. `lyr build`
then takes the way through the generator, which says that `wasip2` has no files.
