# Large eviction replies

These checks exercise the native eviction filter with cache listings
large enough to expose retained allocations. Use the same native filter
as the [budget fixture](budget.lyr). Send each request on standard input
to a fresh process and compare the complete binary reply and exit status.

## Single survivors and full eviction

The [row iterator](../capacity/entries.lyr) returns an index. Allocating
a record per entry left too little room for the last paths in this case.
Run [evict](../evict.lyr) with its declared memory and the following input.
End each line with LF.

1. Write `1`, a tab and `/w/`, then one empty line for the graph.
2. Write the 20,500 notes `linked/00000` through `linked/20499` in order,
   then one empty line.
3. Write one line per file in reverse order, from `1 /w/linked/20499`
   through `1 /w/linked/00000`.

Expect exit zero. Only the newest file fits. The first line is `20499`,
a tab and `20499`. Then come `1`, `linked/20499` and an empty line.
The 20,499 paths run from `/w/linked/20498` down to `/w/linked/00000`,
each followed by a zero byte. The complete reply has 328,012 bytes.
Check the exit status and every path even if the first line is right.

Repeat with 21,000 notes and files ending at `linked/20999`. Both counts
on the first line are now `20999`. The first path is `/w/linked/20998`
and the complete reply has 336,012 bytes. Copying each path before
printing it stopped partway through this reply. Only key offsets need
to wait for the last pass.

Use 22,000 notes and files ending at `linked/21999`. Expect
`21999` in both fields and 352,012 bytes in all. Copying file names for
table lookups left the reply incomplete. Each use note still has to find
its entry when the file name is a span of the listing.

Repeat with 23,500 notes and files. Both counts must be `23499` and
the retained note must be `linked/23499`. Expect 376,012 bytes. Keeping
a separate list of copied notes exhausted the filter before it could
print even the first line.

For 40,000 notes and files, add `1 /w/.config/use.log` before the file
listing, after its empty separator. The log stays and fills the budget.
Both counts are `40000`. Expect `1`, an empty line, then 40,000 paths
from `/w/linked/39999` down to `/w/linked/00000`, each with a zero byte.
The reply has 640,015 bytes. Ordering these entries exhausted the filter
even though none of them could fit.

Repeat the 40,000-file case without the log file. Expect both counts to
be `39999`, then `1`, `linked/39999`, an empty line and paths starting at
`/w/linked/39998`. The reply has 640,012 bytes. Ranking every pair of
runs exhausted the filter when only the last candidate could stay.

Now give that newest file 1,025 bytes. Even though an older file could
fit on its own, the filter must release all 40,000 entries in this case.
Expect 40,001 KiB released, a budget of one and no retained notes.

With budget zero, root `/w/`, empty graph and no notes, list the one-byte
files `1 /w/linked/000000` through `1 /w/linked/119999` in order. Expect
both counts to be 120,000, then zero, an empty line and every path in order.
Expect 2,040,017 bytes including each path's final zero byte.

## Ranking the whole set

To test [ranking](../capacity/weights.lyr), use the first
request above with a budget of 20,000 and 40,001 notes and files.
End the ascending notes at `linked/40000`. Start the descending file
listing at `1 /w/linked/40000`. Keep the empty graph and the empty
line after the notes. Omit the log file.

Expect exit zero and 580,035 bytes. The first line is `20001`, a tab
and `20001`. Next come `20000`, the notes `linked/20001` through
`linked/40000` in order and an empty line. The zero-terminated paths
run from `/w/linked/20000` down to `/w/linked/00000`.

Repeat with 26,000 notes and files and a budget of 13,000. Both first
line counts are `13000`. Keep the notes from `linked/13000` through
`linked/25999` and print paths from `/w/linked/12999` down to
`/w/linked/00000`. Expect 377,019 bytes.

Run both requests again with one more note, `stale`, immediately before
the empty line. Expect the same replies. The most recent candidate use
sets the end of the range, even with a long tail of obsolete notes.

To force a merge, insert one more obsolete note than there are files
immediately after the first use instead. Use a single `x` and LF for each
obsolete note. Expect the same replies. The two merges finish in opposite
halves. If the filter stops before the first line, check for a list
allocation in each merge pass.

### Latest uses with gaps

Use six digits throughout, from `linked/000000` through `linked/117999`,
and budget 59,000. Keep the files in reverse order. Each candidate now
has a distinct position among the final 118,000 uses. A comparison sort
ran out of fuel before printing the first line for this request.

Expect 1,829,019 bytes and exit zero. Both counts and the budget are
`59000`. Keep notes from `linked/059000` through `linked/117999`. After
the empty line, expect zero-terminated paths from `/w/linked/058999`
down to `/w/linked/000000`.

With 64,600 notes and files and budget 32,300, add the `stale` note as
above. Expect 1,001,319 bytes. All three numbers are `32300`. The first
kept note is `linked/032300` and the first path is `/w/linked/032299`.
Repeat with 64,601 copies of `x` and LF in place of the trailing
`stale`. The reply must still match.

Now use 100,000 notes and files and budget 50,000. Immediately after
each note, insert `x` and LF. The 3,500,012-byte request used to exhaust
the filter before its first line. Expect 1,550,019 bytes with all three
numbers equal to `50000`. Keep `linked/050000` through `linked/099999`
in order, then an empty line. Expect paths from `/w/linked/049999`
down to `/w/linked/000000`, each followed by a zero byte.

For N candidates, count back 2N positions from the most recent use of
any candidate. Each candidate in that range has a distinct last use.
The [ranking pass](../capacity/weights.lyr) can reuse the graph flags
after classification. It writes the row plus two to distinguish
a placement from either flag, then packs only those rows into the spare
half of the key column. A missing use or a gap too wide for the table
leaves the original candidates ready for the merge.

### A long workspace root

Repeat the trailing `stale` case with 57,500 files, budget 28,750 and
a root of slash, thirty copies of `v` and a final slash. Change the
header and file paths only. Keep the six-digit notes relative.

Expect exit zero and 1,725,019 bytes. All three numbers are `28750`.
Keep notes from `linked/028750` through `linked/057499`. The first path
after the empty line ends with `linked/028749`, the last with
`linked/000000`. Include the entire root and a trailing zero for each.
Scanning a matched root again to find LF in both listing passes used to
exhaust the filter after 1,160,553 bytes.

## Deep keys and repeated notes

The [path and note readers](../capacity/entries.lyr) return flat bounds
to the native filter. Repeated public sum payloads used to fill the
arena before the filter could print these replies. End each line with LF.

For deep keys, write `0`, a tab and `/w/`, then two empty lines. List
`1 /w/p/.suites/000000.key` through `1 /w/p/.suites/103999.key` in
ascending order. Expect exit zero and 2,496,017 bytes. The first line
contains `104000` twice with a tab between them. After `0` and an empty
line, expect the paths in reverse order, each followed by a zero byte.

For product notes, write `1`, a tab and `/w/`, then one empty line.
Write 84,000 copies of the line `//a:run`, `p`, `.b0` with tabs between
the fields. Write one empty line, then `1 /w/p/a/run.b0` and
`1 /w/p/a/run.b0.key` on separate lines. The incomplete graph protects
the product even over budget. Expect exit zero and exactly 21 bytes.
The first line contains two zeros separated by a tab. Next come `-`,
one copy of the note and an empty line.

Repeat with 250,000 copies of that note. Expect the same 21 bytes.
The [ranking pass](../capacity/weights.lyr) must count every position
but can look up a consecutive run of identical product notes just once.

Test two different products whose labels share a prefix. Use budget
`2`, root `/w/` and one graph row with `package`, a tab and `unused`.
After the empty line, write the original note twice and a third copy
with the suffix changed to `.b01`. End the notes with an empty line.
List one byte each for `/w/p/a/run.b0`, its key, `/w/p/a/run.b01` and
its key, in order. Expect one release of two KiB, budget two, only
the `.b01` note, an empty line and the zero-terminated paths of the
`.b0` product and its key.

Insert another original note after the `.b01` note. Now the `.b0`
note must stay and the `.b01` product and key must go. Change any
note ending to CR LF and expect the same LF output.

## Ignored graph rows

Write `1`, a tab and `/w/`. Write 1,025,000 lines containing `x`,
a tab and `a`. Finish with two empty lines and `1 /w/linked/test`.
End every line with LF. Expect exit zero and seven bytes. The first
line contains two zeros separated by a tab. Next come `1` and an
empty line. Copying names of ignored rows exhausted the filter.

Check the [graph reader](../capacity/weights.lyr) at a package boundary.
Use the same header and replace the graph by one line containing
`package`. After the empty lines, list one byte each for
`/w/p/app/run.b0` and `/w/p/app/run.b0.key`. Expect zero releases,
zero KiB, `-` and an empty line. Add a tab after `package` and repeat.
Now expect one release of two KiB, budget one, an empty line and the
product and key paths, each followed by a zero byte. With `packageX`
and a tab, expect the original reply. CR LF endings on the graph rows
must give the same answers as LF.

Repeat with budget two and these graph rows in order. Separate fields
with tabs. Before each of the last three rows, insert 250,000 copies
of the ignored row `x`, a tab and `a` with LF.

1. `profile`, `p`, `b0`
2. `package`, `app`
3. `suite`, `run`
4. `package` without a tab

Keep the empty lines and the first two files. Append one byte each for
`/w/p/old/z.b0` and its key. The final bare package must preserve the
scope established by the earlier tabbed package. Expect one release of
two KiB, budget two, an empty line and only the old product and key in
that order, each followed by a zero byte. Expect 39 bytes in all.
Change the second tag to `packageX`. The answer must now be two zeros
separated by a tab, then `-` and an empty line, seven bytes in all.

## Products across profiles

Use budget two and root `/w/`. Begin the graph with `workspace`. Add
six `profile` rows with these pairs of names and backends, in order.
Separate all fields with tabs and end every row with LF.

| Name | Backend |
| --- | --- |
| dev | b0 |
| release | x64_linux |
| wasm1 | wasm1 |
| wasip1 | wasip1 |
| wasip2 | wasip2 |
| wasip3 | wasip3 |

Add a `package` row for `app` and 60,000 `binary` rows with names
`x00000` through `x59999`. The third field of each binary row is its
name followed by `.lyr`. After two empty lines, list one byte each for
`/w/dev/app/x59999.b0`, its key, `/w/dev/app/y.b0` and its key in order.

Expect one release of two KiB, budget two and an empty line. Only
`/w/dev/app/y.b0` and `/w/dev/app/y.b0.key` follow, each terminated by
a zero byte. The 1,500,247-byte request must give exactly 43 bytes.
Constructing a list for every profile and target used to exhaust the
filter before it reached the last binary.

Repeat with 40,000 `suite` rows ending at `x39999` and update the
listed product and key accordingly. Expect the same answer. Change
`suite` to `library` and all four `.b0` suffixes to `.b0lib`. Only the
dev profile produces libraries. The reply now has 49 bytes.

Repeat the six-profile binary case with 100,000 targets ending at
`x99999`. Keep the last target and its key and expect the same 43 bytes
for `y`. Building a path for every pair of profile and target could exhaust
the filter before the last binary even at 80,000 targets.

For a long prefix use the first two profiles above, then `wasip0` through
`wasip13`, each with backend `wasip1`. Replace `app` throughout with 96
copies of `a`. Use 25,000 binaries and list the product of `x24999`, its
key, the product of `y` and its key as above. Expect only the latter two
paths, 229 bytes in all. Hashing the package again at every target could
exhaust the instruction budget. Each profile can reuse its prefix only
within one package row. The [budget suite](budget.lyr) repeats the same
target name in successive packages to check that boundary.

## Alternating notes

Use the [two products with a shared prefix](#deep-keys-and-repeated-notes)
with budget two and the same four files. Replace the notes with 125,000
pairs of the following lines. Use tabs between fields and LF after
each line.

1. `//a:run`, `p`, `.b0`
2. `//a:run`, `p`, `.b01`

No two consecutive notes are equal. The 3,625,097-byte request must
return 54 bytes. Expect one release of two KiB, budget two, the second
note, an empty line, then the paths of the first product and its key,
each terminated by a zero byte. Copying each field and building a list
of path parts exhausted the filter before the last note.

Append the first note once more. The first product must now stay and
the second one must go. Expect a 55-byte reply. Neither lookup may
change the spelling of the retained note.

### Alternating nested packages

Write budget two and root `/w/`, then a `package` row for `other` and
an empty line. Use 7,700 pairs of the notes above, replacing the package
`a` with 120 copies of `a/` followed by `b`. After an empty line, list one
byte each for the first product, its key, the second product and its key.
The first product is `/w/p/`, then 120 copies of `a+`, then `b/run.b0`.
The second adds `1` at the end. A key appends `.key` to a product.
Use tabs between fields and LF after every line.

Run with and without the final LF of the listing. Both inputs must give
the same 774 bytes and exit zero. Expect one release of two KiB, budget
two, the second note with its original slashes, an empty line, then the
first product and its key, each with a zero byte at the end. Without the
final LF, copying the package and building a path per note exhausted the
filter on this 3,920,355-byte request.

## Configuration rows and lint stamps

Use budget zero, root `/w/` and two empty lines for the graph and notes.
List one byte each for `/w/.config/000000` through `/w/.config/119999`
in ascending order. Expect exit zero, 120,000 entries and 120,000 KiB
released, budget zero, an empty line and the same paths in order, each
followed by a zero byte. Check all 2,160,017 bytes. Copying the special
names for each row could stop output partway through the listing.

Repeat with `/w/lint.000000.key` through `/w/lint.119999.key`. The
counts stay the same. These are keys, so the paths must appear in
reverse order. Expect 2,280,017 bytes in all.

As a control, list only `1025 /w/.config/use.log`. Even at budget
zero the log must stay. Expect two zeros separated by a tab, then
`-` and an empty line. Append an `s` to the name and repeat. Now
expect one release of two KiB, budget zero, an empty line and
`/w/.config/use.logs` followed by a zero byte.

## File owners in both passes

Repeat the configuration and lint checks above with 130,000 files.
The last number is `129999`. Expect 2,340,017 bytes for configuration
rows in listing order and 2,470,017 bytes for lint keys in reverse order.
For the same number of one-byte files `/w/linked/000000` through
`/w/linked/129999`, expect 2,210,017 bytes in listing order. Copying
the linked prefix for every lookup could leave all three replies
incomplete. With 150,000 linked files expect 2,550,017 bytes.

For a small control, use budget zero, root `/w/`, a `package` row for
`other` and no notes. List one byte each for `/w/linked/x.key`,
`/w/linked/x.o` and `/w/linked/x`. Expect one release of three KiB,
budget zero and an empty line. The paths must end with a zero byte
each, in object, product and key order. Change `linked` to `linkedX`
for all three files. Now expect no releases and no paths.

## Repeated path notes

Use budget one, root `/w/` and an empty graph. Write `linked/000000`,
2,000,000 copies of `x` and `linked/000000` again, each on its own
line. Add an empty line and `1 /w/linked/000000`. Use LF throughout.
The 4,000,055-byte request must return 21 bytes. Expect no releases,
budget one, one copy of `linked/000000` and an empty line. Looking up
every stale note could stop the reply after the budget.

Repeat with 100,000 copies each of `linked/a`, `linked/b` and
`linked/aa`, in that order, as the complete notes. Append one more
`linked/a`. List one byte each for `/w/linked/a`, `/w/linked/aa` and
`/w/linked/b` in that order. Expect two releases of two KiB in all,
budget one, `linked/a`, an empty line and the last two paths in listing
order with a zero byte after each. Change the final note to `linked/aa`.
It must now stay and the first and third paths must go. Repeat with
CR LF on the three runs of notes, keeping LF on the appended note.

## Long use log with a large listing

Use budget one, root `/w/` and an empty graph. Write `linked/139999`,
480,000 copies of `x` and `linked/139999` once more, on separate lines.
After an empty line, list one byte each for `/w/linked/000000` through
`/w/linked/139999` in ascending order. Use LF throughout.

The 3,620,036-byte request must return exactly 2,380,014 bytes.
Expect 139,999 entries and 139,999 KiB released, budget one, the
single retained note `linked/139999` and an empty line. The paths
run from `/w/linked/000000` through `/w/linked/139998` in order,
each followed by a zero byte. Copying the request and allocating
separate marks exhausted the filter after the first 16 bytes. Repeat
with 500,000 stale notes. The reply must stay byte for byte the same.

## Reading the filled prefix

With budget zero, root `/w/`, empty graph and no notes, list one byte each
for `/w/linked/000000` through `/w/linked/199999` in order. Use LF after
every row. Expect exit zero, 200,000 entries and 200,000 KiB released,
budget zero, an empty line and the paths in listing order, each with a
zero byte after it. The 3,800,008-byte request gives 3,400,017 bytes.
Copying the request left too little room for the table at 160,000 files.

Omit just the last LF and expect the same reply for 3,800,007 bytes.
The section and table scans stop at the number of bytes read. When
space remains, [the filter](../evict.lyr) writes LF just beyond that
prefix to stop the last field and path scans. The extra byte cannot
complete a section or add a file. A full region already ends at the
right byte. With a final CR and space left over, the filter still copies
the exact request so an unterminated note cannot acquire a CR LF ending.

Check the region boundary with a single file. After the empty graph
and log, write a row of `z` bytes, LF and `1 /w/linked/a`. Vary the
padding to reach 4,194,303, 4,194,304 and 4,194,305 bytes in all.
Repeat with a final LF or CR, adjusting the padding to keep the same
lengths. At the two smaller sizes expect the one-file answer below,
including CR in the path only when present. One byte over the limit
must give exit zero with no output.

For both endings, repeat with just `1 /w/linked/a` and a budget of zero.
Expect one release of one KiB, budget zero, an empty line and the path
`/w/linked/a` followed by a zero byte. With just `1` as the last row expect
no releases or paths. Removing the empty graph separator from a request
that ends after its header must still give exit one and no output.

Also check [rebuilds after edits](README.md#rebuild-the-eviction-filter-after-edits).
The old filter could build and reuse its image but fail the first edit
without a diagnostic. The fixed buffer operations in
[std.doc.buffer](../../std/doc/buffer.lyr) keep the text search and
repetition modules out of the joined unit. A missing field now needs an
explicit empty range before the copy.

## Exact fit with no log

Use budget 50,000, root `/ab/`, an empty graph and an empty log.
List `1 /ab/linked/000000` through `1 /ab/linked/049999` in order.
End each line with LF. The 1,000,013-byte request must return precisely
`0\t0\n50000\n\n`. No note marks or second listing pass are needed.

Add just `linked/049999` to the log and repeat. Expect the same counts
and budget followed by this note and an empty line. With budget zero,
both inputs must release 50,000 entries and 50,000 KiB. Expect zero as
the budget, an empty line and all 50,000 paths in listing order, each
followed by a zero byte. Repeat without the final LF in the listing.

To compare cost, alternate the two native filters over six pairs per
budget with the empty log. Measure child user plus system CPU time
and check each complete reply and exit status before comparing medians.

A listing that fits even when charging foreign files needs no classification.
With no notes and a positive budget, [rows](../capacity/rows.lyr) counts
the KiB while sizing the index, skipping the total line of `wc`. If the listing
fits, graph lookups need just one empty row. Otherwise, count the rest of the
lines and leave two slots per line plus one free slot for the whole listing.
The [three-file check](budget.lyr) needs the slots for the first two files
even when the third file alone exceeds the budget.

Change the final file alone from one byte to 1,025 bytes. At budget 50,000
the filter must release that file and two KiB. With notes, check that only
the latest use of each present file returns, even when no entries go.

For the two-row [regression](budget.lyr), omit the final LF. The second file
at 1,024 bytes just fits. Adding one byte must release only that file.
