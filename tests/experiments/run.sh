#!/usr/bin/env bash
# Run at the repository root after ./x boot. Each experiment has its own inputs.
set -euo pipefail
lyr=$(cat .work/boot-path)
tools=$(dirname "$lyr")/workspace-tools
x=tests/experiments
d=$(mktemp -d .work/experiments.XXXXXXXX)
echo "Evidence in $d"

both() {
  "$lyr" exec --dialect full "$1" > "$2"
  "$lyr" exec --dialect full --native "$1" > "$2.native"
  diff -u "$2" "$2.native"
}

search() {
  both "$x/search.lyr" "$d/search"
  grep '^weak ' "$d/search" > "$d/witnesses"
  test "$(grep -cx same "$d/search")" = 75
  test "$(wc -l < "$d/witnesses" | tr -d ' ')" = 30
  test "$(wc -l < "$d/search" | tr -d ' ')" = 106
  head -1 "$d/witnesses" | grep -Fx 'weak 00 0 found 0 found 1'
  grep -Fx 'value (true, true, true, false)' "$d/search"
}

compile() {
  "$tools/c0_wide" < "$d/$1.source" > "$d/$1.b0" || {
    head -c 120 "$d/$1.b0" >&2
    return 1
  }
  case "$(uname -sm)" in
    "Darwin arm64")
      "$tools/darwin_arm64" < "$d/$1.b0" > "$d/$1.o"
      cc "$d/$1.o" -o "$d/$1" ;;
    "Linux x86_64")
      "$tools/lower" < "$d/$1.b0" > "$d/$1"
      chmod 700 "$d/$1" ;;
    *) echo 'Requires Darwin arm64 or Linux x86_64' >&2; exit 2 ;;
  esac
}

build() {
  if [[ ! -x "$d/$1" ]]; then
    bash .x/join.sh --tools "$tools" "${2:-$x/$1.lyr}" > "$d/$1.source"
    compile "$1"
  fi
}

outcomes() {
  local args result
  for args in '0 0 1' '0 0 0' '0 2 1' '0 3 1' '0 4 1' '1 4 0' \
              '4294967291 4294967295 0' '4294967295 1 1'; do
    result=$({ echo "1000 f $args"; cat "$1"; } | "$d/evaluate")
    case "$result" in
      'return '[012]) echo "$args $result" ;;
      inconclusive*|exhausted*) echo "$args $result" >&2; return 2 ;;
      *) echo "Unexpected outcome $result" >&2; return 1 ;;
    esac
  done
}

window() {
  build window
  build verify coda/graph/check_main.lyr
  build evaluate coda/graph/run_main.lyr
  local g f wanted why module
  for g in G M J; do
    f="$d/$g"
    printf %s "${g}I" | "$d/window" > "$f.in"
    printf %s "${g}P" | "$d/window" > "$f.proposal"
    { echo 'write ranges'; cat "$f.in"; } | "$tools/optimize" > "$f.out"
    for module in "$f.in" "$f.out" "$f.proposal"; do
      "$d/verify" < "$module"
      outcomes "$module" > "$module.runs"
    done
    diff -u "$f.in.runs" "$f.out.runs"
    if [[ $g == G ]]; then
      wanted="$f.proposal"
      why='both dominate'
    else
      wanted="$f.in"
      why='missing edge'
      grep -Fxq '0 0 1 return 0' "$f.in.runs"
      grep -Fxq '0 0 1 return 1' "$f.proposal.runs"
    fi
    printf %s "${g}V" | "$d/window" |
      grep -Fx "without lower bound: 759, with bound: 0, $why"
    cmp "$wanted" "$f.out"
  done
}

reject_proof() {
  local status=0
  "$lyr" check --dependent "$1" > "$1.log" 2>&1 || status=$?
  test "$status" = 1
  grep -Fq "error[$2]" "$1.log"
}

mutate() {
  local src=lyren/std/proof/numbers.lyr
  # Keep the prefix up through the proof of remainder_below.
  sed '/^let quotient_most /,$d' "$src" > "$d/original.lyr"
  grep -q '^let remainder_below .*remainder n k < k := opaque' "$d/original.lyr"
  "$lyr" check --dependent "$d/original.lyr"
  local law statement
  for law in stronger weaker successor quotient ill; do
    case $law in
      stronger) statement='remainder n k + 1 < k' ;;
      weaker) statement='remainder n k ≤ k' ;;
      successor) statement='remainder n k + 1 ≤ k' ;;
      quotient) statement='remainder n k < k + quotient n 8' ;;
      ill) statement='remainder n < k' ;;
    esac
    sed "/^let remainder_below /s/remainder n k < k/$statement/" \
      "$d/original.lyr" > "$d/$law.lyr"
    case $law in
      stronger) reject_proof "$d/$law.lyr" E38 ;;
      ill) reject_proof "$d/$law.lyr" E37 ;;
      *) "$lyr" check --dependent "$d/$law.lyr" ;;
    esac
  done
  cat > "$d/equivalent.lyr" <<'LAW'
let forward := | (r k : nat) (h : r < k) : r + 1 ≤ k -> h

let backward := | (r k : nat) (h : r + 1 ≤ k) : r < k -> h
LAW
  "$lyr" check --dependent "$d/equivalent.lyr"
  build remainders
  "$d/remainders" > "$d/witnesses-4073"
  diff -u - "$d/witnesses-4073" <<'EXPECTED'
weaker 0 1 1
successor no witness
quotient no witness
extended 8 1 1
EXPECTED
  cat "$d/witnesses-4073"
}

phases() {
  build phases
  local mode count schedule
  for mode in I D; do
    printf %s "$mode" | "$d/phases" > "$d/$mode.trace"
    grep '^w ' "$d/$mode.trace" | sort -u > "$d/$mode.witnesses"
    count=$(wc -l < "$d/$mode.witnesses")
    schedule=$(awk '/^candidate / {printf "%s", $2}' "$d/$mode.trace")
    if [[ $mode == I ]]; then
      test "$count" -eq 10 && test "$schedule" = 0313 || return 1
    else
      test "$count" -eq 16 && test "$schedule" = 0123 || return 1
    fi
    tail -1 "$d/$mode.trace" | grep -Fxq repaired
    echo "$mode $schedule $((count)) distinct witnesses, repaired"
  done
  head -10 "$d/D.witnesses" > "$d/common"
  cmp "$d/I.witnesses" "$d/common"
}

rotation() {
  build turns
  local mode n f steps
  for mode in resume restart; do
    f="$d/$mode"
    steps=0
    for n in 1 2; do
      if [[ $n == 1 || $mode == restart ]]; then
        cp "$x/rotation.lyr" "$f.prefix.lyr"
        "$lyr" check --dependent "$f.prefix.lyr"
        steps=$((steps+1))
        cat > "$f.goal" <<'GOAL'

let meaning :=
  | (a : type 0) (x y z : a) :
    candidate a (x, (y, z)) = (z, (x, y)) -> first a y z x
GOAL
      fi
      {
        cat "$f.prefix.lyr"
        printf %s "$n"P | "$d/turns"
        cat "$f.goal"
      } > "$f.$n.lyr"
      steps=$((steps+1))
      test "$steps" -le 4
      if [[ $n == 1 ]]; then
        reject_proof "$f.$n.lyr" E38
      else
        "$lyr" check --dependent "$f.$n.lyr"
      fi
    done
    case $mode in
      resume) test "$steps" = 3 ;;
      restart) test "$steps" = 4 ;;
    esac
    echo "$mode $steps checks, one retry"
  done
  for n in 1 2; do
    cmp "$d/resume.$n.lyr" "$d/restart.$n.lyr"
    {
      echo 'let env.std.vector'
      echo 'let once :='
      echo '  | ((x, (y, z)) : (u32, (u32, u32))) -> (y, (z, x))'
      printf %s "$n"E | "$d/turns"
      cat "$x/split.lyr"
    } > "$d/program.$n.lyr"
    both "$d/program.$n.lyr" "$d/rows.$n"
    grep -Fxq 'value ()' "$d/rows.$n"
    if [[ $n == 1 ]]; then
      test "$(grep -cx match "$d/rows.$n")" = 2
      test "$(grep -cx mismatch "$d/rows.$n")" = 7
    else
      test "$(grep -cx match "$d/rows.$n")" = 9
    fi
  done
}

# The documented boundary predates changes to normalization and sharing.
historical() {
  local rev=17dec0c9f8cdab6e510b95613935fe622d1ebdf8b7a3b407d5603c1b5661c720
  if ! git cat-file -e "$rev^{commit}" 2>/dev/null; then
    echo "SKIP historical comparison, missing $rev"
    return
  fi
  mkdir -p "$d/history"
  git archive "$rev" .x/join.sh .config.lyr lyren/compiler/dependent \
    lyren/compiler/steps.lyr lyren/std | tar -xf - -C "$d/history"
  # Translate the old spelling of the visibility marker for today's C0.
  (cd "$d/history" && bash .x/join.sh lyren/compiler/dependent/solver/main.lyr) |
    sed 's/{public}/{pub}/g' > "$d/legacy.source"
  compile legacy
}

boundary() {
  build facts
  build pair lyren/audit/tests/pair.lyr
  build adapter lyren/compiler/dependent/solver/main.lyr
  historical
  local mode f verdict
  for mode in 13DT 14DT 16DT 16ST 16SF; do
    f="$d/$mode"
    printf %s "$mode" | "$d/facts" > "$f.bin"
    { printf '\0\0\0\0'; cat "$f.bin"; } > "$f.input"
    "$d/pair" < "$f.bin" > "$f.pair"
    "$d/adapter" < "$f.input" > "$f.kernel"
    if [[ $mode == 16SF ]]; then
      grep -Fxq '51' "$f.pair"
      grep -Eq '^0 E37@[0-9]+$' "$f.kernel"
    else
      grep -Fxq '00' "$f.pair"
      grep -Fxq '0 K' "$f.kernel"
    fi
    echo "$mode $(cat "$f.pair") $(cat "$f.kernel")"
    if [[ -x $d/legacy ]]; then
      "$d/legacy" < "$f.input" > "$f.old"
      case $mode in
        13DT|16ST) verdict=K ;;
        16SF) verdict='E37@[0-9]+' ;;
        *) verdict='E39@[0-9]+' ;;
      esac
      grep -Eq "^0 $verdict$" "$f.old"
      echo "old $mode $(cat "$f.old")"
    fi
  done
}

costs() {
  boundary
  build terms
  : > "$d/E"
  cat > "$d/S" <<'SHARED'
let double := opaque
  | (x n : nat) (h : n * x ≤ n) : (2 * n) * x ≤ 2 * n -> h + h

SHARED
  sed '/^\/\/ An order holds/,$d; s/ := opaque/ :=/' \
    lyren/std/proof/numbers.lyr > "$d/R"
  cat "$x/reflect.lyr" >> "$d/R"
  local n k mode f why
  for mode in E S R; do
    for n in 8 16 32; do
      for k in "$n" "$((n-1))"; do
        f="$d/$mode-$n-$k"
        printf '%02d%02d%s' "$n" "$k" "$mode" | "$d/terms" > "$f.body"
        {
          cat "$d/$mode"
          echo
          echo "let proof := | (x : nat) (h : x ≤ 1) : $n * x ≤ $k ->"
          printf '  %s\n' "$(cat "$f.body")"
        } > "$f.lyr"
        why=K
        if [[ $mode == R && $n -gt 8 ]]; then
          why=E39
        elif [[ $k != "$n" ]]; then
          if [[ $mode == R ]]; then why=E37; else why=E38; fi
        fi
        if [[ $why == K ]]; then
          "$lyr" check --dependent "$f.lyr"
        else
          reject_proof "$f.lyr" "$why"
        fi
        echo "$mode $n $k $why $(wc -c < "$f.body") $(wc -c < "$f.lyr")"
      done
    done
  done
}

reuse() {
  build reuse
  "$d/reuse" > "$d/matrix"
  diff -u - "$d/matrix" <<'EXPECTED'
unknown
subject miss
observation miss
++++++
++++++
..+..+
...+.+
..+.++
.....+
reuse 100 / 1152
EXPECTED
  cat "$d/matrix"
}

rules() {
  local src="$x/rules.lyr" row want
  "$lyr" check --dependent "$src"
  sed 's/right 1 1 refl/right 1 2 refl/' "$src" > "$d/key.lyr"
  sed 's/right 1 = 2/right 1 = 3/' "$src" > "$d/form.lyr"
  sed 's/+ y ≤ 3/+ y ≤ 2/' "$src" > "$d/bound.lyr"
  sed 's/2 1 h k/2 0 h k/' "$src" > "$d/weight.lyr"
  reject_proof "$d/key.lyr" E37
  reject_proof "$d/form.lyr" E38
  reject_proof "$d/bound.lyr" E38
  reject_proof "$d/weight.lyr" E38
  build facts
  build pair lyren/audit/tests/pair.lyr
  for row in A12 A22 A13 W131 W020 W121 W130; do
    case $row in
      A12|W131|W020) want=00 ;;
      A22|A13) want=41 ;;
      W121|W130) want=51 ;;
    esac
    printf %s "$row" | "$d/facts" > "$d/$row.bin"
    "$d/pair" < "$d/$row.bin" > "$d/$row.pair"
    test "$(cat "$d/$row.pair")" = "$want"
    echo "$row $want"
  done
}

# Measure the source cursor after reconstruction in two temporary builds.
# The adapter, both replays and the original fixtures stay on disk unchanged.
sharing() {
  build facts
  build adapter lyren/compiler/dependent/solver/main.lyr
  build pair lyren/audit/tests/pair.lyr
  sed '/let _ := print_num frame;/a\
    let _ := write 32;\
    let _ := print_num (solver.word b 4);
' "$d/adapter.source" > "$d/plain.source"
  # Replace just the coefficient and stride in the rule 2 printer.
  sed -e '/let _ := solver.put_number b (solver.word b weights);/c\
      let (width, total) := grouped b ps weights left 1 (solver.word b weights);\
      let _ := solver.put_number b total;
' -e '/premises b (ps + 1) (weights + 1) (left - 1) limit next_term/c\
      premises b (ps + width) (weights + width) (left - width) limit next_term
' -e "/^let times : bytes -> u32 :=$/,/^  | b -> solver.put_text/ {
  /^  | b -> solver.put_text/r $x/weights.lyr
}" "$d/plain.source" > "$d/group.source"
  compile plain
  compile group
  local depth mode id
  for depth in {1..13}; do
    printf -v id 'D%02d' "$depth"
    for mode in T F W; do
      measure "$id$mode"
    done
  done > "$d/dag"
  for mode in D01O 16ST 16SF 16DT; do
    measure "$mode" >> "$d/dag"
  done
  # Keep a replay refusal separate from each adapter's own limits.
  awk '
    NF != 6 {exit 1}
    /^D[0-9][0-9]T / {
      n = substr($1, 2, 2) + 0
      if ($2 != (n < 12 ? "00" : "01")) exit 1
      if ($4 != (n < 7 ? "K" : n < 10 ? "fuel" : "U8")) exit 1
      if ($6 != (n < 13 ? "K" : "fuel") || $5 >= $3) exit 1
      print
    }
    /^D[0-9][0-9][FW] / {
      n = substr($1, 2, 2) + 0
      if ($2 != "51" || $4 != (n < 10 ? "E37" : "U8") || $6 != "E37") exit 1
    }
    END {if (NR != 43) exit 1}
  ' "$d/dag"
  cmp "$d/D01O.plain" "$d/D01O.group"
  cmp "$d/16DT.plain" "$d/16DT.group"
  grep -Eq '^D01O 51 [0-9]+ E37 [0-9]+ E37$' "$d/dag"
  grep -Eq '^16DT 00 [0-9]+ K [0-9]+ K$' "$d/dag"
  grep -Eq '^16ST 00 [0-9]+ K [0-9]+ K$' "$d/dag"
  grep -Eq '^16SF 51 [0-9]+ E37 [0-9]+ E37$' "$d/dag"
  # One direct weight still fits in u32 for each of these powers of two.
  for depth in {1..31}; do
    printf -v id 'D%02d' "$depth"
    measure "${id}S"
    measure "${id}L"
  done > "$d/direct"
  test "$(grep -Ec '^D[0-9]+S 00 [0-9]+ K [0-9]+ K$' "$d/direct")" = 31
  test "$(grep -Ec '^D[0-9]+L 51 [0-9]+ E37 [0-9]+ E37$' "$d/direct")" = 31
  head -2 "$d/direct"
  tail -2 "$d/direct"
  corpus
}

reconstruct() {
  local status=0
  "$d/$1" < "$2.input" > "$2.$1" 2> "$2.$1.err" || status=$?
  if [[ $status == 1 ]]; then
    grep -Fq 'Out of fuel after 20 billion steps' "$2.$1.err"
    echo fuel >> "$2.$1"
  else
    test "$status" = 0
    test ! -s "$2.$1.err"
  fi
}

measure() {
  local f="$d/$1" pair variant
  printf %s "$1" | "$d/facts" > "$f.frame"
  pair=$("$d/pair" < "$f.frame")
  { printf '\0\0\0\0'; cat "$f.frame"; } > "$f.input"
  if [[ $1 == D* ]]; then
    # The 29 words through the replay goal precede the certificate length.
    dd if="$f.frame" bs=4 skip=1 count=29 > "$f.goal" 2>/dev/null
    case $1 in
      D0?S|D1[0-3]S) cmp "$f.goal" "${f%S}T.goal" ;;
      D0?L|D1[0-3]L) cmp "$f.goal" "${f%L}F.goal" ;;
    esac
  fi
  printf '%s %s' "$1" "$pair"
  for variant in plain group; do
    reconstruct "$variant" "$f"
    # Drop the frame number and diagnostic position. Keep the raw output too.
    printf ' %s' "$(sed -E 's/^0 //; s/@[0-9]+$//' "$f.$variant")"
  done
  # Confirm the counter did not move the observed limits.
  case $1 in
    D06T|D07T|D10T|D31S|D31L)
      reconstruct adapter "$f"
      cut -d' ' -f1,3 "$f.plain" | diff -u "$f.adapter" -
      ;;
  esac
  echo
}

corpus() {
  local i n variant count
  build client tests/solver/main.lyr
  build solver tono/main.lyr
  cat tests/elaboration/solver.jsonl tests/solver/adjacent.jsonl > "$d/scenarios"
  { printf A; cat "$d/scenarios"; } | "$d/client" > "$d/a.frames"
  "$d/solver" < "$d/a.frames" > "$d/a.out"
  { printf B; cat "$d/scenarios"; printf '\0'; cat "$d/a.out"; } |
    "$d/client" > "$d/b.frames"
  "$d/solver" < "$d/b.frames" > "$d/b.out"
  { printf R; cat "$d/scenarios"; printf '\0'; cat "$d/a.out" "$d/b.out"; } |
    "$d/client" > "$d/report"
  cmp tests/solver/report.txt "$d/report"
  tail -1 "$d/report"
  n=$(wc -l < "$d/scenarios")
  test "$n" -le 256
  for variant in plain group; do
    for ((i=0; i<n; i++)); do
      {
        printf '%b\0\0\0' "\\0$(printf '%03o' "$i")"
        cat "$d/b.frames"
      } > "$d/selected"
      "$d/$variant" < "$d/selected"
    done > "$d/$variant.lines"
    cut -d' ' -f1,3 "$d/$variant.lines" | diff -u tests/solver/kernel.txt -
  done
  diff -u "$d/plain.lines" "$d/group.lines"
  count=$(awk 'END {print NR}' "$d/plain.lines")
  echo "Identical sizes and verdicts for $count replays"
}

tags() {
  local call
  # Split the same input range into batches within the evaluator step limit.
  for call in 'short ()' 'rows 5 81 0' 'rows 5 162 81' 'rows 5 243 162' \
              'rows 12 4 0' 'rows 13 4 0' 'rows 19 4 0' 'rows 20 4 0' \
              'rows 21 4 0' 'rows 39 4 0' 'rows 40 4 0' 'rows 41 4 0'; do
    sed "s/-> all_rows ()/-> $call/" "$x/tags.lyr" > "$d/batch.lyr"
    "$lyr" exec --dialect full "$d/batch.lyr" > "$d/batch"
    tail -1 "$d/batch" | grep -Fxq 'value ()'
    sed '$d' "$d/batch"
  done > "$d/tags"
  "$lyr" exec --dialect full --native "$x/tags.lyr" > "$d/tags.native"
  { cat "$d/tags"; echo 'value ()'; } | diff -u - "$d/tags.native"
  # Count mismatches seen only by the tags, then ones already visible by key.
  # The unstable sort may legitimately return any permutation within ties.
  awk '
    NF != 6 || $3 !~ /^(same|tag)$/ || $4 !~ /^(same|tie)$/ ||
    $5 !~ /^(same|tag)$/ || $6 !~ /^(same|tag|key)$/ {exit 1}
    {
      group = $1 < 6 ? 0 : 1
      count[group]++
      sort[group] += $3 == "tag"
      dedup[group] += $5 == "tag"
      retain[group] += $6 == "tag"
      keys[group] += $6 == "key"
    }
    END {
      for (g = 0; g <= 1; g++)
        print count[g], sort[g], dedup[g], retain[g], keys[g]
    }
  ' "$d/tags" > "$d/counts"
  diff -u - "$d/counts" <<'COUNTS'
364 348 270 132 196
32 32 16 27 5
COUNTS
  grep -E '^2 0 tag (same|tie) tag tag$' "$d/tags"
  echo 'inputs, extra sort, extra dedup, extra retain, retain by key'
  cat "$d/counts"
  awk '$4 == "tie" {n++} END {print n+0, "legal changes of tie order"}' "$d/tags"
}

if [[ $# == 0 ]]; then set -- {4071..4078}; fi
for issue in "$@"; do
  echo "Running #$issue"
  case "$issue" in
    4071) search ;;
    4072) window ;;
    4073) mutate ;;
    4074) phases ;;
    4075) rotation ;;
    4076) costs ;;
    4077) reuse ;;
    4078) rules ;;
    sharing) sharing ;;
    tags) tags ;;
    *) echo "Unknown experiment $issue" >&2; exit 2 ;;
  esac
  echo "PASS #$issue"
done
