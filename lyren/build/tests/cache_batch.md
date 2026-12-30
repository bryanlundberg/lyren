# Replay batch reads on macOS

Use the [same private host and setup](README.md#replay-an-http-cache-on-macos) after `./x boot`, running from the checkout root with port 18764 free (other local processes can write to the store). This replay enables the read-only CGI [fixture](cache_rows.lyr) outside the writable document root, serving only the [batch route](../shared_cache.md#batch-reads) in reverse order. The three consumers have distinct keys, and two share the same image.

```bash
(
  set -eo pipefail; cd -P .
  lyr=$(cat .work/boot-path); work=$(dirname "$lyr")
  sdk=$(xcrun --sdk macosx --show-sdk-path); url=http://127.0.0.1:18764
  dir=$(mktemp -d "$PWD/.work/batches.XXXXXXXX"); store=$dir/objects/lyren-b0-v1
  mkdir -p "$store/ac" "$store/cas" "$dir/cgi"
  cp -R lyren/build/tests/packages "$dir/orig"
  cp -R lyren/build/tests/writes/. "$dir/orig/app/"
  bash .x/join.sh lyren/build/native/records.lyr lyren/build/tests/cache_rows.lyr |
    "$work/bind" | "$work/link" >"$dir/rows.o"
  ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$dir/cgi/rows" "$dir/rows.o"
  printf '%s\n' '#!/bin/sh' 'exec ./rows "$QUERY_STRING"' >"$dir/cgi/batch"
  chmod 700 "$dir/cgi/batch"
  /usr/sbin/httpd -D CACHE_BATCH -X -d "$dir" -f "$PWD/lyren/build/tests/cache_httpd.conf" &
  pid=$!; trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..100}; do kill -0 "$pid"; [ ! -s "$dir/httpd.pid" ] || break; sleep 0.05; done
  test "$(cat "$dir/httpd.pid")" = "$pid"
  cd "$dir"; cp -R orig clean; cp -R orig writer
  (cd clean && "$lyr" build --jobs 3)
  (cd writer && "$lyr" --write-shared-cache "$url" build --jobs 1)
  awk '$1=="GET" && /\/ac\// {print $2}' requests.log | cut -d/ -f4 >keys
  first=$store/ac/$(sed -n 1p keys); second=$store/ac/$(sed -n 2p keys); third=$store/ac/$(sed -n 3p keys)
  blob=$(tail -c64 "$first")
  test "$(tail -c64 "$second")" = "$blob" && test "$(tail -c64 "$third")" != "$blob"

  # Transport limit (16 keys max, independent of worker count).
  tools=$work/workspace-tools/lyr-tools
  for i in {1..16}; do head -c64 "$first"; done >sixteen
  "$tools" 57 "$url" 3>&2 <sixteen >reply && test "$(wc -c <reply)" -eq 2048
  before=$(wc -l <requests.log); head -c64 "$first" >>sixteen
  "$tools" 57 "$url" 3>&2 <sixteen >reply && test ! -s reply && test "$(wc -l <requests.log)" -eq "$before"

  check_batch() {
    local client=$1 expected=$2 count=$3 jobs=${4:-3} before t
    [ -d "$client" ] || cp -R orig "$client"
    before=$(wc -l <requests.log)
    (cd "$client" && "$lyr" --batch-shared-cache "$url" build --jobs "$jobs" 2>../result)
    tail -n "+$((before + 1))" requests.log >seen
    test "$(awk '{print $1}' result | paste -sd, -)" = "$expected"
    test "$(wc -l <seen)" -eq "$count" && test "$(awk '$1!="GET"{n++} END{print n+0}' seen)" -eq 0
    for t in direct through other; do cmp "clean/.work/dev/app/$t.b0" "$client/.work/dev/app/$t.b0"; done
  }

  check_batch cold Restored,Restored,Restored 3
  test "$(grep -c '/batch 200 384' seen)" = 1 && test "$(grep -c "/cas/$blob " seen)" = 1
  check_batch cold Reused,Reused,Reused 0

  # Slow wrapper for concurrency/coalescing checks (ops 52 and 58).
  cp -R orig held && mkdir -p held/.work/dev/app && cp clean/.work/dev/app/other.b0 held/.work/dev/app/
  cp -R "$work/workspace-tools" slow && mv slow/lyr-tools slow/real && cp clean/.work/dev/app/other.b0 slow/hold
  cat >slow/lyr-tools <<'SH'
#!/bin/sh
set -eu; here=${0%/*}
if [ "$1" = 52 ] || [ "$1" = 58 ]; then
  input="$here/input.$$"; /bin/cat >"$input"
  if /usr/bin/cmp -s "$input" "$here/hold"; then
    app="$here/../held/.work/dev/app"
    for i in $(/usr/bin/seq 1 100); do
      if [ "$1" = 52 ] && [ -s "$app/direct.b0" ] && [ -s "$app/through.b0" ]; then echo ready >"$here/checked"; break; fi
      if [ "$1" = 58 ] && [ -f "$here/pause" ]; then /bin/sleep 0.45; echo ready >"$here/paused"; break; fi
      if [ "$1" = 58 ] && [ -s "$here/../tail/.work/dev/app/other.b0" ]; then echo ready >"$here/downloaded"; break; fi
      /bin/sleep 0.02
    done
  fi
  exec "$here/real" "$@" <"$input"
fi
exec "$here/real" "$@"
SH
  chmod 700 slow/lyr-tools; lyr=$dir/slow/lyr
  check_batch held Restored,Restored,Restored 2
  test "$(grep -c "/cas/$blob " seen)" = 1 && test -s slow/checked

  # Two jobs: index miss frees a lane for the 3rd key; hold 2nd download until 3rd restores.
  mv "$first" held-row; printf %s "$blob" >slow/hold
  check_batch tail Built,Restored,Restored 4 2
  test -s slow/downloaded && test "$(grep -c '/batch 200 128' seen)" = 1 && test "$(grep -c '/ac/' seen)" = 1
  mv held-row "$first"

  # Four targets, two jobs: keep last two keys batched so common blob downloads once.
  cp -R orig four && cp four/app/other.lyr four/app/another.lyr
  sed '/^let {pub} project/,$d' orig/app/.config.lyr >four/app/.config.lyr
  printf 'let another := binary (name := "another", deps := [facade])\n\nlet {pub} project := package (targets := [direct, through, other, another])\n' >>four/app/.config.lyr
  cp -R four publish; before=$(wc -l <requests.log)
  (cd publish && "$work/lyr" --write-shared-cache "$url" build --jobs 1)
  tail -n "+$((before + 1))" requests.log | awk '$1=="GET" && /\/ac\// {print $2}' | cut -d/ -f4 >four-keys
  row=$store/ac/$(sed -n 1p four-keys); mv "$row" held-row
  tail -c64 "$store/ac/$(sed -n 2p four-keys)" >slow/hold; touch slow/pause
  check_batch four Built,Restored,Restored,Restored 4 2
  test -s slow/paused && test "$(grep -c '/batch 200' seen)" = 2
  cmp clean/.work/dev/app/other.b0 four/.work/dev/app/another.b0
  mv held-row "$row"; lyr=$work/lyr

  # Local match exits early while remaining requester still receives its copy; fault cases.
  cp -R orig local && mkdir -p local/.work/dev/app && cp clean/.work/dev/app/through.b0 local/.work/dev/app/
  check_batch local Restored,Restored,Restored 3 && test "$(grep -c "/cas/$blob " seen)" = 1
  cp "$second" original; cp "$first" "$second"
  check_batch duplicate Built,Built,Restored 2
  cp original "$second"; printf '%0128d' 0 | tr 0 X >"$second"
  check_batch malformed Built,Built,Built 1
  cp original "$second"; mv "$first" missing
  check_batch partial Built,Restored,Restored 3
  mv missing "$first"; cp "$store/cas/$blob" valid; printf broken >"$store/cas/$blob"
  check_batch corrupt Built,Built,Restored 3
  cp valid "$store/cas/$blob"

  # Two changed actions reuse existing bytes for new rows.
  for t in through direct; do printf '\n// another key\n' >>"cold/app/$t.lyr"; done
  cp -R orig next && cp cold/app/*.lyr next/app/
  (cd next && "$lyr" --write-shared-cache "$url" build --jobs 1)
  check_batch cold Restored,Restored,Reused 1 && grep '/batch 200 256' seen

  # Failed build ends and preserves first compiler diagnostic.
  cp -R orig failing && printf '\nlet broken := bad_name\n' >>failing/app/through.lyr && cp -R failing isolated
  for client in isolated failing; do
    flags=(); [ "$client" = failing ] && flags=(--batch-shared-cache "$url")
    if (cd "$client" && "$lyr" "${flags[@]}" build --jobs 3 2>../"$client.log"); then exit 1; else test "$?" -eq 1; fi
    grep 'error\[' "$client.log" >"$client.err"
  done
  cmp failing.err isolated.err

  # Distinct images: connection reuse (field 5 = 0,1,2), local candidate, misplaced/missing blobs, op 59 cap.
  sed -i '' 's/write (answer 0)/write (answer 0 + 1)/' orig/app/through.lyr
  cp orig/app/through.lyr clean/app/ && (cd clean && "$lyr" build --jobs 3)
  cp -R orig distinct && (cd distinct && "$lyr" --write-shared-cache "$url" build --jobs 1)
  check_batch stream Restored,Restored,Restored 4
  test "$(tail -3 connections.log | awk '/\/cas\// {print $5}' | paste -sd, -)" = 0,1,2
  cp -R orig candidate && mkdir -p candidate/.work/dev/app && cp clean/.work/dev/app/direct.b0 candidate/.work/dev/app/
  check_batch candidate Restored,Restored,Restored 3 && test "$(grep -c "/cas/$blob " seen)" = 0
  last=$store/cas/$(tail -c64 "$third"); cp "$last" saved; cp "$store/cas/$blob" "$last"
  check_batch misplaced Restored,Restored,Built 4
  mv "$last" away; check_batch interrupted Built,Built,Built 4
  mv saved "$last"; check_batch stream Reused,Reused,Reused 0
  before=$(wc -l <requests.log); head -c320 sixteen >five
  "$tools" 59 "$url" 3>&2 <five >reply && test ! -s reply && test "$(wc -l <requests.log)" -eq "$before"

  # Inline replies (rows reversed): packed, warm, local candidate, damaged, ambiguous, malformed framing.
  printf '%s\n' '#!/bin/sh' './rows "$QUERY_STRING" "$HTTP_LYREN_INLINE" | /usr/bin/tee packet' >cgi/batch
  check_batch packed Restored,Restored,Restored 1 && grep '/batch 200 ' seen
  check_batch packed Reused,Reused,Reused 0
  cp -R orig previous && mkdir -p previous/.work/dev/app && cp clean/.work/dev/app/direct.b0 previous/.work/dev/app/
  check_batch previous Restored,Restored,Restored 3 && test "$(grep -c "/cas/$blob " seen)" = 0
  cp "$store/cas/$blob" "$last"; check_batch damaged Restored,Restored,Built 1
  bytes=$(awk '{print $4}' seen); tail -c "$bytes" cgi/packet >original
  printf '%s\n' '#!/bin/sh' 'printf "Content-Type: application/octet-stream\r\n\r\n"' 'exec /bin/cat packet' >cgi/batch
  cp original cgi/packet; head -c64 "$first" | dd of=cgi/packet bs=1 seek=4 conv=notrunc 2>/dev/null
  check_batch ambiguous Built,Restored,Built 1
  for bad in tag hex zero huge short extra; do
    cp original cgi/packet
    case "$bad" in
      tag) printf 'B0I2' | dd of=cgi/packet conv=notrunc 2>/dev/null ;;
      hex) printf 'G' | dd of=cgi/packet bs=1 seek=68 conv=notrunc 2>/dev/null ;;
      zero) printf '\000\000\000\000' | dd of=cgi/packet bs=1 seek=396 conv=notrunc 2>/dev/null ;;
      huge) printf '\377\377\377\377' | dd of=cgi/packet bs=1 seek=392 conv=notrunc 2>/dev/null ;;
      short) head -c "$((bytes-1))" original >cgi/packet ;;
      extra) printf '!' >>cgi/packet ;;
    esac
    check_batch "$bad" Built,Built,Built 1
  done

  # Four-image cap: 8 MiB + 532 bytes framing (op 60 exact cap, +1 byte refusal, bad key counts).
  : >rows; : >actions
  for k in A B C D; do
    dd if=/dev/zero of="$k" bs=1048576 count=2 2>/dev/null
    printf '%s' "$k" | dd of="$k" conv=notrunc 2>/dev/null
    shasum -a 256 "$k" | awk '{printf "%s",$1}' >"$k.key"
    cat "$k.key" >>actions; cat "$k.key" "$k.key" >>rows
  done
  { printf B0I1; cat rows; for k in A B C D; do printf '\000\000\040\000'; done; cat A B C D; } >cgi/packet
  { printf '\000\002\000\000'; cat rows; for k in D C B A; do printf '\100\000\040\000'; cat "$k.key" "$k"; done; } >expected
  "$tools" 60 "$url" 3>&2 <actions >reply && cmp expected reply
  printf x >>cgi/packet; "$tools" 60 "$url" 3>&2 <actions >reply && test ! -s reply
  before=$(wc -l <requests.log)
  for f in A.key five; do "$tools" 60 "$url" 3>&2 <"$f" >reply && test ! -s reply; done
  test "$(wc -l <requests.log)" -eq "$before"
)
```

## Compare native reads with the proof

Run after `./x boot` on Linux x86-64 or Apple silicon in a fresh private directory (same offline test as CI). Each client keeps its packet in `response` and checked judgments in `observed.lyr` (e.g., case 49 has a second claim with a damaged body). All trace numbers are little-endian `u32`.

* **Window probe** ([window_trace.lyr](window_trace.lyr) / [inline_windows.lyr](inline_windows.lyr)): compares 64 bytes at offsets 1 and 3 across 80-byte memory / 1,032-byte file records in all 4 placements (`rr`, `rf`, `fr`, `ff`), mutating each byte plus one equal run (65 comparisons/group; 16 word pairs on full match; stops on first mismatch). `windows.bin` logs the file boundary, record handles, window metadata (source, slot, width, base), load `(offset, value)` pairs, and `0`/`1` decision. Replay checks all 4,480 loads against `octets` and emits proof files `rr.lyr`, `rf.lyr`, `fr.lyr`, `ff.lyr` (wrong word position or byte must fail with `E37`).
* **Read probe** ([read_trace.lyr](read_trace.lyr) / [cache_reads.lyr](../../../tests/dependent/cache_reads.lyr)): calls `valid_fields` directly on 512 bytes in `fields` (built separately without curl/helper), logging 9 `u32` values per field in `scan.bin` (cursor, remaining length, handle, slice bounds, `move_store` source offset/count, buffer size, trailing NUL), 88 digit-load pairs per field (40 digits + 24 letters across `digest_digits`), and final cursor/remainder/decision. `reads.lyr` checks all 8 observations and byte sequences; changing last slice end or first byte fails; a 127-byte prefix stops before a second slice; NUL at 64 stops scan there.
* **Origin & provider probes** ([origin_trace.lyr](origin_trace.lyr), [inline_origins.lyr](inline_origins.lyr), [inline_provider.lyr](inline_provider.lyr)): enters `inline_images` with host hash command; `origin-*.bin` logs handle, framed index, per-return `(slot offset, row, digest offset, store offset, width)`, two 64-byte digests, frame, and zero word. `origins_widths.lyr` (2/3/4 rows) and `origins.lyr` (two 4-row groups with 2 or 0 matches; middle two bodies identical) emit 10 frames across 17 calls; altering digest offset, provider label, frame byte, or dropping history gives `E37`, and malformed/truncated provider output leaves only the handle. `provider.bin` inserts 4 arg descriptors, stdout length/bytes, four 92-byte events (read offset, descriptor, cursor, next cursor, handle, write offset, stored handle, 64 digest bytes), and 3 tail words (slot table size, final slot offset, input cursor), checked by `provider.lyr`; `labels.bin` tests 1 success + 633 refusals (extra LF, all short prefixes, all NUL substitutions). [Staging](cache_inline.md#inline-file-staging) and [child](cache_inline.md#hash-inputs-after-exec) probes check exec file contents, releases, and failures.
* **Framing, size, key-list, index, delivery, and comparison checks** (518 total GETs = 390 helper + 67 control + 61 [traced](delivery_trace.lyr) builds):
  * Requests 1–46 (op 60 directly, bytes `0..3`, Linux helper via Coda, Darwin via process linker): all 0..4 width pairs, one 3-row split, all 16 4-row mismatch masks, 4 high-byte/all-bits last-width tests (withholding good first frame on malformed tail; exact index + matching frames in reverse order). Verified against [cache_frames.lyr](../../../tests/dependent/cache_frames.lyr) in `frames/masks.lyr` (16 4-row) and `frames/frames.lyr` (30 others): 20 exact partitions, 26 refusals, 125 widths, plus exhaustive 256-value per-byte `load_word`/store checks.
  * Next 51 requests (`frames/sizes.lyr`): 48 header-prefix packets (2/3/4 rows) plus three 2-row packets at `8 MiB - 1`, `8 MiB`, and `8 MiB + 1` (only first two return frames; checker rejects raising boundary by 1).
  * 321 bad key lists before next GET (lengths `0..320` minus the 3 allowed, plus a bad byte at each allowed length): neither URL nor output; `frames/prefixes.lyr` rules out 64-byte splits for all 126 incomplete lists (rejecting same claim for 128 bytes).
  * Next 293 requests (`frames/index.lyr` + [cache_index.lyr](../../../tests/dependent/cache_index.lyr)): 12 ordinary/oversized, 16 field-end corruptions, 9 tag tests (exact + `0`/`255` per byte), 256 action-byte alphabet sweeps (only exact tag + 16 lowercase hex pass; false tag inequality or uppercase `A` rejected).
  * Traced builds (`trace/`): compare `launch.bin` and [inherited.bin](descriptor_trace.lyr) with `launch.lyr` and `input-0..2`; `launch.lyr`/`observed.lyr` check `agreed_run` via [transfer.bin](transfer_trace.lyr); compare `reply-60` with `frames.bin`, `offer-0`/`receive-0` with lane-0 proof (cases 7 & 49 miss; digest edits fail; in case 8 changing another lane's frame fails lane 0).
  * `frames/comparison.lyr` checks [cache_comparison.lyr](../../../tests/dependent/cache_comparison.lyr) (identical-operand swap fails; near-match skips per action/digest byte alone and before exact match; first-match offset on identical frames; truncated/empty yield no match).

```bash
set -eo pipefail
work=$(dirname "$(cat .work/boot-path)")
trial=$(mktemp -d "$PWD/.work/inline.XXXXXXXX")
unit() {
  bash .x/join.sh tests/compiler/memory.lyr lyren/build/native/records.lyr \
    .x/{native_host,build_steps,workspace,coda_tools}.lyr lyren/compiler/suite_closure.lyr \
    lyren/build/{cache_selection,receipts,tests/{copies,inline}}.lyr \
    lyren/build/tests/inline_{words,index,reads,selection,windows,origins,provider,staging,exec,results,relocation}.lyr |
    "$work/bind" | "$work/link"
}
if [ "$(uname)" = Darwin ]; then
  platform=darwin; unit >"$trial/test.o"
  ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$(xcrun --sdk macosx --show-sdk-path)" -lSystem -o "$trial/test" "$trial/test.o"
else
  platform=linux; unit >"$trial/test"; chmod 700 "$trial/test"
fi
"$trial/test" "$work/workspace-tools" "$trial" "$platform"
test "$(wc -c <"$trial/windows.bin")" -eq 45236
grep '^let pair_15 ' "$trial"/{rr,rf,fr,ff}.lyr
grep -h '^let seen_[0-4] ' "$trial"/origins{,_widths}.lyr
grep '^let calls ' "$trial/provider.lyr"
grep '^let case_' "$trial"/frames/{frames,masks}.lyr
tail -6 "$trial/frames/sizes.lyr"
sed -n '/^let claims :/,$p' "$trial/49/observed.lyr"
```

On a private Mac with port 18764 free, repeat with system `curl` and the unmodified control in the same shell (only the loopback fixture sees action keys; verify all 518 requests hit `/lyren-b0-v1/batch`):

```bash
(
  set -eo pipefail; cd -P .
  server=$(mktemp -d "$PWD/.work/http.XXXXXXXX"); mkdir "$server"/{objects,cgi,work}
  cat >"$server/cgi/batch" <<'CGI'
#!/bin/sh
set -eu
printf 'http://%s%s\n' "$HTTP_HOST" "$REQUEST_URI" >>requests
test "$HTTP_LYREN_INLINE" = 1
printf 'Content-Type: application/octet-stream\r\nVary: Lyren-Inline\r\n\r\n'
exec /bin/cat response
CGI
  chmod 700 "$server/cgi/batch"
  /usr/sbin/httpd -D CACHE_BATCH -X -d "$server" -f "$PWD/lyren/build/tests/cache_httpd.conf" &
  pid=$!; trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..100}; do kill -0 "$pid"; [ ! -s "$server/httpd.pid" ] || break; sleep 0.05; done
  test "$(cat "$server/httpd.pid")" = "$pid"
  "$trial/test" "$work/workspace-tools" "$server/work" darwin "$server/cgi"
  cmp "$trial/windows.bin" "$server/work/windows.bin"
  for leaf in origin-{0..4}.bin origins{,_widths}.lyr provider.{bin,lyr} labels.bin \
    stage-{0..6}.bin staging.lyr exec{0..3}.bin capture-{0..3}.bin exec.lyr \
    {whole,mixed}.{bin,out,capture,lyr}; do cmp "$trial/$leaf" "$server/work/$leaf"; done
  awk '$1 != "GET" || $2 != "/lyren-b0-v1/batch" || $3 != 200 {exit 1} END {if (NR != 518) exit 1}' "$server/requests.log"
)
```

## Check the local hash provider

Run on macOS from a trusted checkout root. It builds a private copy of `HEAD` with an instrumented hash provider and a miss-returning index stub (no HTTP server required): 3 valid inputs use 1 process and send 3 keys (192 bytes); any fault in the last row suppresses every query. Set `export CHECK_BLOBS=1` on the [private host](README.md#replay-an-http-cache-on-macos) (port 18764 free) to test download faults too: 3 bodies use 1 provider, corrupting the middle body preserves both other frames byte-for-byte, bad provider replies suppress the group, a zero-length middle body rejects before starting the provider, and 8 MiB total uses 1 process while `8 MiB + 1` uses 2.

```sh
(
  set -euo pipefail; cd -P .
  dir=$(mktemp -d "$PWD/.work/provider.XXXXXXXX")
  git archive HEAD | tar -x -C "$dir"; cd "$dir"
  cat >provider <<'STUB'
#!/bin/sh
case "$PWD" in
  */good|*/failed|*/noisy|*/hex|*/width|*/swapped|*/wrong|*/short|*/extra|*/duplicate) printf '%s\n' "$*" >>calls ;;
  *) exec /usr/bin/openssl "$@" ;;
esac
case "$PWD" in
  */failed) /usr/bin/openssl "$@"; exit 1 ;;
  */noisy) /usr/bin/openssl "$@"; echo warning >&2 ;;
  */hex) /usr/bin/openssl "$@" | /usr/bin/sed '2s/^./G/' ;;
  */width) /usr/bin/openssl "$@" | /usr/bin/sed '2s/^./00/' ;;
  */wrong) /usr/bin/openssl "$@" | /usr/bin/sed '3s,fd/,zz/,' ;;
  */swapped) /usr/bin/openssl "$@" | /usr/bin/awk '{a[NR]=$0} END{print a[2]; print a[1]; print a[3]}' ;;
  */short) /usr/bin/openssl "$@" | /usr/bin/sed '$d' ;;
  */extra) /usr/bin/openssl "$@"; echo extra ;;
  */duplicate) /usr/bin/openssl "$@" | /usr/bin/awk 'NR==1{a=$0} NR==2{$0=a} 1' ;;
  *) exec /usr/bin/openssl "$@" ;;
esac
STUB
  chmod 700 provider
  sed -i '' "s@/usr/bin/openssl@$dir/provider@" lyren/build/native/tools/digest.lyr
  ./x boot; lyr=$(cat .work/boot-path); tools=$(dirname "$lyr")/workspace-tools
  mv "$tools/lyr-tools" "$tools/real"
  printf '%s\n' '#!/bin/sh' 'case $1 in 57|60) /bin/cat >>queries; exit 0;; esac' 'exec "${0%/*}/real" "$@"' >"$tools/lyr-tools"
  chmod 700 "$tools/lyr-tools"
  modes="good failed noisy hex width swapped wrong short extra duplicate"
  for mode in $modes; do
    cp -R lyren/build/tests/packages "$mode" && cp -R lyren/build/tests/writes/. "$mode/app/"
    (
      cd "$mode"
      "$lyr" --batch-shared-cache http://127.0.0.1:18764 build --jobs 3 2>log
      test "$(wc -l <calls)" -eq 1
      if [ "$mode" = good ]; then test "$(wc -c <queries)" -eq 192; else test ! -e queries; fi
      test "$(grep -c Built log)" -eq 3
      for f in .work/dev/app/*.b0; do cmp "$f" "../good/$f"; done
    )
  done
  [ "${CHECK_BLOBS:-0}" = 1 ] || exit 0
  url=http://127.0.0.1:18764; store=$dir/objects/lyren-b0-v1/cas; mkdir -p "$store"
  printf 'a\000b' >first; printf 'mid' >middle; printf 'end' >last
  for f in first middle last; do
    shasum -a 256 "$f" | awk '{printf "%s",$1}' >"$f.key"; cp "$f" "$store/$(cat "$f.key")"
  done
  cat first.key middle.key last.key >keys; printf 'bad' >"$store/$(cat middle.key)"
  /usr/sbin/httpd -X -d "$dir" -f "$dir/lyren/build/tests/cache_httpd.conf" &
  pid=$!; trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..100}; do kill -0 "$pid"; [ ! -s httpd.pid ] || break; sleep 0.05; done
  test "$(cat httpd.pid)" = "$pid"
  for mode in $modes; do
    (
      cd "$mode"; : >calls
      "$tools/lyr-tools" 59 "$url" 3>&2 <../keys >reply
      if [ "$mode" = good ]; then
        for f in last first; do printf '\103\000\000\000'; cat "../$f.key" "../$f"; done >expected
        cmp expected reply
      else test ! -s reply; fi
      test "$(wc -l <calls)" -eq 1
    )
  done
  : >"$store/$(cat middle.key)"; cd good
  "$tools/lyr-tools" 59 "$url" 3>&2 <../keys >reply && test ! -s reply && test "$(wc -l <calls)" -eq 1
  dd if=/dev/zero of=a bs=1048576 count=4 2>/dev/null; cp a b
  printf 'x' | dd of=b bs=1 conv=notrunc 2>/dev/null
  for count in 1 2; do
    [ "$count" = 2 ] && printf 'y' >>b
    for f in a b; do shasum -a 256 "$f" | awk '{printf "%s",$1}' >"$f.key"; cp "$f" "$store/$(cat "$f.key")"; done
    cat a.key b.key >keys
    { if [ "$count" = 1 ]; then printf '\100'; else printf '\101'; fi; printf '\000\100\000'; cat b.key b; printf '\100\000\100\000'; cat a.key a; } >expected
    : >calls; "$tools/lyr-tools" 59 "$url" 3>&2 <keys >reply && cmp expected reply && test "$(wc -l <calls)" -eq "$count"
  done
  cd ../failed; : >calls
  "$tools/lyr-tools" 59 "$url" 3>&2 <../good/keys >reply && test ! -s reply && test "$(wc -l <calls)" -eq 2
)
```

For whole-workspace counts, substitute a clean checkout for `good` and run with `--jobs 4`; compare sorted 64-byte chunks of `queries` against slot names from a separate copy run with `--write-shared-cache DIR`, and verify a repeated build in `good` grows neither `calls` nor `queries`.
