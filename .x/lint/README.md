# Repository lint rules

See the [workspace protocol](../../lyren/lint/README.md) for the input and
output of the three rules. Use the packed driver from the repository root.

## Replay the standalone line rule

Some workspaces copy only [lines.lyr](lines.lyr). It reads every file in
one process. Allocating the archive name per path used to stop this stream
after 28,792 files. The long names exercise the reused path buffer.
Only the exact archive name is exempt.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
book=lyren/.x/book/language-design.html
printf -v breaks '\n%.0s' {1..666}
line_warning() {
  printf 'L7@667:1 File exceeds 666 physical lines\t'
  printf 'Split the file by responsibility. Blank lines and comments count.\n\0'
}
{
  printf 'x\0\0%.0s' {1..140000}
  for path in "${book}5" "$book" "${book%l}" "$book"; do
    printf '%s\0%sx\0' "$path" "$breaks"
  done
} | "$lyr" exec .x/lint/lines.lyr | cmp - <(
  printf '\0%.0s' {1..140000}
  line_warning
  printf '\0'
  line_warning
  printf '\0'
)
```

Reusing the path alone still leaves the message literals. Check every
warning and terminator in a second process using the same Bash variables.
The original rule completed 7,251 reports before stopping.

```bash
for i in {1..12000}; do
  printf 'x\0%sx\0' "$breaks"
done | "$lyr" exec .x/lint/lines.lyr | cmp - <(
  for i in {1..12000}; do line_warning; done
)
```

## Replay an empty file stream

The standalone rule used to allocate two suffix literals per path.
Send 140,000 empty files to one process, then a source and a Markdown
file to confirm it can still select both scanners.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
{
  printf 'x\0\0%.0s' {1..140000}
  printf 'a.lyr\0%89s\n\0a.md\0~~~lyren\n%89s\n~~~\n\0' x x
} | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  printf '\0%.0s' {1..140000}
  for line in 1 2; do
    printf 'L8@%d:89 Code exceeds 88 columns\t' "$line"
    printf 'Break the expression at an argument boundary.\n\0'
  done
)
```

## Replay one file with many findings

L8 shares its message across findings. Rebuilding the literals for each
line used to stop the rule after 13,596 complete reports. A single file
cannot be split into smaller batches. Check all 14,000 reports and the
terminator directly, before the workspace renderer limits the display.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
{
  printf 'app.lyr\0'
  printf -v row '%89s' x
  for i in {1..14000}; do printf '%s\n' "$row"; done
  printf '\0'
} | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  for i in {1..14000}; do
    printf 'L8@%d:89 Code exceeds 88 columns\t' "$i"
    printf 'Break the expression at an argument boundary.\n'
  done
  printf '\0'
)
```

## Replay long source prefixes

Check 100 files of 65,535 spaces, tabs or carriage returns. Scanning
each byte separately used to stop after 45 files for spaces and tabs,
and 70 for carriage returns. The last source starts with two bare CRs,
a CRLF and an LF. The first code byte then follows 88 columns of mixed
indentation. Check the line number, byte column and terminators in Bash.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
for byte in ' ' $'\t' $'\r'; do
  printf -v prefix "$byte%.0s" {1..65535}
  {
    for i in {1..100}; do printf 'x.lyr\0%s\0' "$prefix"; done
    printf 'after.lyr\0\r\r\r\n\n%87s\tx\0' ''
  } | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
    printf '\0%.0s' {1..100}
    printf 'L8@5:89 Code exceeds 88 columns\t'
    printf 'Break the expression at an argument boundary.\n\0'
  )
done
```

## Replay dense source lines

The [full scanner](core/width.lyr) can consume two code bytes when the
second fits and cannot change how the line is parsed. The next byte after
a pair can still start a comment or trigger a finding. Run this in Bash
to exercise both outcomes at column 89 after 375 files in one process.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v line 'let input := readonly_key item 800\n%.0s' {1..285}
{
  for i in {1..375}; do printf 'a.lyr\0%s\0' "$line"; done
  printf 'end.lyr\0%86sxy//ok\n%86sxy/\0' '' ''
} | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  printf '\0%.0s' {1..375}
  printf 'L8@2:89 Code exceeds 88 columns\t'
  printf 'Break the expression at an argument boundary.\n\0'
)
```

The second byte can also be punctuation or a one-column leading byte.
A quote or slash stays pending. Spaces and tabs may pair even beyond
the limit. The next code byte still reports at its own byte column.
This punctuation batch used to stop after 237 files. The last file
checks a comment and then a finding after a tab and a space.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v marks '(),+-.*%.0s' {1..11}
printf -v rows "$marks\n%.0s" {1..129}
{
  for i in {1..375}; do printf 'a.lyr\0%s\0' "$rows"; done
  printf 'end.lyr\0%86sx.//ok\r\n%86sx.\t x\0' '' ''
} | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  printf '\0%.0s' {1..375}
  printf 'L8@2:91 Code exceeds 88 columns\t'
  printf 'Break the expression at an argument boundary.\n\0'
)
```

## Replay long quoted lines

Inside a literal the [scanner](core/width.lyr) can consume two bytes
even past column 88. A backslash can escape the second byte or leave
the next byte escaped. A closing quote returns to code, where the next
byte can start a comment or trigger a finding. A raw backslash cannot
escape the closing quote. An ordinary interpolation can contain its own
quotes and braces. The scanner counts their width inside the outer string.

The previous native rule stopped after 298 complete files. This Bash
replay checks 375 files and a final comment and finding after a quote.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v quoted '"%77s"\n' {1..125}
{
  for i in {1..375}; do printf 'a.lyr\0%s\0' "$quoted"; done
  printf 'end.lyr\0"%86s"//ok\r\n"%86s"x\0' '' ''
} | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  printf '\0%.0s' {1..375}
  printf 'L8@2:89 Code exceeds 88 columns\t'
  printf 'Break the expression at an argument boundary.\n\0'
)
```

## Replay long comment batches

After a finding L8 still looks for a multiline opening run. Only the
matching width after indentation can resume code inside the same file
or Markdown block. After a comment the [scanner](core/width.lyr) skips
pairs of bytes. A second CR needs lookahead for CRLF. A file delimiter
in that position must leave the next path unread.

Run this in Bash. Each of the 1,000 files has 125 CRLF comments,
one overlong line ending in CR and a comment without a final newline.
Expect one finding and one terminator per file.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v comments '//%77s\r\n' {1..125}
for i in {1..1000}; do
  printf 'app.lyr\0%s%89s\r//last\0' "$comments" x
done | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  for i in {1..1000}; do
    printf 'L8@126:89 Code exceeds 88 columns\t'
    printf 'Break the expression at an argument boundary.\n\0'
  done
)
```

## Check non-closing marks in Markdown

A run of backticks or tildes can be code. A matching closing fence
ends the block before L8 checks the line. As in the [formatter](../../lyren/fmt/markdown.lyr),
spaces can follow the closing marks. If text follows those spaces,
[the rule test](../../tests/compiler/tooling/layout.lyr) checks that
the first code byte keeps its original column. The marks already
read while testing the fence count exactly as they do in a source file.
Report the first excess mark even before a comment or the end of a file.
A run starting after 89 spaces first reports at column 90.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v marks '~%.0s' {1..89}
printf -v close '`%.0s' {1..89}
{
  printf 'in.md\0```lyren\n%87s~~\n%s//ok\r\n' '' "$marks"
  printf '%89s~x\r%sx\n%s\n%s\n\0' '' "$marks" "$close" "$marks"
  printf 'other.md\0```sh\n%s\n%s\n\0' "$marks" "$close"
  printf 'last.md\0~~~lyren\n%87s~~\0' ''
} | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  for at in 2:89 3:89 4:90 5:89 end 2:89; do
    if test "$at" = end; then printf '\0\0'; continue; fi
    printf 'L8@%s Code exceeds 88 columns\t' "$at"
    printf 'Break the expression at an argument boundary.\n'
  done
  printf '\0'
)
```

## Replay long Markdown batches

The [width rule](code_width.lyr) must finish a batch in one process.
Allocating a variant for each space or each letter of a fence tag can
exhaust the arena even when no file has a finding. Run this in Bash to
check both paths and long runs of identical fence marks. Testing each
mark separately used to exhaust fuel after 58 files. Each invocation must
exit successfully and write exactly one zero byte per file.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v spaces '%79s\n' {1..125}
printf -v tags '~~~lyren\n~~~\n%.0s' {1..750}
printf -v limit '%65535s' ''
printf -v ticks '`%.0s' {1..65535}
printf -v tildes '~%.0s' {1..65535}
for text in "$spaces" "$tags" "$limit" "$ticks" "$tildes"; do
  for i in {1..100}; do
    printf 'notes.md\0%s\0' "$text"
  done | "$lyr" exec .x/lint/code_width.lyr | cmp - <(printf '\0%.0s' {1..100})
done
```

Prose needs the fence length but can skip indentation without tracking a
code column. Runs of LF advance the line number in prose and inside a
block. Check the first finding after 32,500 blank lines on each side of
an indented opening fence.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v blanks '\n%.0s' {1..32500}
for i in {1..100}; do
  printf 'notes.md\0%s  ~~~lyren\n%s%89s\n~~~\n\0' "$blanks" "$blanks" x
done | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  for i in {1..100}; do
    printf 'L8@65002:89 Code exceeds 88 columns\t'
    printf 'Break the expression at an argument boundary.\n\0'
  done
)
```

A repeated byte in indentation, a line ending or a fence is never the
host's end-of-stream value. The rule converts only the first different
byte at the end of a run. This batch used to stop after 131 files.
Check 200 delimiters and the warning from a final file ending at EOF
without its usual NUL.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v blanks '\n%.0s' {1..65535}
{
  for i in {1..200}; do printf 'x.md\0%s\0' "$blanks"; done
  printf 'last.md\0~~~lyren\n%87s~~' ''
} | "$lyr" exec .x/lint/code_width.lyr | cmp - <(
  printf '\0%.0s' {1..200}
  printf 'L8@2:89 Code exceeds 88 columns\t'
  printf 'Break the expression at an argument boundary.\n\0'
)
```

Foreign tags can reject the first byte. Allocating the literal
`lyren` at each opening still used to stop this case after 38 files.
Check all 39 terminators with 5,041 short blocks per file.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v blocks '~~~other\n~~~\n%.0s' {1..5041}
for i in {1..39}; do
  printf 'notes.md\0%s\0' "$blocks"
done | "$lyr" exec .x/lint/code_width.lyr | cmp - <(printf '\0%.0s' {1..39})
```

Both width and order stream decimal coordinates without allocating a
string per finding. Check the shared digit reader through the largest
`u32` with `"$lyr" exec --dialect full .x/lint/core/check_coordinates.lyr`.

Run width and padding transitions separately to fit the default checker budget.

```bash
"$lyr" exec --dialect full .x/lint/core/check_width.lyr
"$lyr" exec --dialect full .x/lint/core/check_padding.lyr
```

Run the [order rule](order.lyr) reader and row lifecycle cases separately
so both fit the default checker budget. The [multiline reader](core/literals.lyr)
keeps interpolation expressions visible in the [order fixture](../../tests/tooling/order.input).
Check delimiters and read limits with
`lyr exec --dialect full .x/lint/core/check_literals.lyr`.

```bash
"$lyr" exec --dialect full .x/lint/core/check_tokens.lyr
"$lyr" exec --dialect full .x/lint/core/check_rows.lyr
"$lyr" exec --dialect full .x/lint/core/check_edges.lyr
"$lyr" exec --dialect full .x/lint/core/check_paths.lyr
```

## Replay a backward chain beside a cycle

The [finding range](core/edges.lyr) keeps every pair for cycle detection
when the graph has both forward and backward calls. With only backward
calls the first caller in each row suffices. Closing the graph separately
for each helper used to exhaust the default budget after 111 findings in
this chain. Check all 175, then reuse the rows for a cycle alone and a
cycle with an outside caller. The first caller still owns the message.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
{
  printf 'chain.lyr\0let f0 := | a -> a\n'
  for i in {1..175}; do
    printf 'let f%d := | a -> f%d a\n' "$i" "$((i - 1))"
  done
  printf '\0'
  for tail in '' 'let h := | a -> f a'; do
    printf 'pair.lyr\0let f := | a -> g a\nlet g := | a -> f a\n%s\n\0' "$tail"
  done
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  for i in {1..175}; do
    printf 'L9@%d:1 Function above its first caller\t' "$i"
    printf 'Move it below f%d, which calls it first.\n' "$i"
  done
  printf '\0\0L9@1:1 Function above its first caller\t'
  printf 'Move it below g, which calls it first.\n\0'
)
```

Now put both chains and the cycle in **one** file. The smallest row
in any cycle must call forward. The largest must receive a forward
call. Only the middle group needs closure, using all calls, even the
one from the final row. The old rule stopped after 156 of 181 findings.
Carry the previous line number across both group boundaries.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
chain() {
  printf 'let f%d := | x -> x\n' "$1"
  for ((i = $1 + 1; i <= $1 + 90; i++)); do
    printf 'let f%d := | x -> f%d x\n' "$i" "$((i - 1))"
  done
}
warning() {
  printf 'L9@%d:1 Function above its first caller\t' "$1"
  printf 'Move it below %s, which calls it first.\n' "$2"
}
{
  printf 'mixed.lyr\0'
  chain 0
  printf 'let g := | x -> h x\nlet h := | x -> g x\n'
  chain 91
  printf 'let k := | x -> g x\n\0'
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  for i in {1..90}; do warning "$i" "f$i"; done
  warning 92 h
  for i in {92..181}; do warning "$((i + 2))" "f$i"; done
  printf '\0'
)
```

## Replay long caller labels

Check names of 79, 80 and 81 bytes, then split a two-byte character
at the cutoff. The first byte of β becomes one question mark before
the dots. The last file reuses the same rows with a short name.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v start 'a%.0s' {1..79}
{
  for name in "$start" "${start}x" "${start}xy" "${start}β" after; do
    printf 'a.lyr\0let f := | x -> x\nlet %s := | y -> f y\n\0' "$name"
  done
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  for label in "$start" "${start}x" "${start}x..." "${start}?..." after; do
    printf 'L9@1:1 Function above its first caller\t'
    printf 'Move it below %s, which calls it first.\n\0' "$label"
  done
)
```

Seventy helpers share one 80-byte caller name. Compute its visible end
once per finding. A separate decision for every byte used to stop this
batch in file 72. Compare all 5,180 findings and all 74 terminators in
Bash with the normal execution budget.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v caller 'm%.0s' {1..80}
printf -v helpers 'let f%d := | a -> a\n' {0..69}
printf -v calls ' f%d' {0..69}
order_answers() {
  for i in {1..74}; do
    for line in {1..70}; do
      printf 'L9@%d:1 Function above its first caller\t' "$line"
      printf 'Move it below %s, which calls it first.\n' "$caller"
    done
    printf '\0'
  done
}
for i in {1..74}; do
  printf 'lyren/document/file.lyr\0%s' "$helpers"
  printf 'let %s := | a ->%s a\n\0' "$caller" "$calls"
done | "$lyr" exec .x/lint/order.lyr | cmp - <(order_answers)
```

## Replay incomplete declarations

A declaration without an assignment, arrow or bang can see the same
signature as the next declaration. The [reader](core/tokens.lyr) reuses
the decision only between the end of the name and the start of that
token. Check both bounds. In a malformed scope the next name can end
**before** the previous one. Run the transition checks with
`lyr exec --dialect full .x/lint/core/check_heads.lyr`.

The first file below has 16,384 bare keywords in 65,535 bytes. Rescanning
the remaining text for each name exhausted the instruction budget before
its first answer. The second file ends in a type builder. The final file
uses the same name for a helper and must produce one finding.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
{
  printf 'bare.lyr\0'
  printf 'let\n%.0s' {1..16383}
  printf 'let\0builder.lyr\0'
  printf 'let a\n%.0s' {1..10000}
  printf 'let g := | x : type -> x\n\0'
  printf 'last.lyr\0let a := | x -> x\nlet use := | x -> a x\n\0'
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  printf '\0\0L9@1:1 Function above its first caller\t'
  printf 'Move it below use, which calls it first.\n\0'
)
```

The [order rule](order.lyr) reserves the last source byte for a NUL.
Only a complete, nonempty source reaches the declaration reader. The
built-in linter rejects larger files. Check the same finding at 65,535
bytes and at physical EOF, with an oversized and an empty file between.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v head 'let f := | x -> x\nlet m := f\n//'
printf -v row '%s%*s' "$head" "$((65535 - ${#head}))" ''
{
  printf 'fit.lyr\0%s\0' "$row"
  printf 'over.lyr\0%s!\0' "$row"
  printf 'empty.lyr\0\0'
  printf 'last.lyr\0%s' "$head"
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  for i in 1 2; do
    if test "$i" = 2; then printf '\0\0'; fi
    printf 'L9@1:1 Function above its first caller\t'
    printf 'Move it below m, which calls it first.\n\0'
  done
)
```

## Replay a dense declaration scan

Each input starts with 32,745 pairs of parentheses before the first
declaration. The order rule must find the helper on line two in all
seven 65,535-byte files under the normal instruction limit. Returning
to the adapter for every punctuation token used to stop this batch
after six files.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v prefix '()%.0s' {1..32745}
dense_answers() {
  for i in {1..7}; do
    printf 'L9@2:1 Function above its first caller\t'
    printf 'Move it below bar, which calls it first.\n\0'
  done
}
for i in {1..7}; do
  printf 'lyren/document/full.lyr\0%s\n' "$prefix"
  printf 'let foo := | x -> x\nlet bar := | x -> foo x\n\0'
done | "$lyr" exec .x/lint/order.lyr | cmp - <(dense_answers)
```

## Replay files with no private helpers

Only a helper can produce an L9 finding. Calls from tests can make a helper
public. No call makes an import, value or public function into a helper.
The [row reader](core/tokens.lyr) keeps the call table offset at zero until
the first helper, then advances it past every remaining declaration.

Run this in Bash to check that the [adapter](order.lyr) clears names even
when it skips linking. The last file reuses `f` as a private helper.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
printf -v imports 'let env.library.(a, b, c, d, e, f, g)\n%.0s' {1..250}
{
  for i in {1..80}; do
    printf 'imports.lyr\0%slet {pub} f := | x -> x\n\0' "$imports"
  done
  printf 'last.lyr\0let f := | x -> x\nlet env.demo.(a)\n'
  printf 'let m := | x -> f x\n\0'
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  printf '\0%.0s' {1..80}
  printf 'L9@1:1 Function above its first caller\t'
  printf 'Move it below m, which calls it first.\n\0'
)
```

## Replay a long import list

An import has no local function signature. Searching for an arrow or
assignment after each import used to scan the rest of the list repeatedly.
The ordinary and package cases below exhausted the instruction budget
before reaching the helper. All three must report just the helper on
line 1,801 and finish the file.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
for scope in '' '{package} ' '{pub} '; do
  {
    printf 'lyren/document/imports.lyr\0'
    printf "let ${scope}env.x%d\n" {1..1800}
    printf 'let foo := | x -> x\nlet bar := | x -> foo x\n\0'
  } | "$lyr" exec .x/lint/order.lyr | cmp - <(
    printf 'L9@1801:1 Function above its first caller\t'
    printf 'Move it below bar, which calls it first.\n\0'
  )
done
```

## Replay grouped path overrides

L9 indexes prefixes once per process. The [full path reader](core/paths.lyr)
selects candidates by bytes shared with the file name. It compares each
candidate in full and picks the matching record with the greatest offset.
A later entry still wins when it is shorter. Run
`lyr exec --dialect full .x/lint/core/check_policy.lyr` for collisions,
duplicate entries, empty prefixes and short buffers.

Alternate short names and nested exceptions across buckets. Check the
complete output for 12,000 files.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
for i in {1..2000}; do
  for name in coda/a.lyr lyren/.x/tests/build/a.lyr tests/compiler/program/a.lyr \
    x.lyr lyren/.x/tests/build/cases/a.lyr tests/compiler/program/replay.lyr; do
    printf '%s\0let f := | x -> x\nlet m := | x -> f x\n\0' "$name"
  done
done | "$lyr" exec .x/lint/order.lyr | cmp - <(
  for i in {1..6000}; do
    printf '\0L9@1:1 Function above its first caller\t'
    printf 'Move it below m, which calls it first.\n\0'
  done
)
```

Paths of six bytes or fewer only need the short prefixes. A scan of
all remaining prefixes stopped after 42,244 empty files named `x.lyr`.
The [full path reader](core/paths.lyr) now returns a policy group only
for a source path. Compare its selection with L8 and the generic suffix
reader in [check_paths](core/check_paths.lyr). Check the last decision
with a source that must report a finding after 100,000 empty files.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
{
  printf 'x.lyr\0\0aa.lyr\0\0%.0s' {1..50000}
  printf 'x.lyr\0let f := | x -> x\nlet m := | x -> f x\n\0'
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  printf '\0%.0s' {1..100000}
  printf 'L9@1:1 Function above its first caller\t'
  printf 'Move it below m, which calls it first.\n\0'
)
```

The old grouped lists exhausted the default fuel after 25,486 empty files
under this standard library path. Check 50,000 files and a final finding.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
{
  printf 'lyren/std/text/copy.lyr\0\0%.0s' {1..50000}
  printf 'tests/compiler/program/replay.lyr\0'
  printf 'let f := | x -> x\nlet m := | x -> f x\n\0'
} | "$lyr" exec .x/lint/order.lyr | cmp - <(
  printf '\0%.0s' {1..50000}
  printf 'L9@1:1 Function above its first caller\t'
  printf 'Move it below m, which calls it first.\n\0'
)
```

## Replay short paths before a source

The [order rule](order.lyr) must answer every path, including names shorter
than the extension. Subtracting four from their lengths used to stop the
rule before it reached the source. Expect five empty answers in Bash.
Only the last path has a more specific rule than its parent and must
report L9. The name `replax.lyr` has the same length and last byte as
`replay.lyr` but must keep the parent rule.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
dir=tests/compiler/program
for name in x ab abc "$dir/a.lyr" "$dir/replax.lyr" "$dir/replay.lyr"; do
  printf '%s\0let f := | x -> x\nlet m := | x -> f x\n\0' "$name"
done | "$lyr" exec .x/lint/order.lyr | cmp - <(
  printf '\0\0\0\0\0L9@1:1 Function above its first caller\t'
  printf 'Move it below m, which calls it first.\n\0'
)
```
