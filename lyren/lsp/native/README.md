# Native Linux LSP host

`lsp` is a standalone x86-64 process. It reads standard input and writes
framed replies directly to standard output. Diagnostics about the transport
go to standard error. Start it by absolute path with no arguments for
ordinary checks. Use a trusted, private workspace tool directory. A
session needs only the fixed sibling executables below, and the seven
filters of the full dialect only for a source in it. The driver `lyr` beside them
says which dialect a document has, unless the client chose one, and reads the files of
a snapshot [that imports](../README.md#imports). In the full dialect it does so if
`lsp_check` stops at an import.

## Stage the tools

The [native workspace builder](../../../.x/workspace.lyr) stages the host
and these filters. Each row goes through the
[wide compiler](../../bootstrap/c0/core/README.md#units-with-more-tokens) and the
native file filter lowerer. All paths in this table are relative to `lyren/`. A file
`*.files` is a list, which names the sources in their order.
`fmt_next` is the [formatter of lyr fmt](../../fmt/next.lyr).
`lsp_check` and `lsp_settle` are the [next-dialect checker](../../elaborate/)
in the order of its README.

| Executable | Concatenation order |
| --- | --- |
| `lsp_server` | `lsp/server.lyr` and the modules that it imports |
| `lsp_render` | `lsp/common.lyr`, `lsp/response.lyr`, `lsp/spelling.lyr`, [checker sources][checker], `lsp/render.lyr` |
| `lsp_parse` | `elaborate/parse.files` |
| `lsp_syntax` | `lsp/syntax.files` |
| `lsp_hover` | `lsp/hover.files` |
| `lsp_names` | `lsp/occurrences.files` |
| `lsp_types` | `lsp/pattern_types.files` |
| `lsp_check` | `elaborate/check.files` |
| `lsp_settle` | `elaborate/settle.files` |
| `next_groups` | `elaborate/groups.files`, for `lyr check` and pattern edits |
| `next_run`, `next_observe` | `interpret/run.files` and `interpret/observe.files`, the two filters of the [reference evaluator](../../interpret/), for `lyr exec` alone |
| `next_collect`, `next_generate` | `generate/collect.files` and `generate/generate.files`, the two filters of the [generator](../../generate/), for `lyr build` alone |
| `next_module` | `modules/module.files`, the [writer](../../modules/) of S0 modules, for the build of a tool that has a module of the next dialect |
| `fmt_next` | `fmt/next.files` with the modules of `std` that these import. What stands behind `--` is one module, the [syntax sources](../../syntax/) except `syntax/observe.lyr` among them |
| `check` | [C0 sources](../../bootstrap/c0/core/), `compiler/check_entry.lyr` |
| `types` | [C0 sources](../../bootstrap/c0/core/), `compiler/types.lyr` |
| `configure` | [C0 sources](../../bootstrap/c0/core/), `compiler/build/root.lyr` |
| `lint` | `compiler/steps.lyr`, `lint/lint.lyr` and the modules of `std` that they import |
| `fmt` | `fmt/table.lyr`, `fmt/labels.lyr`, `fmt/lines.lyr`, `fmt/align.lyr`, `fmt/reordering.lyr`, `fmt/gaps.lyr`, `fmt/imports.lyr`, `compiler/steps.lyr`, `fmt/tokens.lyr`, `fmt/groups.lyr`, `fmt/blocks.lyr`, `fmt/fmt.lyr` and the modules of `std` that they import |

[checker]: ../../compiler/dependent/README.md#checker-source-order

A `.config.lyr` is an ordinary module. The host asks `lyr lsp check` about a
snapshot of one, so the [configuration
service](../../compiler/build/#in-the-workspace-driver) reports there what
`lyr check` reports. Nothing in the module runs.

The host and [test client](../../../tests/compiler/lsp/) are independent
process units. Both use `stage_process` to bind, link and install the
executable with mode 0700. Each unit starts with the
[record store](../../build/native/records.lyr) and the process files that it
imports. [join.sh](../../../.x/join.sh) puts those in front of it.

Append the following files for `lsp`. The header in `memory.lyr` has to open
the unit, in front of all of them. The join moves it there.

```text
lyren/lsp/native/memory.lyr
lyren/lsp/native/framing.lyr
lyren/lsp/native/documents.lyr
lyren/lsp/native/filters.lyr
lyren/lsp/native/typed.lyr
lyren/lsp/native/render.lyr
lyren/lsp/native/session.lyr
```

For `lsp_tests`, append these files to the record store.

```text
tests/compiler/lsp/client.lyr
tests/compiler/lsp/documents.lyr
tests/compiler/lsp/hover.lyr
tests/compiler/lsp/facts.lyr
tests/compiler/lsp/hints.lyr
tests/compiler/lsp/main.lyr
```

For `lsp_transport_tests`, append `client.lyr` and
[transport.lyr](../../../tests/compiler/lsp/transport.lyr) to another copy of
the prefix. It sends malformed JSON, malformed frames, messages at the size
limits and a session of 640 long headers that takes more than five billion
instructions of the host. It prints `LSP transport tests passed.`

For `lsp_next_tests`, append `client.lyr`, `documents.lyr`, the session
helpers in [next_client.lyr](../../../tests/compiler/lsp/next_client.lyr),
the checker cases in [next_checks.lyr](../../../tests/compiler/lsp/next_checks.lyr),
the quick fixes in [next_fixes.lyr](../../../tests/compiler/lsp/next_fixes.lyr)
and [next.lyr](../../../tests/compiler/lsp/next.lyr) from the same directory
to another copy of the prefix. It opens next-dialect sessions over the same
pipes: the recovery rows of the bars scenarios, a deleted and restored
brace whose selection and symbols match a fresh parse, checker verdicts
across edits and inside string holes, unclosed groups, UTF-16 ranges,
unfinished strings, unsupported characters, each parser limit, the null
queries, formatting and quick fixes. It also feeds `lsp_syntax` verdict lines directly,
malformed ones included.

For `lsp_outline_tests`, append `client.lyr`, `documents.lyr`, `next_client.lyr`,
[document_symbols.lyr](../../../tests/compiler/lsp/document_symbols.lyr)
and [outline.lyr](../../../tests/compiler/lsp/outline.lyr) to the prefix.
It checks flat and hierarchical document symbols, folding and selections.
For [comment folds](../comment_folds.lyr) it changes the open document from
indented comments to complete and unfinished strings, then to comments alone.
Run `"$dir/lsp_outline_tests" "$dir"` for `Next-dialect outline tests passed.`

For `lsp_edit_tests`, append `client.lyr`, `documents.lyr`, `next_client.lyr`
and [edits.lyr](../../../tests/compiler/lsp/edits.lyr) to another copy of the
prefix. It starts `lsp_server` without the host and compares every byte of
the snapshot that a notification leads to: edits in order, a CR and an LF
that come together, refused places, the bound of 128 KiB and 500 edits in one
notification.

For `lsp_config_tests`, append `client.lyr`, `documents.lyr` and
[configs.lyr](../../../tests/compiler/lsp/configs.lyr) to another copy of the
prefix. It opens a module, a broken one, one without a public root and one
whose root reaches the prelude's writes, and compares each notification
with what `lyr check` reports.

The hover cases are a program of their own, `lsp_hover_tests`, since both
together passed C0's instruction limit. Append `client.lyr`, `documents.lyr`,
`next_client.lyr`, the cases in
[next_hover.lyr](../../../tests/compiler/lsp/next_hover.lyr) and the entry
[hovers.lyr](../../../tests/compiler/lsp/hovers.lyr) to a third copy of the
prefix. It covers string, byte and numeral hover, the counts of bytes and
scalars, IEEE bits, fixed integer widths and the kept tree of a snapshot
across compaction and closing.

For `lsp_names_tests`, append `client.lyr`, `documents.lyr`, `next_client.lyr`,
[type_definition.lyr](../../../tests/compiler/lsp/type_definition.lyr),
[renames.lyr](../../../tests/compiler/lsp/renames.lyr),
[signature_help.lyr](../../../tests/compiler/lsp/signature_help.lyr),
[member_completion.lyr](../../../tests/compiler/lsp/member_completion.lyr),
[semantic.lyr](../../../tests/compiler/lsp/semantic.lyr) and
[names.lyr](../../../tests/compiler/lsp/names.lyr) to another copy of the prefix. It
asks for definitions, references and highlights of locals, declarations, operations,
imports and signatures, and at places that have none. It completes names, too, also in a
document that has more of them than an answer looks at.

For `lsp_types_tests`, append `client.lyr`, `documents.lyr`, `next_client.lyr`,
`next_hover.lyr` and [pattern_types.lyr](../../../tests/compiler/lsp/pattern_types.lyr) to
another copy of the prefix. It asks for the hints, the hover and the edit at names of
patterns, puts the edit into the document and requires no finding there. It also asks at
places that have none and after a change that leaves an error.

For `lsp_import_tests`, append `client.lyr`, `documents.lyr` and
[imports.lyr](../../../tests/compiler/lsp/imports.lyr) to another copy of the
prefix. Its second argument is the absolute path of a copy of
[the workspace of modules.lyr](../../build/tests/modules/). It edits a program
there without saving it, breaks and repairs a file that the program imports, and
opens a new file and a document without a file. In an empty directory `drafts` of that
copy it writes a configuration, breaks it and names the other dialect. Then a document of
the full dialect there imports a module beside it, which the test breaks and repairs.

`lsp_warm_tests` compares a server that has followed edits with a fresh one
that opens the last text. Append `client.lyr`, `documents.lyr`,
`next_client.lyr`, the texts and edits in
[warm_text.lyr](../../../tests/compiler/lsp/warm_text.lyr) and the comparison in
[warm.lyr](../../../tests/compiler/lsp/warm.lyr) to a fourth copy of the prefix.
For each dialect it replays the recorded traces in
[traces.txt](../../../tests/compiler/lsp/traces.txt) and draws one more after
each. The drawn edits insert, delete, replace and split lines, with CRLF and
characters outside ASCII, and leave broken text in the middle. Then both
servers must publish the same diagnostics and send the same replies to every
request that the dialect knows, byte for byte. A text of at most 22 bytes gets
every question at every place, and a longer one gets one of them at every other
place. Last, the warm server formats each text and takes its own answer as an
edit, which must leave nothing to format. As a control one edit repeats its
version. The server ignores it, and every kind of request must show the old
text.

Check that each binding table starts with `LRP7`. Older binders can produce
`LRP2` or `LRP4` and leave the calls for files as traps. Build the
binder from [the core sources](../../bootstrap/c0/core/) followed by
`lyren/compiler/backends/native/process_entry.lyr`. Build the
[process linker](../../compiler/backends/native/README.md#compact-linux-programs)
of the same backend.
Both build tools are ordinary native C0 programs. For each concatenated
source, run `bind < unit.lyr > unit.lrp` then `link < unit.lrp > executable`.
Check both statuses before installing the executable.

## Launch and test

The CLI dispatches `lyr lsp` to operation 16. The
[workspace host](../../build/native/workspace_host.lyr) replaces the launcher
process and preserves descriptors 0, 1 and 2. A successful exec never returns.

Launch with a normalized absolute path. The host checks the spelling of
`argv[0]`, including the leaf `lsp`, and rejects empty, dot and parent
components. This relies on the launcher to choose a trusted directory.
It cannot authenticate argv or resolve symlinks. URIs stay opaque.

On Linux, set `dir` to the absolute staging directory without a trailing
slash. Run `"$dir/lsp_tests" "$dir"` under the CI job's timeout. Success
prints `Native LSP tests passed.` and exits zero. The client leaves stdin
open while awaiting each reply, checks framing and EOF, and checks the
child exit status. It also sends synthetic hover facts directly to the
two filters to test UTF-16 locations and malformed rows. Run
`"$dir/lsp_edit_tests" "$dir"`, which prints `LSP edit tests passed.`, and
`"$dir/lsp_config_tests" "$dir"` the same way, which prints
`Configuration LSP tests passed.`, `"$dir/lsp_next_tests" "$dir"`, which prints
`Next-dialect LSP tests passed.`, and `"$dir/lsp_hover_tests" "$dir"`,
which prints `Next-dialect hover tests passed.` `"$dir/lsp_names_tests" "$dir"`
prints `Next-dialect name tests passed.` and `"$dir/lsp_types_tests" "$dir"`
`Pattern type tests passed.` From the root of the
repository, `"$dir/lsp_warm_tests" "$dir" tests/compiler/lsp/traces.txt`
prints how many traces, edits and answers it compared. A number after the
path draws other traces. If two replies differ, the program prints the edits,
the request and both replies.

For a standalone smoke test, pipe the following bytes to the installed host.

```
printf 'Content-Length: 46\r\n\r\n{"jsonrpc":"2.0","id":1,"method":"initialize"}' |
  "$dir/lsp"
```

Expect one framed capabilities response and exit zero at EOF.

For a small portable framing check, concatenate `framing.lyr` with
`tests/compiler/lsp/frame_probe.lyr` and compile with C0 and the ordinary
native lowerer. The probe prints one decimal size and LF per valid frame,
`?` for malformed UTF-8 and exits 1 on malformed framing. Its byte-at-a-time
input shares one instruction budget. Use the Linux process tests for the
8 MiB boundary.

## Opt in to template diagnostics

In a private build, stage the [template checker](../../build/templates/),
its three S0 helpers, `macro-facts`, `macro-stage` and the packaged
[checker entry](../../compiler/dependent/executable.lyr) named
`dependent-cli`. Start the host directly
with its absolute path and one argument, `--template-diagnostics`.
The standard workspace launcher keeps its ordinary checkers.

In this mode `macro-check` handles S0 diagnostics. For a dependent
fragment or test suite the host starts it with `--editor-dependent`.
The shared dialect scanner skips comments and strings. On either route,
a bang token triggers expansion before choosing the declaration checker.
This keeps literal patterns in a template from hiding typed overloads.
On the fragment route the reply is C after a successful check.
A rejection carries a mapped diagnostic, including expected and actual
types or candidate signatures when the checker reports them. Snapshots
without a bang on this route return R for the ordinary renderer.

The editor retains the original document. The checker maps generated
positions to calls before the renderer computes the UTF-16 range.
Lint and formatting still use the original source. For label templates, the
generated Boolean test checks the supplied name in the caller's scope.
Passing an integer reports E18 at the call. Replacing the argument with
a valid Boolean clears the error on the next document version. Use
scalar results in dependent terms.

Hover over the identifier in a template declaration or call. For example,
`status!(ready)` in [labels.lyr](../../../tests/compiler/macros/labels.lyr)
shows `status : (bool) -> bytes (template at byte 4)`. The highlight
ends before the bang. The host checks the current snapshot on every
request. A rejected expansion has no hover until the error is fixed.

This option adds one helper invocation per hover to look for templates.
For a template unit the helper runs the full checker and returns only
the template signatures. Ordinary bindings in that unit have no hover.
Documents without templates keep their usual S0 or dependent hover,
even with a bang in a comment or string.

For the [session test](../../../tests/compiler/lsp/templates.lyr), join the
record store with `client.lyr`, `documents.lyr`, `hover.lyr` and
`templates.lyr` from `tests/compiler/lsp/`.
Pass the absolute tool directory as the only argument. The client
checks the default and opt-in sessions over pipes, including diagnostics
and recovery after incremental edits.

## Document symbols

Each top-level
declaration is a symbol over its whole span that selects its name, after a scope such as
`{pub}`. Its kind reads the syntax alone: clauses make a Function,
`new` a Struct, a group of constructors an Enum, a selection such as
`let env.std.default.(default)` a Module, and any other value a
Constant. A module header and an import from a module of the same source
have left the [linked tree](../../elaborate/modules.md), so they are
no symbols.

When the client sets
[`textDocument.documentSymbol.hierarchicalDocumentSymbolSupport`](https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#textDocument_documentSymbol)
in its capabilities, a sum lists its constructors as children of kind
`EnumMember` and a record lists its fields as `Field`. This includes
parameterized declarations and records introduced by `new`. Each range
covers the member, including its type or default, and selects its name.
The [outline](../document_symbols.lyr) reserves room for top-level bindings
before filling the rest of the 4,096 symbols with children in source order.

## Call hierarchy

In the full dialect, ask \`textDocument/prepareCallHierarchy\` at the
declaration or use of a top-level function. The returned item has the
function's whole range and selects its name. Pass the item to
\`callHierarchy/incomingCalls\` to see callers or to
\`callHierarchy/outgoingCalls\` to see callees in the same open document.

For example, in \`let twice := | x -> step (step x)\`, both uses of
\`step\` appear in the \`fromRanges\` of a single outgoing call. The
[scope walk](../occurrences.lyr) resolves the head of each direct
application, including a pipeline. Passing a function as a value adds
no edge. A shadowing local, an imported function or an indirect call
has no item here.

The [filter](../call_hierarchy.lyr) reads G for preparation and I or O
for a follow-up. The ID, the name's byte offset, its end for I and O,
and the encoded URI travel separated by tabs. The router checks the
selection against the current name. A stale name or range returns
\`null\`. Peers follow declaration order and the first 4,096 call sites
follow source order within each group. Names over 128 bytes and encoded
URIs over 4,096 bytes have no item, keeping each returned name exact
and bounding the space for repeated URIs.

## Selections in comments

In a full-dialect document, invoke `textDocument/selectionRange` inside
the text of a full-line comment. The selection grows through the text,
the line from its `//` marker and the run of adjacent comment lines,
then through enclosing syntax. For `///` documentation the text starts
after all three slashes and any indentation. Identical ranges appear once.
The [comment scanner](../comment_folds.lyr) skips multiline strings and
shares line and run boundaries across the positions of one request.

## Signature help

Invoke `textDocument/signatureHelp` at an argument of a direct call in the
full dialect. For example, with `let plus : u32 -> u32 -> u32 := | a b -> a + b`,
a request just after the space in `plus 1 ` shows `plus : u32 -> u32 -> u32`
with the second parameter active. Immediately after the digit the first
parameter is still active. The server advertises manual invocation.

The router sends J with the request ID, a tab and the cursor byte offset.
[The name filter](../signature_help.lyr) chooses the innermost application
whose arguments have begun. It resolves the function as for a definition.
A space or tab after a bare function name selects its first argument.
Only a function declared in the current document with a written arrow
type supplies a signature. The label includes the original type and names.
Each explicit input contributes one parameter, including a function type
in parentheses. Braced inputs do not advance the active parameter.

In `1 |> plus 2`, requesting help on `1` selects the second parameter
and on `2` the first. The [pipeline](../../.x/spec/02-language.md#projections-and-pipelines)
supplies its input last. In `(plus 1) 2` the argument inside the parentheses
has already filled the first parameter when the cursor reaches `2`.

An incomplete tree, a shadowing local, an imported function, a position
inside a braced argument or a call with no parameter left gives `null`.
So do S0 and configuration files.

## Go to type definition

In a full-dialect document, `textDocument/typeDefinition` follows a name to
the declaration of its type. For example, given `let color := (| red | blue)`
and `let value : color := red`, definition on a use of `value` selects
`value`. Type definition selects `color`. A request on `red` also selects
`color`, the sum that declares it.

The [name filter](../type_definition.lyr) takes the same packet as definition
with Z in place of D. It follows the resolved binder to a written annotation
or the domain of a clause input. In `box color` the target is `box`. A type
name selects its own declaration, so an alias keeps its name. The server
does not infer a missing annotation or open an imported file. A prelude
type, a function type, a shadowing local without a type, an incomplete tree
or a document in S0 gives `null`.

## Semantic tokens

In the full dialect, `textDocument/semanticTokens/full` returns the resolved
names of the current buffer in source order. For example, in
`let f := | f -> f`, the first `f` declares a function, the second declares
a variable and the third uses that variable. The response is
`{"data":[0,4,1,1,1,0,7,1,0,1,0,5,1,0,0]}`.

Each group gives the line delta, column delta, length, kind and declaration
bit in the [relative format of LSP][relative]. Columns and lengths count UTF-16
units. Deltas are from the previous start, with column zero on a new line.
[The filter](../semantic.lyr) looks up the kind at the declaration of each
name. The legend lists variables, functions, types, constructors
(`enumMember`), field labels (`property`) and modules (`namespace`) in that
order. Unresolved names and individual imports of unknown kind keep their
lexical coloring. S0, configurations and snapshots without a complete tree
return `null`.

For `textDocument/semanticTokens/range`, the router checks both UTF-16
positions and appends their byte offsets to T, each after a tab. The scope
walk still sees the entire document. The reply includes each name that
overlaps the half-open range, including a whole name cut by either edge.
The first delta counts from the beginning of the document. An empty range
has no tokens. A reversed range or a position inside a surrogate pair is
an invalid request (`-32602`).

When a client sets
`textDocument.semanticTokens.requests.full.delta` to true in its
capabilities, the server advertises `full: { "delta": true }`. Full results
can then include a string `resultId`. A client passes it as
`previousResultId` to `textDocument/semanticTokens/full/delta`. A missing
ID or a value of the wrong type is invalid. A stale ID gets a full result.

The host keeps one result per session, tied to an open document. It compares
the two arrays of integers, skipping the common prefix and suffix. A newline
before the first declaration changes just the first integer. The reply for
an insertion there can be
`{"resultId":"2","edits":[{"start":0,"deleteCount":1,"data":[1]}]}`.
An unchanged array has no edits. A range request leaves the result ID
alone. Closing the owning document invalidates it.

The array depends only on the local tree. While the document keeps the
same bytes, another full request or a stale ID gets the saved array and
a matching ID gets no edits. Both get a new ID without running the filter.
The window advances only when the host installs a new array. Replacing the
snapshot keeps the old array for comparison but invalidates reuse, including
when the next parse gives no tokens or a null reply.

Operation 27 carries a byte count, that many bytes of a decoded previous
ID (zero for a full request or an ID longer than ten bytes), then the
encoded request ID. On a miss the host sends V and the current tree
image to `lsp_names`. The filter computes the same array as T and writes just that
array or `null`. Two alternating 512 KiB windows in the host hold the
compact arrays across record compactions. A larger array travels in full
without an ID.

[relative]: https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#textDocument_semanticTokens

## Resource and failure behavior

The host reads through CRLF without reading into the next frame. It reuses
a 512 KiB body window with six bytes of router prefix. A router child checks
UTF-8 before exec. For larger bodies the parent drains the entire frame
and forks a validator per window, retaining any partial scalar. The validator
can skip four ASCII bytes together only within a window and between complete
scalars. Invalid UTF-8 takes precedence over the router's size error. A failed
phase-one edit discards the whole batch.

The [record store](../../build/native/records.lyr) holds packets in an anonymous
file. The dense index reserves eight offsets per open document (32 bytes).
It records the URI, snapshot and answer of `lyr lsp dialect`. Three offsets
hold the tree image, local verdict and type marks of a full-dialect snapshot
that parsed. The last two hold the full and S0 layouts when available.
Folding, selection and quick fix
requests send that image to `lsp_syntax`, hover requests to `lsp_hover`,
symbols and other name requests to `lsp_names` and those about a type to the checker and `lsp_types`, instead of parsing the same snapshot again,
and only a snapshot without one, as after a parse limit, parses per request.
A full-dialect edit that leaves every source byte unchanged keeps the image
and replaces the versioned snapshot. This includes a batch whose later edits
undo its earlier ones. The host compares the entire text after the version
word. A complete tree can reuse the verdict of `lsp_check` and `lsp_settle`.
If that verdict asks for imports, the driver still reads the files from disk
on each version. The host keeps neither the driver's answer nor a failed
filter run.

The first request for inferred types can keep the marks of a local tree
after the checker and settling filter accept it. Hints, hovers and rewrites
can share those marks. The host still checks each proposed edit. It never
keeps marks from a joined unit, since an imported file can change even
between two requests for the same version.

For undo and redo the host can retain one previous full-dialect snapshot
with its image, local verdict, marks and layout. A new edit can restore them
only for that open document and after comparing the complete source byte
for byte. The version comes from the edit. Diagnostics still read imports
from disk, as [the import client](../../../tests/compiler/lsp/imports.lyr)
checks by changing the module while the document has a typo. Closing the
document discards its saved snapshot. Moving a slot updates its owner.

Whole-document and range formatting share a successful result for the same
snapshot and dialect. Each formatter reads only the source. Two separate
handles keep the S0 and full layouts apart even if a configuration change
selects the other dialect. Each reply uses the current request and version.
Range formatting still projects the edit and checks the proposed text with
the formatter. Rejected results are never cached.

Each slot also has a one-byte mark in a separate 32 KiB table. Lookup
combines the URI length and up to its last 64 bytes into a mark. It scans
the marks in memory and compares the complete URI in the record store on
every match. Closing moves the last entry and its mark together.

At a request boundary the host copies only live records, images included, when
discarded data reaches the live size plus 1 MiB. The index holds 32,768
documents and the host stops above 512 MiB of live URIs and snapshots.
Images, verdicts, marks and layouts share a budget of 256 MiB. An image
past it is not kept and its queries parse again. The previous snapshot and
its local results share that budget and give way to current results first.
Compaction temporarily needs both files.

On a source of 500 one-line declarations (18.5 KB, a 158 KB image), 50
hovers and 50 quick fix requests took 5.9 s on Darwin arm64 when each
parsed and 2.1 s when each read the kept image, about 57 and 18 ms apiece.

The host retries a type query with the joined files only after an import failure.
A rejected type filter discards its partial JSON and returns an internal error for
that request. Other requests still see the open documents. To bound memory while
spelling many hints, the [failure ordering](../../elaborate/failure_order.lyr)
reuses slots in the walk buffer.

Before the additional settlement and edit checks, hints for a module of 500 to 660 lines of the standard library took about 160 million
instructions and 60 ms, as much as the diagnostics of one edit. Nearly all of that is the
checker, once for the snapshot, however many hints there are. The edit is checked for a
hover or an action at a name of a pattern alone, never for a hint, and that takes about
330 million instructions and 130 ms. An action elsewhere stops after the tree.

Child input and output use separate anonymous files. The host checks the
wait status before publishing a reply. It discards output over 16 MiB after
the child exits, so that limit does not bound transient child storage.
Native traps share status 1. Ordinary checker rejections retain their
located diagnostic, while a trap without diagnostic bytes has no specific
reason.

One instruction budget lasts the parent process for a whole session. It grows
with the memory of a program, so [memory.lyr](memory.lyr) asks for 15 MiB, the
most that C0 allows. That brings at least 75 billion instructions. An edit
takes about 610,000 of them in the next dialect and 430,000 in S0, so a session
ends after some 120,000 or 170,000 edits. The transport test's long ASCII
header costs about nine million instructions per request on macOS.
