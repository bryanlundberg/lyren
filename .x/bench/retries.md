# Count passes over a unit

Use this [#6847](https://github.com/ubugeeei-prod/lyren/issues/6847)
probe to tell why a [returned group](../../lyren/generate/turns.md#returned-groups)
needed another pass. The same `unsupported expression` can mean that the
next match needs a 33rd retry record or that a single group needs 41 words.

## Baseline

On 157bec02e6, macOS arm64, one generator process at a time, both requests
gave these counts. Each pass calls [lower_loaded](../../lyren/generate/taken.lyr)
once, including the last pass. Each retry is a line before that last pass.

| Input | Passes | Peak records | Result |
| --- | ---: | ---: | --- |
| RUN.UNIT.643 | 3 | 2 | tag, then width 9 |
| RUN.UNIT.644 | 2 | 1 | tag |
| RUN.UNIT.645 | 13 | 12 | six pairs of tag and width 10 |
| 17x3 | 1 | 0 | success without retry |
| 16x4 | 33 | 32 | sixteen pairs of tag and width 6 |
| 17x4 | 33 | 32 | retry-limit at 2920..2958 |
| 40 | 4 | 3 | tag, width 40, then early parts |
| 41 | 2 | 1 | product-limit at 338..516 |

[choices.lyr](choices.lyr) writes one unit per invocation. In `16x4`, 16
independent matches return races. One child captures four words on the
wider arm. In `40` and `41` the arms place their captures in alternating
positions, so the sum of the maxima matters. The other three inputs come
from [task_results.lyr](../../lyren/.x/tests/evaluation/units/task_results.lyr)
with explicit imports.

## Build a private generator

Run both blocks in the same Bash session from the repository root. The
first adds six words to the saved header in a copy of the boot unit.
It saves the request before `note_taken` consumes it and calls
[retries.lyr](retries.lyr) after the retry decision. The installed tools
and the programs they normally emit keep their original formats.

```bash
set -euo pipefail
./x boot
lyr=$(cat .work/boot-path)
b=$(dirname "$lyr")
t="$b/workspace-tools"
u=$(mktemp -d .work/retries.XXXXXXXX)
grep -Fqx 'let first_kept := 28' "$b/units/next_generate"
sed '
  /^let first_kept := 28$/s/28$/52/
  /^let run_again :/,/^  )$/ {
    /:= lower_loaded g b last;/a\
    let count := load_word g generate_taken_base;\
    let owner := load_word g (generate_taken_base + 4);\
    let name  := load_word g (generate_taken_base + 8);\
    let plain := draft_word g 0;
    /^    match again with$/i\
    let _ := retry_pass g b kept count owner name plain again;
  }
' "$b/units/next_generate" > "$u/probe.lyr"
grep -Fqx 'let first_kept := 52' "$u/probe.lyr"
test "$(grep -c ':= retry_pass ' "$u/probe.lyr")" = 1
cat .x/bench/retries.lyr >> "$u/probe.lyr"
"$b/bind" < "$u/probe.lyr" | "$b/link" > "$u/linked"
case $(uname -s) in
  Darwin)
    xcrun ld -arch arm64 -platform_version macos 13.0 13.0 \
      -syslibroot "$(xcrun --show-sdk-path)" -lSystem -o "$u/probe" "$u/linked" ;;
  Linux)
    mv "$u/linked" "$u/probe"
    chmod u+x "$u/probe" ;;
esac
"$lyr" build --dialect full .x/bench/choices.lyr --out "$u/make"
printf 'Probe directory %s\n' "$u"
```

## Replay and compare

The second block compares each exit status and every byte after removing
the trace. `V` allows drafts and `v` starts without them. Keep the two
expected failures separate from successes. When support changes, update
the corresponding controls below.

```bash
for name in 17x3 16x4 17x4 40 41; do
  "$u/make" "$name" > "$u/$name.lyr"
done
src=lyren/.x/tests/evaluation/units/task_results.lyr
for id in 643 644 645; do
  {
    echo 'let env.core.(bool.(false, true), effect.(log), num.(u32))'
    echo 'let env.core.task.(async, future, join, race)'
    sed -n "/id := \"RUN.UNIT.$id\"/,/^    \"\"\",/s/^    //p" "$src" | sed '$d'
  } > "$u/$id.lyr"
done

for name in 643 644 645 17x3 16x4 17x4 40 41; do
  (printf I; cat "$u/$name.lyr") | "$t/lsp_parse" > "$u/image"
  (printf C; cat "$u/image") | "$t/lsp_check" > "$u/check"
  (printf Z; cat "$u/check" "$u/image") | "$t/lsp_settle" | grep -qx accepted
  (printf E; cat "$u/check" "$u/image") | "$t/lsp_settle" > "$u/answers"
  "$t/next_collect" < "$u/image" > "$u/table"
  for mode in V v; do
    trace="$u/$name.$mode"
    (printf %s "$mode"; cat "$u/image" "$u/table" "$u/answers") > "$u/request"
    before=0
    after=0
    "$t/next_generate" < "$u/request" > "$u/plain" || before=$?
    "$u/probe" < "$u/request" > "$trace" || after=$?
    test "$before" = "$after"
    case "$name" in
      17x4|41) test "$after" = 1 ;;
      *) test "$after" = 0 ;;
    esac
    sed '/^retry /d' "$trace" | cmp "$u/plain" -
    printf '%s %s exit=%s ' "$name" "$mode" "$after"
    grep '^retry total ' "$trace"
  done
done

for mode in V v; do
  for name in 643 644 645 17x3 16x4 40; do
    grep -q '^retry pass=.* done$' "$u/$name.$mode"
  done
  grep -q '^retry total passes=1 peak=0 ' "$u/17x3.$mode"
  grep -q '^retry pass=.* retry-limit .*at=2920\.\.2958$' "$u/17x4.$mode"
  grep -q '^retry pass=.* product-limit words=41 at=338\.\.516$' "$u/41.$mode"
done
```

## Read a trace

In `$u/17x4.V`, the last two passes are

```text
retry pass=32 records=32 width=6 first=2686 at=2742..2787
retry pass=33 records=32 retry-limit first=2858 at=2920..2958
```

`first` is the start of the first arm. Group lines by this offset to
count retries per match. `tag` requests a tagged place and `width` gives
the new total in words. `at` is a half-open byte range in the input file,
using the longest node that starts at the reported offset. Other retries
record a closure move, a parts policy, a return to the home thread or a
restart without drafts. A terminal `stopped` leaves the reason to the
ordinary verdict.

For `16x4.V`, the 32 retries restored 1,957,888 table bytes and 39,424
mark bytes, cleared 40,433,920 bytes and discarded 185,464 draft bytes.
With `v` only the last figure changed, to zero. These are logical byte
counts. The initial snapshot is excluded. `peak` includes the count
before a fallback clears the retry table.

The totals use the lengths in the saved header, the ranges cleared by
`run_again`, [forget_drafts and gives_up_drafts](../../lyren/generate/drafts.lyr)
and [keep_home](../../lyren/generate/away.lyr), and the length of the kept
drafts before each reset. Check those ranges again when changing the reset
code. The probe walks syntax nodes to show spans, so time ordinary builds
separately.
