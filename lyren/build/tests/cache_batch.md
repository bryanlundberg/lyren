# Replay batch reads on macOS

Use the [same private host and setup](README.md#replay-an-http-cache-on-macos).
Run `./x boot` first. Run this Bash block from the root of the checkout
with port 18764 free. Other local processes can write to the store.

This separate replay enables a read-only CGI [fixture](cache_rows.lyr)
outside the writable document root. It serves only the [batch
route](../shared_cache.md#batch-reads), in reverse order. The three
consumers have distinct keys. Two have the same image.

```bash
(
  set -eo pipefail
  cd -P .
  lyr=$(cat .work/boot-path)
  work=$(dirname "$lyr")
  sdk=$(xcrun --sdk macosx --show-sdk-path)
  url=http://127.0.0.1:18764
  dir=$(mktemp -d "$PWD/.work/batches.XXXXXXXX")
  store=$dir/objects/lyren-b0-v1
  mkdir -p "$store/ac" "$store/cas" "$dir/cgi"
  cp -R lyren/build/tests/packages "$dir/orig"
  cp -R lyren/build/tests/writes/. "$dir/orig/app/"
  bash .x/join.sh lyren/build/native/records.lyr lyren/build/tests/cache_rows.lyr |
    "$work/bind" | "$work/link" >"$dir/rows.o"
  ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" \
    -lSystem -o "$dir/cgi/rows" "$dir/rows.o"
  printf '%s\n' '#!/bin/sh' 'exec ./rows "$QUERY_STRING"' >"$dir/cgi/batch"
  chmod 700 "$dir/cgi/batch"
  /usr/sbin/httpd -D CACHE_BATCH -X -d "$dir" \
    -f "$PWD/lyren/build/tests/cache_httpd.conf" &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..100}; do
    kill -0 "$pid"
    [ ! -s "$dir/httpd.pid" ] || break
    sleep 0.05
  done
  test "$(cat "$dir/httpd.pid")" = "$pid"
  cd "$dir"
  cp -R orig clean
  cp -R orig writer
  (cd clean && "$lyr" build --jobs 3)
  (cd writer && "$lyr" --write-shared-cache "$url" build --jobs 1)
  awk '$1=="GET" && /\/ac\// {print $2}' requests.log | cut -d/ -f4 >keys
  first=$store/ac/$(sed -n 1p keys)
  second=$store/ac/$(sed -n 2p keys)
  third=$store/ac/$(sed -n 3p keys)
  blob=$(tail -c64 "$first")
  test "$(tail -c64 "$second")" = "$blob"
  test "$(tail -c64 "$third")" != "$blob"

  # Test the transport limit independently of the number of workers.
  tools=$work/workspace-tools/lyr-tools
  for i in {1..16}; do head -c64 "$first"; done >sixteen
  "$tools" 57 "$url" 3>&2 <sixteen >reply
  test "$(wc -c <reply)" -eq 2048
  before=$(wc -l <requests.log)
  head -c64 "$first" >>sixteen
  "$tools" 57 "$url" 3>&2 <sixteen >reply
  test ! -s reply
  test "$(wc -l <requests.log)" -eq "$before"

  check_batch() {
    local client=$1 expected=$2 count=$3 jobs=${4:-3} before t
    if [ ! -d "$client" ]; then cp -R orig "$client"; fi
    before=$(wc -l <requests.log)
    (cd "$client" && "$lyr" --batch-shared-cache "$url" build --jobs "$jobs" 2>../result)
    tail -n "+$((before + 1))" requests.log >seen
    test "$(awk '{print $1}' result | paste -sd, -)" = "$expected"
    test "$(wc -l <seen)" -eq "$count"
    test "$(awk '$1!="GET"{n++} END{print n+0}' seen)" -eq 0
    for t in direct through other; do
      cmp "clean/.work/dev/app/$t.b0" "$client/.work/dev/app/$t.b0"
    done
  }

  check_batch cold Restored,Restored,Restored 3
  test "$(grep -c '/batch 200 384' seen)" = 1
  test "$(grep -c "/cas/$blob " seen)" = 1
  check_batch cold Reused,Reused,Reused 0

  # Hold the third local comparison until the first two targets are installed.
  # Their shared download must not need a decision about a different digest.
  cp -R orig held
  mkdir -p held/.work/dev/app
  cp clean/.work/dev/app/other.b0 held/.work/dev/app/
  cp -R "$work/workspace-tools" slow
  mv slow/lyr-tools slow/real
  cp clean/.work/dev/app/other.b0 slow/hold
  cat >slow/lyr-tools <<'SH'
#!/bin/sh
set -eu
here=${0%/*}
if [ "$1" = 52 ] || [ "$1" = 58 ]; then
  input="$here/input.$$"
  /bin/cat >"$input"
  if /usr/bin/cmp -s "$input" "$here/hold"; then
    app="$here/../held/.work/dev/app"
    for i in $(/usr/bin/seq 1 100); do
      if [ "$1" = 52 ] && [ -s "$app/direct.b0" ] && [ -s "$app/through.b0" ]; then
        echo ready >"$here/checked"
        break
      fi
      if [ "$1" = 58 ] && [ -f "$here/pause" ]; then
        /bin/sleep 0.45
        echo ready >"$here/paused"
        break
      fi
      if [ "$1" = 58 ] && [ -s "$here/../tail/.work/dev/app/other.b0" ]; then
        echo ready >"$here/downloaded"
        break
      fi
      /bin/sleep 0.02
    done
  fi
  exec "$here/real" "$@" <"$input"
fi
exec "$here/real" "$@"
SH
  chmod 700 slow/lyr-tools
  lyr=$dir/slow/lyr
  check_batch held Restored,Restored,Restored 2
  test "$(grep -c "/cas/$blob " seen)" = 1
  test -s slow/checked

  # Two jobs. An index miss frees a lane for the third and final key.
  # Hold the second worker's download until the third target restores.
  mv "$first" held-row
  printf %s "$blob" >slow/hold
  check_batch tail Built,Restored,Restored 4 2
  test -s slow/downloaded
  test "$(grep -c '/batch 200 128' seen)" = 1
  test "$(grep -c '/ac/' seen)" = 1
  mv held-row "$first"

  # With a fourth target still to start, keep the last two keys together.
  # A split would also fetch their common blob twice.
  cp -R orig four
  cp four/app/other.lyr four/app/another.lyr
  sed '/^let {pub} project/,$d' orig/app/.config.lyr >four/app/.config.lyr
  cat >>four/app/.config.lyr <<'LYREN'
let another := binary (name := "another", deps := [facade])

let {pub} project := package (targets := [direct, through, other, another])
LYREN
  cp -R four publish
  before=$(wc -l <requests.log)
  (cd publish && "$work/lyr" --write-shared-cache "$url" build --jobs 1)
  tail -n "+$((before + 1))" requests.log |
    awk '$1=="GET" && /\/ac\// {print $2}' | cut -d/ -f4 >four-keys
  row=$store/ac/$(sed -n 1p four-keys)
  mv "$row" held-row
  tail -c64 "$store/ac/$(sed -n 2p four-keys)" >slow/hold
  touch slow/pause
  check_batch four Built,Restored,Restored,Restored 4 2
  test -s slow/paused
  test "$(grep -c '/batch 200' seen)" = 2
  cmp clean/.work/dev/app/other.b0 four/.work/dev/app/another.b0
  mv held-row "$row"
  lyr=$work/lyr

  # A matching local file ends a check without a second message. The
  # remaining requester must still get its copy when that worker exits.
  cp -R orig local
  mkdir -p local/.work/dev/app
  cp clean/.work/dev/app/through.b0 local/.work/dev/app/
  check_batch local Restored,Restored,Restored 3
  test "$(grep -c "/cas/$blob " seen)" = 1

  cp "$second" original
  cp "$first" "$second"
  check_batch duplicate Built,Built,Restored 2
  cp original "$second"
  printf '%0128d' 0 | tr 0 X >"$second"
  check_batch malformed Built,Built,Built 1
  cp original "$second"
  mv "$first" missing
  check_batch partial Built,Restored,Restored 3
  mv missing "$first"
  cp "$store/cas/$blob" valid
  printf broken >"$store/cas/$blob"
  check_batch corrupt Built,Built,Restored 3
  cp valid "$store/cas/$blob"

  # Only two actions changed. Their old bytes already satisfy both new rows.
  for t in through direct; do printf '\n// another key\n' >>"cold/app/$t.lyr"; done
  cp -R orig next
  cp cold/app/*.lyr next/app/
  (cd next && "$lyr" --write-shared-cache "$url" build --jobs 1)
  check_batch cold Restored,Restored,Reused 1
  grep '/batch 200 256' seen

  # A failed build must end and preserve the first compiler diagnostic.
  cp -R orig failing
  printf '\nlet broken := bad_name\n' >>failing/app/through.lyr
  cp -R failing isolated
  for client in isolated failing; do
    flags=()
    if [ "$client" = failing ]; then flags=(--batch-shared-cache "$url"); fi
    if (cd "$client" && "$lyr" "${flags[@]}" build --jobs 3 2>../"$client.log")
    then exit 1
    else test "$?" -eq 1
    fi
    grep 'error\[' "$client.log" >"$client.err"
  done
  cmp failing.err isolated.err

  # For distinct images, field five counts earlier requests on this connection.
  sed -i '' 's/write (answer 0)/write (answer 0 + 1)/' orig/app/through.lyr
  cp orig/app/through.lyr clean/app/
  (cd clean && "$lyr" build --jobs 3)
  cp -R orig distinct
  (cd distinct && "$lyr" --write-shared-cache "$url" build --jobs 1)
  check_batch stream Restored,Restored,Restored 4
  test "$(tail -3 connections.log | awk '/\/cas\// {print $5}' | paste -sd, -)" = 0,1,2
  cp -R orig candidate && mkdir -p candidate/.work/dev/app
  cp clean/.work/dev/app/direct.b0 candidate/.work/dev/app/
  check_batch candidate Restored,Restored,Restored 3
  test "$(grep -c "/cas/$blob " seen)" = 0
  last=$store/cas/$(tail -c64 "$third")
  cp "$last" saved
  cp "$store/cas/$blob" "$last"
  check_batch misplaced Restored,Restored,Built 4
  mv "$last" away
  check_batch interrupted Built,Built,Built 4
  mv saved "$last"
  check_batch stream Reused,Reused,Reused 0
  before=$(wc -l <requests.log)
  head -c320 sixteen >five
  "$tools" 59 "$url" 3>&2 <five >reply
  test ! -s reply && test "$(wc -l <requests.log)" -eq "$before"

  # Opt into inline replies on this server. The same client must also
  # understand the rows-only responses above. The fixture reverses rows.
  printf '%s\n' '#!/bin/sh' \
    './rows "$QUERY_STRING" "$HTTP_LYREN_INLINE" | /usr/bin/tee packet' >cgi/batch
  check_batch packed Restored,Restored,Restored 1
  grep '/batch 200 ' seen
  check_batch packed Reused,Reused,Reused 0
  cp -R orig previous && mkdir -p previous/.work/dev/app
  cp clean/.work/dev/app/direct.b0 previous/.work/dev/app/
  check_batch previous Restored,Restored,Restored 3
  test "$(grep -c "/cas/$blob " seen)" = 0
  cp "$store/cas/$blob" "$last"
  check_batch damaged Restored,Restored,Built 1

  # Replay that inline reply verbatim. Its first row (other) has a bad
  # body. If it also claims direct, both claims for direct must fail.
  bytes=$(awk '{print $4}' seen)
  tail -c "$bytes" cgi/packet >original
  printf '%s\n' '#!/bin/sh' \
    'printf "Content-Type: application/octet-stream\r\n\r\n"' \
    'exec /bin/cat packet' >cgi/batch
  cp original cgi/packet
  head -c64 "$first" | dd of=cgi/packet bs=1 seek=4 conv=notrunc 2>/dev/null
  check_batch ambiguous Built,Restored,Built 1
  # Reject the complete group before releasing a prefix. Never retry a GET.
  for bad in tag hex zero huge short extra; do
    cp original cgi/packet
    case "$bad" in
      tag) printf 'B0I2' | dd of=cgi/packet conv=notrunc 2>/dev/null ;;
      hex) printf 'G' | dd of=cgi/packet bs=1 seek=68 conv=notrunc 2>/dev/null ;;
      zero) printf '\000\000\000\000' |
        dd of=cgi/packet bs=1 seek=396 conv=notrunc 2>/dev/null ;;
      huge) printf '\377\377\377\377' |
        dd of=cgi/packet bs=1 seek=392 conv=notrunc 2>/dev/null ;;
      short) head -c "$((bytes-1))" original >cgi/packet ;;
      extra) printf '!' >>cgi/packet ;;
    esac
    check_batch "$bad" Built,Built,Built 1
  done

  # The four-image cap includes 532 bytes of framing on top of 8 MiB.
  # Compare complete frames, including binary payloads, at the exact cap.
  : >rows
  : >actions
  for k in A B C D; do
    dd if=/dev/zero of="$k" bs=1048576 count=2 2>/dev/null
    printf '%s' "$k" | dd of="$k" conv=notrunc 2>/dev/null
    shasum -a 256 "$k" | awk '{printf "%s",$1}' >"$k.key"
    cat "$k.key" >>actions
    cat "$k.key" "$k.key" >>rows
  done
  {
    printf B0I1
    cat rows
    for k in A B C D; do printf '\000\000\040\000'; done
    cat A B C D
  } >cgi/packet
  {
    printf '\000\002\000\000'
    cat rows
    for k in D C B A; do printf '\100\000\040\000'; cat "$k.key" "$k"; done
  } >expected
  "$tools" 60 "$url" 3>&2 <actions >reply
  cmp expected reply
  printf x >>cgi/packet
  "$tools" 60 "$url" 3>&2 <actions >reply
  test ! -s reply
  before=$(wc -l <requests.log)
  for f in A.key five; do
    "$tools" 60 "$url" 3>&2 <"$f" >reply
    test ! -s reply
  done
  test "$(wc -l <requests.log)" -eq "$before"
)
```

## Compare native reads with the proof

Run this block in Bash after `./x boot` on Linux x86-64 or Apple silicon.
It runs the same offline test as CI. Use a fresh private directory for
each run. Each client keeps its packet in `response` and its checked
judgments in `observed.lyr` for inspection. For example, case 49 has a
second claim whose body is damaged.

The [window probe](window_trace.lyr) first compares 64 bytes at offsets
one and three in the payloads of two records. Each record has 80 bytes
in memory or 1,032 bytes in the file. For each of the four placements,
change one byte at each position, then run an equal comparison. Require
the two word loads at every visited position and stop on the first
unequal word. A full comparison visits all sixteen pairs.

`windows.bin` starts with the file boundary and gives both record handles
before each group of 65 comparisons. Each comparison records source, slot,
width and returned base for both windows, then offset and value for each
load and finally a zero or one decision. All numbers are little-endian u32.
The [replay](inline_windows.lyr) checks all 4,480 loads against independent
byte reads on `octets`. The four equal comparisons also supply proof terms
in `rr.lyr`, `rf.lyr`, `fr.lyr` and `ff.lyr` (resident or file, left then
right). Each file fits a separate checker arena. A wrong word position or
changed input byte must fail with E37.

Before any request, a separate helper calls `valid_fields` directly on
the 512 bytes in `fields`. The [probes](read_trace.lyr) record nine u32
values per field in `scan.bin`. They give the cursor, remaining length,
record handle, slice bounds, source offset and byte count of `move_store`,
buffer size and trailing NUL. Each subsequent pair gives the offset and
value of a digit load. Each field has 40 numeric digits and 24 letters,
so the two branches of `digest_digits` make 88 loads per field. The last
three words give the final cursor, remainder and decision.

The [read proof](../../../tests/dependent/cache_reads.lyr) checks the
eight observations and the eight byte sequences in `reads.lyr`. Changing
the last slice end or the first observed byte must fail. A 127-byte
prefix must stop before a second slice. A NUL at position 64 must stop
the scan at that byte. Neither probe uses curl or the transport replay's
helper. Both the offline and loopback runs build this probe separately.

The [origin probe](origin_trace.lyr) enters `inline_images` with a packet
on stdin and uses the host hash command. Each `origin-*.bin` begins with
the input record handle and the helper's framed index. Each return then
gives five u32 values (slot offset, row, digest offset, store offset and
width), the two 64-byte digests, the actual frame if any and a zero word.
The [reader](inline_origins.lyr) builds the history from the output alone.
It assigns digest labels by comparing all 64 bytes with hashes computed
separately on each distinct input body.

`origins_widths.lyr` covers two, three and four rows. `origins.lyr` checks
two more four-row groups with two or zero matches. The middle two bodies
are identical. Across all five groups, ten of the seventeen calls emit a
frame. Changing a digest offset, provider label or frame byte or removing
a history must give E37. A short or extended provider reply, swapped middle
lines or a truncated last body must leave only the handle, without the index.

In [the provider run](inline_provider.lyr), `provider.bin` inserts four
argument descriptors, the length and bytes of stdout and four 92-byte
events before the index. Each event records read offset, descriptor,
cursor, next cursor, returned handle, write offset, stored handle and
64 digest bytes. Three final words give slot table size, final slot
offset and input cursor. `provider.lyr` checks these assignments and
the raw labels. `labels.bin` has one success followed by 633 refusals
for an extra LF, every short prefix and every single NUL substitution.
The [staging](cache_inline.md#inline-file-staging) and [child](cache_inline.md#hash-inputs-after-exec)
probes check file contents across exec, releases and provider failures.

The first 46 requests call operation 60 directly. They use the four bytes
0, 1, 2, 3. Test every pair of widths from 0 through 4, one three-row
split and all 16 subsets of mismatching digests for four rows. Four more
two-row packets set each high byte of the last width in turn or set all
bits. Even the good first frame must be withheld on a malformed tail.
The test requires the entire index and only the matching frames, in
reverse row order. It lowers the private Linux helper through Coda and
uses the process linker on Darwin.

The test joins the standard number and word proofs, the
[framing model](../../../tests/dependent/cache_frames.lyr) and a judgment
for each reply. To fit the checker arena, `frames/masks.lyr` holds the
16 four-row cases and `frames/frames.lyr` the other 30.
Check 20 exact partitions and 26 refusals with 125 transmitted widths.
The test gives the checker the four bytes and the value the native
`load_word` reads there. Changing a body byte, changing a loaded value
without its bytes or claiming a truncated body has trailing bytes must
fail. Separately, vary each byte of a word through all 256 values with
the other three held fixed. Compare loads with arithmetic and stores
with the original bytes.

The next 51 requests check the size guard in `frames/sizes.lyr`. For
each of two, three and four rows, try every prefix longer than an
ordinary index through the complete header without a body (48 packets).
Three two-row packets carry matching bodies totaling one byte below
8 MiB, exactly 8 MiB and one byte over. All fit the transport limit.
Only the first two may return frames. The checker must reject raising
the accepted boundary by one byte.

Before the next GET, 321 malformed key lists must produce neither a URL
nor output. Try every length from 0 through 320 except the three allowed
lengths. At each allowed length try a bad byte. For the 126 incomplete
lists within the count guard, `frames/prefixes.lyr` must rule out all
splits into 64-byte fields. The checker must reject the same claim for
128 bytes.

The next 293 requests check the index. Try 12 ordinary or
oversized replies, corrupt each end of all eight fields (16 packets),
then try the exact tag and change each tag byte to 0 or 255 (9 packets).
Finally, try every byte value once, moving through the 256 action bytes
of a four-row index. Keep the digests, widths and bodies fixed.

For the tag and alphabet cases the native output selects an acceptance
or refusal in `frames/index.lyr`. The [index proof](../../../tests/dependent/cache_index.lyr)
must agree. Only the exact tag and the 16 lowercase hexadecimal characters
pass. On success require the entire changed index and all checked frames
byte for byte. The checker must reject a false tag inequality and an
uppercase A claimed as a lowercase letter.

The 67 control and 61 [traced](delivery_trace.lyr) builds make one GET each.
With 390 helper requests the total is 518. In `trace/`, compare `launch.bin`
and [`inherited.bin`](descriptor_trace.lyr) with `launch.lyr` and `input-0`
through `input-2`. Both `launch.lyr` and `observed.lyr` check `agreed_run`
using [`transfer.bin`](transfer_trace.lyr). Compare `reply-60` with `frames.bin`
and `offer-0` and `receive-0` with the first lane's proof. Cases 7 and 49
both miss. Changing a digest still fails. In case 8, changing another
lane's frame must fail even for the first lane.

`frames/comparison.lyr` checks the [word comparisons](../../../tests/dependent/cache_comparison.lyr).
Replacing the second operand with the first must fail. For each action
and digest byte the native selectors must skip a near match, both alone
and before an exact match. For identical frames check the offset of the
first match. Truncated frames and empty images must yield no match.

```bash
set -eo pipefail
work=$(dirname "$(cat .work/boot-path)")
trial=$(mktemp -d "$PWD/.work/inline.XXXXXXXX")
unit() {
  bash .x/join.sh tests/compiler/memory.lyr lyren/build/native/records.lyr \
    .x/{native_host,build_steps,workspace,coda_tools}.lyr \
    lyren/compiler/suite_closure.lyr lyren/build/{cache_selection,receipts,tests/{copies,inline}}.lyr \
    lyren/build/tests/inline_{words,index,reads,selection,windows,origins,provider,staging,exec,results,relocation}.lyr |
    "$work/bind" | "$work/link"
}
if [ "$(uname)" = Darwin ]; then
  platform=darwin
  unit >"$trial/test.o"
  ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(xcrun --sdk macosx --show-sdk-path)" -lSystem \
    -o "$trial/test" "$trial/test.o"
else
  platform=linux
  unit >"$trial/test"
  chmod 700 "$trial/test"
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

On a private Mac with port 18764 free, use the same shell to repeat the
cases with system curl and the unmodified control. Only the loopback
fixture sees the action keys. Check the log for unexpected endpoints.

```bash
(
  set -eo pipefail
  cd -P .
  server=$(mktemp -d "$PWD/.work/http.XXXXXXXX")
  mkdir "$server"/{objects,cgi,work}
  cat >"$server/cgi/batch" <<'CGI'
#!/bin/sh
set -eu
printf 'http://%s%s\n' "$HTTP_HOST" "$REQUEST_URI" >>requests
test "$HTTP_LYREN_INLINE" = 1
printf 'Content-Type: application/octet-stream\r\nVary: Lyren-Inline\r\n\r\n'
exec /bin/cat response
CGI
  chmod 700 "$server/cgi/batch"
  /usr/sbin/httpd -D CACHE_BATCH -X -d "$server" \
    -f "$PWD/lyren/build/tests/cache_httpd.conf" &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..100}; do
    kill -0 "$pid"
    [ ! -s "$server/httpd.pid" ] || break
    sleep 0.05
  done
  test "$(cat "$server/httpd.pid")" = "$pid"
  "$trial/test" "$work/workspace-tools" "$server/work" darwin "$server/cgi"
  cmp "$trial/windows.bin" "$server/work/windows.bin"
  for leaf in origin-{0..4}.bin origins{,_widths}.lyr provider.{bin,lyr} labels.bin \
    stage-{0..6}.bin staging.lyr exec{0..3}.bin capture-{0..3}.bin exec.lyr \
    {whole,mixed}.{bin,out,capture,lyr}; do
    cmp "$trial/$leaf" "$server/work/$leaf"
  done
  awk '$1 != "GET" || $2 != "/lyren-b0-v1/batch" || $3 != 200 {exit 1}
       END {if (NR != 518) exit 1}' "$server/requests.log"
)
```

## Check the local hash provider

Run this Bash block on macOS from the root of a trusted checkout. It
builds a private copy of HEAD with an instrumented provider and replaces
the index in that copy only. The index records its input and returns a
miss. No HTTP server is needed. Three valid inputs use one process and
send three keys. Even a fault in the last row must prevent every query.

To exercise the same faults on downloads, run the block with
`export CHECK_BLOBS=1` on the [private host](README.md#replay-an-http-cache-on-macos)
with port 18764 free. Three bodies must use a single provider. Corrupt
the middle body and require both other frames byte for byte. A bad
provider reply must suppress the whole group. A zero-length middle
body must reject the transfer before the provider starts. At 8 MiB
total the two slices share one process. One byte more requires two.

```sh
(
  set -euo pipefail
  cd -P .
  dir=$(mktemp -d "$PWD/.work/provider.XXXXXXXX")
  git archive HEAD | tar -x -C "$dir"
  cd "$dir"
  cat >provider <<'STUB'
#!/bin/sh
case "$PWD" in
  */good|*/failed|*/noisy|*/hex|*/width|*/swapped|*/wrong|*/short|*/extra|*/duplicate)
    printf '%s\n' "$*" >>calls ;;
  *) exec /usr/bin/openssl "$@" ;;
esac
case "$PWD" in
  */failed) /usr/bin/openssl "$@"; exit 1 ;;
  */noisy) /usr/bin/openssl "$@"; echo warning >&2 ;;
  */hex) /usr/bin/openssl "$@" | /usr/bin/sed '2s/^./G/' ;;
  */width) /usr/bin/openssl "$@" | /usr/bin/sed '2s/^./00/' ;;
  */wrong) /usr/bin/openssl "$@" | /usr/bin/sed '3s,fd/,zz/,' ;;
  */swapped) /usr/bin/openssl "$@" |
    /usr/bin/awk '{a[NR]=$0} END{print a[2]; print a[1]; print a[3]}' ;;
  */short) /usr/bin/openssl "$@" | /usr/bin/sed '$d' ;;
  */extra) /usr/bin/openssl "$@"; echo extra ;;
  */duplicate) /usr/bin/openssl "$@" | /usr/bin/awk 'NR==1{a=$0} NR==2{$0=a} 1' ;;
  *) exec /usr/bin/openssl "$@" ;;
esac
STUB
  chmod 700 provider
  sed -i '' "s@/usr/bin/openssl@$dir/provider@" lyren/build/native/tools/digest.lyr
  ./x boot
  lyr=$(cat .work/boot-path)
  tools=$(dirname "$lyr")/workspace-tools
  mv "$tools/lyr-tools" "$tools/real"
  cat >"$tools/lyr-tools" <<'INDEX'
#!/bin/sh
case $1 in 57|60) /bin/cat >>queries; exit 0;; esac
exec "${0%/*}/real" "$@"
INDEX
  chmod 700 "$tools/lyr-tools"
  for mode in good failed noisy hex width swapped wrong short extra duplicate; do
    cp -R lyren/build/tests/packages "$mode"
    cp -R lyren/build/tests/writes/. "$mode/app/"
    (
      cd "$mode"
      "$lyr" --batch-shared-cache http://127.0.0.1:18764 build --jobs 3 2>log
      test "$(wc -l <calls)" -eq 1
      if [ "$mode" = good ]; then
        test "$(wc -c <queries)" -eq 192
      else
        test ! -e queries
      fi
      test "$(grep -c Built log)" -eq 3
      for f in .work/dev/app/*.b0; do cmp "$f" "../good/$f"; done
    )
  done
  if [ "${CHECK_BLOBS:-0}" != 1 ]; then exit 0; fi
  url=http://127.0.0.1:18764
  store=$dir/objects/lyren-b0-v1/cas
  mkdir -p "$store"
  printf 'a\000b' >first
  printf 'mid' >middle
  printf 'end' >last
  for f in first middle last; do
    shasum -a 256 "$f" | awk '{printf "%s",$1}' >"$f.key"
    cp "$f" "$store/$(cat "$f.key")"
  done
  cat first.key middle.key last.key >keys
  printf 'bad' >"$store/$(cat middle.key)"
  /usr/sbin/httpd -X -d "$dir" -f "$dir/lyren/build/tests/cache_httpd.conf" &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..100}; do
    kill -0 "$pid"
    [ ! -s httpd.pid ] || break
    sleep 0.05
  done
  test "$(cat httpd.pid)" = "$pid"
  for mode in good failed noisy hex width swapped wrong short extra duplicate; do
    (
      cd "$mode"
      : >calls
      "$tools/lyr-tools" 59 "$url" 3>&2 <../keys >reply
      if [ "$mode" = good ]; then
        for f in last first; do
          printf '\103\000\000\000'
          cat "../$f.key" "../$f"
        done >expected
        cmp expected reply
      else
        test ! -s reply
      fi
      test "$(wc -l <calls)" -eq 1
    )
  done
  : >"$store/$(cat middle.key)"
  cd good
  "$tools/lyr-tools" 59 "$url" 3>&2 <../keys >reply
  test ! -s reply
  test "$(wc -l <calls)" -eq 1
  dd if=/dev/zero of=a bs=1048576 count=4 2>/dev/null
  cp a b
  printf 'x' | dd of=b bs=1 conv=notrunc 2>/dev/null
  for count in 1 2; do
    if [ "$count" = 2 ]; then printf 'y' >>b; fi
    for f in a b; do
      shasum -a 256 "$f" | awk '{printf "%s",$1}' >"$f.key"
      cp "$f" "$store/$(cat "$f.key")"
    done
    cat a.key b.key >keys
    {
      if [ "$count" = 1 ]; then printf '\100'; else printf '\101'; fi
      printf '\000\100\000'
      cat b.key b
      printf '\100\000\100\000'
      cat a.key a
    } >expected
    : >calls
    "$tools/lyr-tools" 59 "$url" 3>&2 <keys >reply
    cmp expected reply
    test "$(wc -l <calls)" -eq "$count"
  done
  cd ../failed
  : >calls
  "$tools/lyr-tools" 59 "$url" 3>&2 <../good/keys >reply
  test ! -s reply
  test "$(wc -l <calls)" -eq 2
)
```

For the whole workspace count, substitute a clean checkout for `good`
and run with four jobs. A separate copy with the same driver and
`--write-shared-cache DIR` gives an independent set of slot names.
Compare these with the sorted 64-byte chunks of `queries`. Repeat the
batch build in `good` and check that `calls` and `queries` have not grown.
