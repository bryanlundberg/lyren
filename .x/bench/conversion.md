# Dependent conversion

[These inputs](conversion.lyr) for [#6847](https://github.com/ubugeeei-prod/lyren/issues/6847)
separate three kinds of work. The [nested pair](../../tests/compiler/evidence/usages.md#nested-pair-types)
has 128 fields of type a between a and z. The negative case changes only
the last type from a to t. Each level of the path body uses the same value
twice, as in `f v v`. Changing the last p to q preserves both endpoints
and breaks reflexivity inside the path.

These are inputs to the raw checker. For `lyr check --dependent`, prepend
`let env.core.(num.(nat), universe.(type))` to a pair or
`let env.core.(num.(nat), proof.(refl))` to a path on a line of its own.
That moves the reported byte offsets by 42 and 39 respectively.

## Measurements

Native macOS arm64, one process at a time, C0 wide without Coda.
Both builds give the same status and bytes. A successful check is silent.
The last column gives the number of records allocated and the high-water
mark in live 20-byte records, including kernel scratch.

| Source | Verdict | C | S | P before | P after | Hits | Records / peak |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| pair | yes | 7/0 | 512/0 | 0/0 | 0/0 | 0 | 4480 / 4218 |
| pair-late | E37@2431 at v | 3/0 | 258/0 | 0/0 | 0/0 | 0 | 3033 / 2771 |
| path4 | yes | 469/264 | 1898/614 | 120/88 | 44/12 | 12 | 1769 / 1166 |
| path8 | yes | 942/613 | 4623/1128 | 2040/1976 | 92/28 | 28 | 4388 / 3444 |
| path-late | E38@357 at refl | 82/44 | 2514/369 | 16/0 | 16/0 | 0 | 3107 / 3089 |

C, S and P give total requests / repeats of the same ordered records
since the last arena rewind or write to the round counter. C counts
nontrivial calls to `convertible`. S counts substitutions with a nonempty
environment. These repeats alone do not prove that a result can be reused.
P counts visits to two applications under a nonempty dimension pairing,
including hits. The pairing is part of the key. A hit skips both children.
See [the walk](../../lyren/compiler/dependent/composition.lyr) and
[probes 46–49](../../tests/compiler/evidence/mutations.md) for the limits
on reuse. The negative path has no such hit. Counts refer to the whole
check, including any kernel replay.

## Reproduce

Run `./x boot` first. In Bash from the repository root, build the ordinary
checker and two copies with [trace output](conversion_probe.lyr). The walk
control routes applications through the original shared-record check,
which has no slot there for applications. Only the private joined source
changes. Keep traces out of timing runs.

```bash
set -eo pipefail
lyr=$(cat .work/boot-path)
b=$(dirname "$lyr")
t="$b/workspace-tools"
u=$(mktemp -d .work/conversion.XXXXXXXX)
printf 'Probe directory %s\n' "$u"
"$lyr" build --dialect full .x/bench/conversion.lyr --out "$u/make"
bash .x/join.sh --tools "$t" lyren/compiler/dependent/main.lyr > "$u/plain.lyr"
sed '/^let env\./d' .x/bench/conversion_probe.lyr > "$u/hooks.lyr"
sed '
  /^let {super} store32 :/ {
    n
    s/put4 (b, p, n)/observed_store b p n/
    r '"$u"'/hooks.lyr
  }
  /:= store32 b 20 (p + 20);/a\
        let _ := observe 78 p kind 0;
  /^let {super} convertible :/,/^$/ {
    /let depth .*:= arena.enter b;/i\
      let _ := arena.observe 67 0 x y;
  }
  /^let {super} subst :/,/^$/ {
    /let kind := tag_of b term;/i\
      let _ := arena.observe 83 env term 0;
  }
  /:= arena.store32 b (root + 4) (visits + 1);/a\
        let _ := arena.observe_match env x y kind;
  /^let match_application :/,/^$/ {
    s/| true  -> true/| true  -> (let _ := arena.observe 72 env x y; true)/
  }
' "$u/plain.lyr" > "$u/probe.lyr"

# Count the same hooks in a build that always visits both children.
sed '/when kind = 10 -> match_application b root env x y/s/-> match_application .*/-> match_shared b root env x y kind/' \
  "$u/probe.lyr" > "$u/walk.lyr"
test "$(grep -c 'when kind = 10 -> match_shared b root env x y kind' "$u/walk.lyr")" = 1
for mode in plain probe walk; do
  "$t/c0_wide" < "$u/$mode.lyr" > "$u/$mode.b0"
  case $(uname -sm) in
    "Darwin arm64")
      "$t/darwin_arm64" < "$u/$mode.b0" > "$u/$mode.o"
      xcrun ld -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$(xcrun --show-sdk-path)" -lSystem -o "$u/$mode" "$u/$mode.o" ;;
    "Linux x86_64")
      "$t/lower" < "$u/$mode.b0" > "$u/$mode"
      chmod u+x "$u/$mode" ;;
    *) exit 2 ;;
  esac
done
for name in pair pair-late path4 path8 path-late; do
  "$u/make" "$name" > "$u/source"
  : > "$u/want"
  expected=0
  case $name in
    pair-late) expected=1; printf 'E37@2431\n' > "$u/want" ;;
    path-late) expected=1; printf 'E38@357\n' > "$u/want" ;;
  esac
  for mode in plain walk probe; do
    code=0
    trace="$u/$name.$mode"
    "$u/$mode" < "$u/source" > "$trace" || code=$?
    test "$code" = "$expected"
    sed '/^#/d' "$trace" | cmp - "$u/want"
    if test "$mode" = plain; then continue; fi
    printf '%s %s ' "$name" "$mode"
    awk '
      $1=="#R" { epoch++ }
      $1=="#N" { if (!nodes) base=$2; nodes++; if (peak<$2) peak=$2 }
      $1=="#H" { hits++ }
      $1~/^#[CSP]$/ {
        n[$1]++
        if (seen[epoch,$0]++) repeated[$1]++
      }
      END {
        if (!nodes || !n["#C"] || !n["#S"]) exit 1
        printf "C=%d/%d S=%d/%d P=%d/%d H=%d N=%d peak=%d\n",
          n["#C"], repeated["#C"], n["#S"], repeated["#S"],
          n["#P"], repeated["#P"], hits, nodes, 1+(peak-base)/20
      }' "$trace"
  done
done
test "$(grep -c '^#P ' "$u/path8.probe")" -lt "$(grep -c '^#P ' "$u/path8.walk")"
grep -q '^#H ' "$u/path8.probe"
test "$(grep -c '^#H ' "$u/path8.walk")" = 0
```
