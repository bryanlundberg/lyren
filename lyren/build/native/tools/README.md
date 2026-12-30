# Native workspace tools on Linux x86-64

[toolchain.lyr](../../toolchain.lyr) selects the version and establishes
trust before activation. The driver takes the pins from the rows of the
evaluated root on every invocation. No binding survives the process. Only
the trusted driver may call these operations. Never expose them to a
workspace filter or compiled project.

## Assemble the driver

Use the current process binder. Check the first four bytes of each
process table for `LRP7` before linking. The binder is the concatenation
of [the ordered core sources](../../../bootstrap/c0/core/) and
`lyren/compiler/backends/native/process_entry.lyr`. That backend also has
[the sources of the linker](../../../compiler/backends/native/README.md#compact-linux-programs).

Each LRP7 process starts with the [record store](../records.lyr). It imports the
process files, which [join.sh](../../../../.x/join.sh) puts in front of it.

The driver starts with [memory.lyr](../../../cli/memory.lyr), whose header asks
for more [memory](../../../.x/spec/s0/README.md#memory) and must be the first
line of the unit. The [driver_inputs function](../../../../.x/workspace.lyr)
lists the full source order. The main groups after the record store are
relative to `lyren/build/`.

1. `native/environment.lyr`, `native/system.lyr`, `native/paths.lyr`
2. `native/tools/argv.lyr`, `native/tools/digest.lyr`, `native/tools/fields.lyr`,
   `native/tools/bridge.lyr`
3. `native/linux.lyr`, `native/workspace_host.lyr`
4. `tests/trace.lyr` for the fixture driver or `native/quiet.lyr` for packaging
5. `component.lyr`, `workspace_graph.lyr`, `module_lanes.lyr`, `budget.lyr`,
   `plans.lyr`, `optimize.lyr`, `workspace.lyr`, `single.lyr`,
   `cli/pool.lyr`, `lint_tasks.lyr`, `lint_groups.lyr`, `rules.lyr`
6. `packages.lyr`, `toolchain.lyr`, `cli/runtime.lyr`, `cli/editor.lyr`,
   `cli/unit.lyr`, `cli/spellings.lyr`, `cli/links.lyr`,
   `cli/named.lyr`, `cli/joined.lyr`, `cli/next.lyr`,
   `cli/proofs.lyr`, `cli/kept.lyr`, `cli/program.lyr`, `cli/lanes.lyr`, `cli/steps.lyr`,
   `cli/profile.lyr`, `syntax/reorder.lyr`, `syntax/names.lyr`, the lint, fmt, docs
   and fuzz command modules,
   `build/new.lyr`, `build/commands.lyr` and `cli/main.lyr`

Paths with `cli/` or `build/` and the command modules are relative to `lyren/`.
In group 6 insert `body_keys.lyr`, `shared_cache.lyr`, `http_cache.lyr`,
`cache_selection.lyr`, `test_results.lyr` and `receipts.lyr` in that order between
`packages.lyr` and `toolchain.lyr`.

Join the listing with [join.sh](../../../../.x/join.sh), which empties the lines
that hold only a comment, and bind it with the
[wide limits](../../../bootstrap/c0/core/README.md#units-with-more-tokens) of C0.
Diagnostics retain the same line numbers, but byte offsets refer to that
intermediate file.

The driver stores its directory and kernel-reported executable path at
scratch offsets 4 and 8. The bridge keeps the head of the child binding
list at offset 32784, between the transfer buffer and the image cache.
Three words behind it hold what the driver reads at most once: its current
directory, the place of the command word and LYREN_TEST_CASE. The roots and the
dialects of eight folders each come next, see [dialect.lyr](../../dialect.lyr), and
the image cache follows them. The last 2 KiB of the scratch keep the lengths of
[records](../records.lyr) for every program with a record file.
The CLI calls the workspace routines directly. Only requests that cross
the process boundary carry operation numbers. The driver keeps its own
path and the selected child bindings locally.

## Stage trusted siblings

The [workspace builder](../../../../.x/workspace.lyr) installs three siblings
alongside lyr, once per package after staging C0 and the filter lowerer.
`install_system` makes `lyr-sys` and `lyr-guard` in succession.
`process_unit` names the file with the source of `lyr-tools`, which `./x boot` sends
[through Coda](../../../../coda/lift/README.md#processes) and the tests to the
process linker.

For `lyr-sys`, compile the native backend's `linux_x64.lyr` followed by
`sys.lyr` with C0. Lower the result with the filter lowerer. Run that
generator with empty input and save its 771-byte stdout as mode 0700.
Repeat with [guard.lyr](guard.lyr) as the second source for the 963-byte
`lyr-guard`. This launcher is private to [WASI B0 dispatch](../../wasi_worker.md#runtime-limits).

For `lyr-tools`, use `tool_source` to combine the common prefix,
`lyren/std/text/utf8.lyr`, the generated checker binding, `argv.lyr`, `digest.lyr`,
`policy.lyr`, `query.lyr`, `output.lyr`, `command.lyr`,
`checker.lyr`, `http.lyr`, `store.lyr`, `module.lyr`, the driver's `native/paths.lyr`,
`select.lyr`, `project.lyr`, `lock.lyr` and `main.lyr` in order.

The builder hard-links `check` as `lyr-check` and embeds the final
executable's SHA-256 digest in `lyr-tools`. For an S0 check the driver
accepts a directory and executable owned by the caller or root, with no group
or other write bit. The helper then hashes the
executable and checks its exit status and streams. The checker runs
with an empty environment. A configuration or dependent check does not need
that executable. On Darwin the builder selects `darwin.lyr` in place
of `query.lyr`. Both the driver and helper use the host's checker hash
command for batches. The stdin reply width selects its labeled file option.
One generator, whose entry is `darwin_shim.lyr`, writes the
Mach-O shim from `darwin_sys.lyr`, the [guard](darwin_guard.lyr) on input
`g` and [the loader](../../native_darwin.md#programs-in-memory)
`lyr-run` from `darwin_run.lyr`.

On both hosts the guard takes the runtime and its arguments after its own
name. The driver supplies anonymous files for stdin, stdout, stderr and
the module (3), then two pipes. Closing 5 asks the parent for the time
left. The reply on 4 is 56 bytes in the host layout, little endian.
Two u64 file limits precede a zeroed 16-byte repeat interval, then
seconds and microseconds in separate eight-byte slots. Darwin uses just
the low four bytes of the latter field. The final eight bytes are zero or
the NUL-terminated leaf `stopped` under the directory on 6. Only the
module survives exec among these extra descriptors. An expired or stopped
assignment receives EOF. A short read or failed setup exits 127.

For a nonempty leaf the [guard](../../wasi_worker.md#interrupt-a-running-guest)
waits for its own runtime child. Success returns 0, SIGXFSZ returns 125 and
all other runtime failures return 1. The guard reserves 126 for a completed
interruption. A failed wait returns 127. Without a leaf, exec replaces the
guard and the driver sees the runtime status directly.

The driver never searches PATH for these siblings. Treat the complete
installation and its parent directories as trusted, just like the other
native filters. The selected store still requires owned, non-shared-writable
entries at every checked level. The metadata check and execution are
separate system calls. They assume a stable store during a command.

## Process contract

The driver passes NUL-separated fields to the helper. Queries take an
operation and one operand. Commands take an operation, working directory,
PATH override or empty field, resolved program name and exact argument
tail. The helper sends diagnostics to fd 3, keeping stdout and stderr
available to the target. The bridge sends helper failures directly to
the CLI diagnostic renderer for human or JSON output.

| Operation | Effect |
| --- | --- |
| 26 | Read LYREN_HOME, PATH, LYREN_TEST_CASE or LYREN_VERIFY_TEST_CACHE. |
| 27 | Check the packaged checker or its directory without following links. |
| 28 | Compare a canonical path with the actual driver. |
| 31 | List the usable releases of the tool store in byte order. |
| 12 | Run a declared task with inherited streams. |
| 24 | Supply binary stdin and collect stdout in anonymous files. |
| 25 | Run a custom linker as for 24, then check its x86-64 ELF stdout. |
| 30 | Forward the original CLI argument tail and working directory. |
| 36 | Run one explicit native suite path with empty stdin. |
| 37 | The same for the program of a file suite. |
| 43 | Verify the pinned checker, then validate its status and diagnostic. |
| 45 | Link PROGRAM.o for the active SDK between two Mach-O checks, then publish. |
| 47 | Print the active SDK path and the linker path that operation 45 uses. |
| 48 | Check an ordinary `.config.lyr` and compile its evaluation program. |
| 49 | Run `lyr new` or `lyr init` with inherited streams. |
| 50 | Resolve the root's tool pins, or list the store. |
| 51 | List, lock or verify the package inputs for `lyr pkg` and `--frozen`. |
| 52 | Hash binary stdin for a [shared B0 entry](../../shared_cache.md) with the bootstrap SHA-256 provider. Return 64 hex digits or no bytes on provider failure. |
| 53 | Given an origin, hash framed stdin locally. Return the blob digest and verified B0 on a hit, the action digest alone on a miss, or nothing if unavailable. |
| 54 | Given an origin and action digest, upload the B0 on stdin, then its index row. Return no bytes. |
| 55 | As for 53, with a candidate B0 prefixed to stdin. Only fetch the blob if the candidate fails its digest check. |
| 56 | As for 55, with an extra field before the local candidate for a previous hit in this build lane. The local candidate may be empty. |
| 57 | Given an origin and one to sixteen concatenated action digests on stdin, fetch [index rows](../../shared_cache.md#batch-reads) in one GET. |
| 58 | Given an origin and one blob digest on stdin, return the verified B0 or no bytes. |
| 59 | Given an origin and two to four concatenated blob digests, fetch their bodies with one client. Return only verified records. |
| 60 | Request [inline images](#inline-images) for two to four cold actions. Accept a rows-only response from an older server. |

Operation 55 consumes a little-endian u32 byte count and that many bytes
(1 byte to 16 MiB) before hashing the remainder exactly as
53 does. Only the index row of this action can name the expected digest.
Return the same copy that was checked. A miss never uploads the candidate.

Operation 56 uses the same length prefix for both fields. The first
contains the 64-byte blob digest followed by 1 to 16,384 bytes of B0.
A tag mismatch skips the first field. A match requires hashing the
copy again. If it fails, try the local file and then the blob store.
Both fields stay out of the action preimage and the HTTP requests.

The parent computes a batch of action keys with one invocation of the
[same provider](digest.lyr) as operation 52. It checks the lowercase digits
and the [exact descriptor name](../../shared_cache.md#batch-reads) on each row.
Operation 57 checks the spelling of every digest and the number and
size of rows. The driver matches them by action and rejects duplicates.
Operation 58 receives only a validated digest and checks it again before
building the URL. Neither operation can publish. An unavailable store
or invalid reply returns no bytes.

Operation 59 accepts complete lowercase digests. Each output record has
a little-endian u32 length followed by a 64-byte digest and 1 byte to
16 MiB of B0. The length includes the digest. Records can be missing
or out of order. The driver selects by digest. A failed client process
returns no records. Keep the client's status and size reports on stderr
so that an image can contain arbitrary bytes. Require one complete report
per key and consume the exact response size. Stage each slice in a private
file. For up to 8 MiB total, pass all descriptor names to one SHA-256
process and apply the [same row check](digest.lyr) as for action keys.
For larger groups start an independent stdin check for each file while
staging the next. In both cases require all provider results before
emitting any record. Compare each digest with its own key. A mismatch
omits only that image, even between two valid images.

The cutoff is a local measurement, separate from the 16 MiB per-file
protocol limit. Replay operation 59 with four distinct equal-size
bodies on macOS, alternating `2995cc689` and `7eae48d0f` for 13 pairs.
Use zero-filled files with different first bytes, request them in order
and compare every frame to the file and its independently computed key.

| Total | Median elapsed, parallel | One process | Faster with one process |
| --- | ---: | ---: | ---: |
| 4 MiB | 58 ms | 58 ms | 6/13 |
| 8 MiB | 107 ms | 103 ms | 6/13 |
| 16 MiB | 65 ms | 67 ms | 4/13 |
| 32 MiB | 93 ms | 101 ms | 1/13 |
| 64 MiB | 185 ms | 202 ms | 1/13 |

Host load varied across sizes. Compare within each row. In a separate
64 MiB trial, retaining concurrent checks above the cutoff took 162 ms
against 155 ms for `2995cc689` and won seven of 13 pairs. The
[boundary replay](../../tests/cache_batch.md#check-the-local-hash-provider)
counts launches at 8 MiB and one byte above it.

The [95-target workload](../../shared_cache.md#grouping-cold-image-checks)
still fits in 24 small groups. In 13 more pairs against `2995cc689`
with other local tests running, median client CPU moved from 3.443 to
3.389 s and elapsed time from 2.020 to 1.955 s. Eight restores were
faster. The slowest rose from 3.997 to 4.971 s. All images matched.

Operations 53–60 are [opt-in HTTP requests](../../shared_cache.md#http-store).
The [adapter](http.lyr) uses the host's `/usr/bin/curl` as a bootstrap
dependency, with an empty environment and no config file. The package
does not ship curl or its TLS libraries. The host operator maintains them.
Keep the adapter behind this boundary until the driver has a native HTTPS
client with equivalent limits. The helper only gives the image, its digest
and the action digest to the remote store.

For operation 26 a leading equals byte distinguishes an empty value from
an absent variable. Only ENOENT yields the missing kind for operation 27.
Operation 31 walks the store in one process. On Linux it orders each
directory by keeping a min-heap of offsets into the output of `find`.
Comparisons start after the shared directory prefix and treat LF as
the end of a name. Darwin uses the order from `find -s`.
The walk skips names with a
newline and entries that break the tool name or version rules, then
prints a tab-separated tool, version and executable for each release
whose directory, `bin` directory and executable pass the operation 27
checks. An inspection error stops the walk, and the driver prints none
of its rows. Operation 25 rereads stdout only after the linker exits
successfully. Operation 30 preserves the driver's exit code.
Operation 50 reads LYREN_HOME and the pin rows on stdin and checks each
pin as operation 31 checks a release. Mode 0 prints the pins for `lyr
toolchain show`. Modes 1 and 2 stop at the first missing or unusable
pin, and mode 2 prints the ID, executable and `bin` directory that the
driver binds. Mode 3 prints operation 31's rows for `lyr toolchain list`.
Operation 36 gives the test program LYREN_TEST_CASE on stdin, an empty stdin
without it, and the driver's own stdout, so its report streams as it runs. A
failure adds only the path and exit status on fd 3. Operation 37 says `Test failed.`
there for the exit status 1.
Operation 43 prints nothing for an accepted source and the checker's
`E<code>@<offset>` line without its LF for a rejection. Operation 45
takes the absolute PROGRAM path. It asks xcrun for the SDK path and
refuses one that is not absolute or holds a control byte. Before linking,
PROGRAM.o must be an arm64 Mach-O object. The linker runs with the
inherited environment. It is `/usr/bin/ld`, or the absolute path in
`LYREN_LD` when that is set and not empty. Afterwards PROGRAM.link must be an arm64
executable, and only then does a rename replace PROGRAM. Linux
helpers refuse it. Operation 47 prints the same checked SDK path, NUL and
the linker path. The driver keys a Darwin product by them, so another SDK
or linker relinks.

Operation 48 reads an ordinary configuration module on stdin and prefixes
the packaged `configure.lyr` prelude. It runs the sibling `configure` front
end on that unit with an empty environment and writes the B0 program that
this prints to stdout.
A rejection exits 1 with one `C` or `E` line, whose offset the helper moves
from the unit into the module. A location in the prelude becomes offset 0.
Any other failure reaches the driver on fd 3, and what the front end wrote to
stderr is its reason. The helper runs nothing from the module.

Operation 49 takes the driver's working directory and lyr's original
arguments, and it keeps the driver's stdin, stdout and stderr. Without a
name, `lyr new` asks for one and for the template on stderr and reads
each answer through LF on stdin, while `lyr --ai new` fails instead.
`lyr init` names the project after its directory. The sibling `scaffold`
filter rejects an invalid name before it writes a record. Before
creating anything the helper rejects an empty or duplicate file name, an
existing or inaccessible file and, for `lyr new`, an existing directory.
It then creates the directory and each file with `O_EXCL` and prints the
project directory. A failed write can leave earlier files of the same
invocation. Every failure reaches the driver on fd 3, naming the path
when there is one. An exit without a diagnostic is a helper failure,
not a result.

Operation 51 reads `1` or `0` for `--frozen`, the `lyr pkg` action, the
absolute workspace directory and the graph on stdin, separated by NUL.
It runs the sibling planner on `@packages`. `list` then prints the
graph, `lock` writes `lyr.lock` and prints its path, and `verify`
compares that file with a fresh lock without rewriting it. Under
`--frozen` the driver has already verified, so `lock` and `verify` do
nothing. Each input row stamps the file at its workspace path, as
[the lock format](../../packages.md#local-packages-and-frozen-builds)
describes. The whole lock is computed before the file is written. A
planner rejection, a missing input, a missing or stale lock and an
unknown action reach the driver on fd 3.

Only an explicitly requested, unbound bare task or adapter name searches
PATH. Relative components resolve in the requested directory. A permission
error is remembered while trying later candidates. An invalid executable
format stops the search immediately. The shim calls chdir and execve
directly. It marks the errno descriptor close-on-exec, so a real exit
127 remains distinguishable from a failed launch.

The host needs procfs, `sha256sum`, `readlink` and `find`, which come from the
[directories of the system](../README.md#programs-of-the-system) and run with empty
environments. Their options are those that GNU and BusyBox share. The process calls limit
each packed request to 32768 bytes including helper fields and NULs.
Large inventories must fit the S0 arena. Supervised delegation preserves
normal exit codes, mapping signals to 128 plus the signal number. Some
uncommon system errors use a generic diagnostic. There is no timeout,
output limit or process isolation.

See the [native test instructions](../../../../tests/compiler/tools/README.md)
for staging and the Linux acceptance criteria.

## Inline images

For a [batch read](../../shared_cache.md#batch-reads) of two to four actions
without a previous file, the driver can ask for bodies in the same GET.
It uses operation 60 only with an empty recent slot and at most 64 MiB in
the parent's record file. A single local candidate keeps the whole group
on the index-only path. This preserves the opportunity to skip a download.

Operation 60 adds `Lyren-Inline: 1` to the usual batch request. A server
may always send ordinary rows. A server supporting both representations
must vary responses on this header (`Vary: Lyren-Inline`). Send ordinary
rows on any miss, repeated digest or excess size. To inline all N hits,
return HTTP 200 and concatenate the following fields in order.

1. The four ASCII bytes `B0I1`.
2. N ordinary 128-byte action and blob rows, in any order.
3. N little-endian u32 body lengths in **row order**.
4. The N nonempty binary images in that order, up to 8 MiB in total.

The largest response is 8,389,140 bytes. The helper checks row syntax,
each length against the remaining bytes and exact exhaustion. It uses the
same private files and named provider checks as operation 59. A framing
or provider error yields no reply. An individual mismatch omits that
image. Neither failure starts a second download.

On the local pipe ordinary index rows occupy at most 128 × N bytes.
For an inline result the helper writes the length of the full index as
a little-endian u32, all index rows and zero or more operation 59 frames.
Even an empty set of verified images preserves the original claims.
The driver requires a unique row for the action before looking up its
verified image by digest. [`inline_safe`](../../../../tests/dependent/cache_inline.lyr)
proves this gives the same result as attaching the checked image or miss
to each row first, for any finite list projected onto one action and any
fixed lookup of verified frames. In the same model, `explain` gives the
unique blob and its checked image for a hit, or shows the lookup cannot
restore an image for a miss.

The [selection proof](../../../../tests/dependent/cache_selection.lyr)
starts with ordered pairs of action and digest labels and a separate list
of verified digest and image pairs. For any pending digest, `walk_safe`
equates stopping on the second claim with resolving the entire projection.
`lookup_safe` identifies the first matching frame or excludes every match.
`route_safe` connects both steps to the attached model. Equal labels in
each column must stand for equal bytes and vice versa.
Given the selected digest, the offered and received frames and the final
report and file, `certify_install` relates them to the same lookup. A hit
must install the selected image. A miss must install the clean build's
image. The status distinguishes them even when the files are identical.

The [handoff](../../../../tests/dependent/cache_handoff.lyr) gives each row
an action, a claim, a staged image and a provider item. It binds the
ordered descriptors and images observed after exec to those rows. It
also requires zero wait status, empty stderr and a complete parse.
The [launch proof](../../../../tests/dependent/cache_launch.lyr) derives
the same input views for any initial file table given fresh sources,
separate private descriptors and the recorded operations. It accounts
for releasing the sources and preserving the borrowed descriptor.

The [transfer proof](../../../../tests/dependent/cache_transfer.lyr) uses
the same closed handoff term as the launch proof. The native replay
checks the two units separately to fit the specializer's budget. The
[assignment proof](../../../../tests/dependent/cache_assignments.lyr)
checks the parser stores and final cursor. `certify_transfer` checks
the two operands of every comparison, even on a miss, and relates the
ordered rows to the parent's exact list of frames. Recursion returns
the last row first. A mismatch omits only its frame.

For any hash function agreeing with the provider on the staged images,
`certify_restore` derives the installed result using the recomputed
digests. The [native replay](../../tests/inline_selection.lyr) hashes
clean and damaged files separately and gives a digest its input's label
on that finite table. It checks this convention against the parsed
output. The [helper probe](../../tests/transfer_trace.lyr) compares the
files before capture with the [child's views](../../tests/descriptor_trace.lyr)
after exec. The child rewinds the files and execs the real provider.
The parent records the output cursors around each call to `checked_part`.
The extra exec and faithful observation are test assumptions. The
provider process itself remains trusted.

The [comparison proof](../../../../tests/dependent/cache_comparison.lyr)
models the four steps of `equal_words` on one 64-byte field. A zero
wrapping difference at each word implies equality of all the bytes.
Conversely, a valid field matches itself and equality preserves the match.
The [window proof](../../../../tests/dependent/cache_windows.lyr) covers
the address calculation. A resident record starts beyond both scratch
slots. For a file read, `window_at` uses byte 16 on the left or 16,400 on
the right. A second read confined to its slot preserves the first view.
Given faithful 64-byte views and bases with room in a u32, `window_word`
identifies the little-endian value at each group and word with its source.
`compare_sources` equates each wrapping difference with the difference
at the original addresses. `locate` places every byte in a word. Four
full steps leave zero bytes.
The [native replay](../../tests/cache_batch.md#compare-native-reads-with-the-proof)
checks the addresses and values in a separate process, exercises the
[parent selectors](../../cache_selection.lyr) directly and records the
[worker exchange](../../tests/delivery_trace.lyr) in a private driver.
Record allocation, primitive copies, hardware loads and faithful
observations remain assumptions of the proof.

The [index proof](../../../../tests/dependent/cache_index.lyr) starts
with complete 64-byte actions whose total length fits a u32. The wrapping
count guard admits exactly two through four actions. Ordinary replies with
at most that many rows and inline replies with a nonempty payload take
different length branches. The tag must match all four bytes of `B0I1`.
Its first byte cannot start a lowercase hexadecimal field.

For each byte, `digit_sound` and `digit_complete` equate the two unsigned
subtraction tests with the ASCII ranges for digits and lowercase a through f.
For an index of 128 bytes per row, `index_fields` gives two checked fields
per row and the alphabet of every byte. Conversely, `index_complete` splits
any such ASCII stream into checked fields that concatenate to the original
bytes. `no_partial_scan` rules out any length strictly between two
successive field boundaries.

The [read model](../../../../tests/dependent/cache_reads.lyr) represents
a record by the bytes before, in and after one field. Given an in-range
cursor, `cursor_step` shows that a full field advances by exactly 64
without passing the end. `field_copy` recovers that field and
`buffer_read` identifies every byte before the added NUL with the byte
at its original position. If the record including its four-byte length
fits a u32, `stored_read` makes the corresponding store offset exact.
These are logical offsets. The [trace](../../tests/inline_reads.lyr)
checks concrete calls to the native record operations. The model assumes
that copying a valid range preserves the bytes of that range.

The [framing model](../../../../tests/dependent/cache_frames.lyr) uses
the request count and index length. For up to four rows, `header_size`
computes the payload offset and `table_access` bounds the last byte of
each word. The two wrapping subtractions in `inline_images` pass exactly
when the payload has 1 through 8,388,608 bytes (`accepted` and `admissible`).
The word model follows the [S0 byte order](../../../.x/spec/s0/README.md).
`load_stored` recovers the number from its bytes and `recover` recovers the
four bytes from their number.

Each nonempty body has a first byte. For any finite sequence, `round_trip` recovers
them from their widths and concatenated bytes. Thus `decoded` determines
the only possible partition. A zero width, truncation or trailing data
rules out all such partitions. Provided the cursor starts in range and
the total fits a u32, `advance` and `in_bounds` show that the remaining
length check in `stage_part` keeps the next offset exact and in range.

The [emission model](../../../../tests/dependent/cache_emission.lyr) pairs
each nonempty body with a digest claim and a provider result. In the
[origin proof](../../../../tests/dependent/cache_origins.lyr),
`certify_group` checks that these bodies give the unique partition and
that the trace covers exactly those rows in reverse order. `unwind_safe`
relates each call to the original byte range, slot and digest field.
A frame contains the same digest on both sides and exactly those bytes.
An omission requires unequal digests. Both cases advance the cursor.
`native_row` states the corresponding u32 equations for a bounded row.
The [probe](../../tests/origin_trace.lyr) observes the provider result
after the slot load.

The [provider proof](../../../../tests/dependent/cache_provider.lyr)
starts at the ordered arguments to the shared hash command. Each slot
requires a checked 64-byte field followed by the exact suffix
` */dev/fd/<decimal>\n`. For any list of fields and descriptors,
`parse_sound` reconstructs the entire reply from successful reads.
`parse_complete` accepts that concatenation. This depends on the
remaining length check before each read and exact EOF after the last.
`provider_end` relates the final cursor of the
[assignments](../../../../tests/dependent/cache_assignments.lyr) to
the length of the accepted bytes. A rejected parser can already have
overwritten some slots. Only success lets `split_images` send the index
and `stage_part` read back the slots.

The [native probe](../../tests/provider_trace.lyr) records the actual
arguments, labels, reads and writes. The model assumes faithful slot
operations, a decimal renderer and a provider that hashes the file it
names.

The [staging proof](../../../../tests/dependent/cache_staging.lyr) models
a fresh rewound file per body and the destination overwritten by each
successful `dup2`. A source becomes the next destination. For any initial
file table and distinct names, `hash_inputs` reads every destination
from the final table and recovers the original bodies in argument order.
For any prefix, `cleanup` relates the reverse close trace to all sources
in opening order. It leaves the caller's destination open with its current
contents. The first duplication has already replaced its old contents.

The [staging replay](../../tests/cache_inline.md#inline-file-staging) observes
the parent immediately before hashing. The [child proof](../../../../tests/dependent/cache_exec.lyr)
models closing the diagnostic channel, the record file, the original
capture files and the last staging source. Earlier sources have become
inheritable destinations. For a nonempty group with fresh names disjoint
from the private files, `exec_inputs` preserves the ordered bodies across
those closes. `observed_gate` permits parsing exactly when the raw wait
status and stderr length are both zero.

The [child replay](../../tests/cache_inline.md#hash-inputs-after-exec) checks
the actual descriptors after exec, the capture results and cleanup.
The proof assumes the host implements duplication, close-on-exec and
file I/O as modeled. Cleanup on fatal process exit and the separate
`parallel_parts` path are outside the model.

The [pipeline proof](../../../../tests/dependent/cache_pipeline.lyr) uses one
ordered list of receipts for the inherited files, parser stores and emitted
frames. `certify_pipeline` checks the clean exit and final cursor. Given a
faithful provider for those bodies, each event has the original position,
claim and computed digest. Equal digests require the exact frame and unequal
digests require an omission. No extra event may follow the last row.

For each run [the replay](../../tests/inline_exec.lyr) reads the child file
(`.bin`), capture journal (`.capture`) and instrumented reply (`.out`).
It checks raw labels before assigning identities and compares the output
with the separate origin replay. The two middle files share one provider
observation. Removing the child views or history, adding stderr or changing
a slot offset, digest observation or payload byte must give E37. This checks
decoded observations. The byte decoder and hash implementation remain trusted.

The replay compares native replies byte for byte. The model does not
verify the S0 compiler, memory operations, transport or hash provider.

### Cold workspace replay

Repeat the [connection test](../../shared_cache.md#reusing-a-connection-for-cold-images)
against `06e34fbb8` on macOS with four jobs. Use the same CGI fixture
for both builds. For the inline run pass `"$HTTP_LYREN_INLINE"` after
`"$QUERY_STRING"` to `./rows`. Omit the second argument for the legacy
control. Use the installed tools without wrappers or packet capture.
Alternate order within 13 pairs for each server configuration. Compare
every restored B0 with a separate clean build, excluding server CPU.

| Server | GETs | Connections | Median elapsed | Max elapsed | Faster |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inline | 119 → 24 | 48 → 24 | 1.512 → 1.355 s | 2.140 → 1.504 s | 11/13 |
| Rows only | 119 → 119 | 48 → 48 | 1.724 → 1.719 s | 2.166 → 2.831 s | 5/13 |

All 95 images matched in every run. Inline responses added 476 bytes
to 16,120,800 bytes of content, four per request and four per image.
Median client CPU went from 2.738 to 2.656 s with inline responses and
3.098 to 3.149 s without them. The legacy control shows no consistent
gain. These measurements cover loopback HTTP only.
