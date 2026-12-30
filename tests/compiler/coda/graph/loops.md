# Loop bounds in suite 52

These [pass tests](README.md#passes) check [scalar evolution](../../../../coda/graph/bounds.md#scalar-evolution) of loop inputs, comparing rewrites in [bounds.txt](bounds.txt) and `lane_gap` in [passes.txt](passes.txt) with results/traps in [actions.txt](actions.txt) and Wasm instruction counts in [steps.txt](steps.txt).

- **[Progressions](modules/progressions.coda)**: `stride 0` reads indices `1, 4, 7, 10`, adds 4 each time, returns `12` and `25` (load stays). `side` (second seed) and `wrap` (from `-3` by `+4`, low bits `01`, cannot hit `-1`, traps at `1`; seed `-5` hits `-1` and exits) check failing traps. [lane_gap.coda](modules/lane_gap.coda) copies 4 words ahead safely in groups of 4 while 1 word ahead carries previous stores; both yield `9` at byte 48 after 12 rounds.
- **[Coupled steps](modules/coupled_steps.coda)**: `climb` keeps `second = 4*first + 3` (limit 15 reaches byte 59, exits 63); `down` forces `≥ 8` steps from 31 (exit `< 16`); changing limits, wrapping inputs, and differing rates keep traps/differences. In [stretched.lyr](stretched.lyr), `i4095` fills the recurrence table across 32 loops (both last-loop differences are 0); one extra input still folds the first difference.
- **[Seed ranges](modules/seed_ranges.coda)**: `slice` starts in `[0, 3]` stepping by 3 to `[9, 16]` (2–6 turns; companion `≤ 25` in body, `≥ 13` on exit); `back` exits in `[1, 8]`; `middle` (extreme seeds hit limit, intermediate wraps) and `under` keep traps; `related` keeps `4*first + 3` across wrap; `offset` (independent) and `choice` (two jumps from one switch) check differences. `j4052`'s last two inputs share seed/step and just fit 42 width slots; `j4053` overflows so neither folds.
- **[Remaining rounds](modules/remaining.coda)** & **[countdown](modules/remaining_after.coda)**: stop on the same visit; [ahead and abreast](remaining.txt) still recognize the loop. [remaining_actions.txt](remaining_actions.txt) tests early exit, shared zero, trap, and nested loops; `observed` reduces `0 + 1 + 2 + 3` to `+6`, while `remaining_index` uses XOR and keeps the ascending index ([rule](../../../../coda/graph/reduction.md#a-counter-that-only-stops-the-loop)).
- **[Step distances](modules/step_distances.coda)**: `window` (gap 11, step 4 -> 3 turns, bytes `4..15`); `tail` (gap 12: unsigned `-13` reaches max word in 3 turns, `-12` wraps limit to 0 and skips body); `slip -12` (gap 11) wraps on step 3 and traps on visit 4; `moving` and `choice` keep traps/distinct counts.
- **[Relative indices](modules/relative_indices.coda)**: `bytes` (4 of 12 bytes per load); `rates` (diff grows by 2, exits at 11 across wrap); `past` (body-safe check traps on exit); `drift` (doubling) and `mixed` (independent) keep checks; `cross` (diffs `3, 1, -1`) traps on 3rd unsigned check.
- **[Descending counters](modules/descending.coda)**: steps down by 3 from `[23, 26]` to `[5, 8]` (5–7 turns; byte index `≥ 20` on exit, `≤ 24` in body); `slice` (`< 12` skips body); `borrow 11` (gap 11) crosses 0 and traps; `middle` (seeds 6, 9 hit 0; seed 7 wraps); `shift` (changing limit) keeps exit check.
- **[Inclusive guards](modules/inclusive.coda)**: body taken on false comparison; `through` and `back` (step 4 hits endpoint after 2 turns -> 3rd turn); `strict` (case 1 enters body); `last` (only exit fails); `top -1` and `bottom 0` run past wrap and trap (replacing inclusive endpoint by successor would lose traps).
- **[Equality exits](modules/landings.coda)**: gap 24, step 6 -> 4 turns (23 unreachable); `around` (3 steps = `2^32 + 5`); `cycle` (3 negative steps, period 4); `rewind` (exits in `1..4` after wrap); `split` (partial wrap keeps trap); independent, moving-limit, and opposite-guard checks stay. [bounds.lyr](bounds.lyr) checks all 65,536 top-byte step/distance pairs by walking one cycle per step (immediate/unreachable -> 0).
- **[Moving targets](modules/meetings.coda)**: `toward` (gap 24, steps `4` and `-2` -> 4 turns, offsets `0, 4, 8, 12`); `twice` (`2*i + 5 = j`, left `+8`, right `+3`; raising right to `4` makes gap 15 unreachable); `closing` (constants meet at 13); `apart`, `flee`, `masked`, `choice` (gap 4 or 8; only 8 traps), and `ordered` (5th check fails) keep traps. `miss` and `apart` (gap 6, step 4) have no exit edge but trap at counter 3.
- **[Masked limits](modules/masked_trips.coda)**: `ascending` (`≤ 3` words at `0, 4, 8`; exit `≤ 12`; test shortened bounds); `descending` (0–3 turns); `until` (target 4); `shifted` (product 0 from `-4` across wrap); `shared` (starts 4 before same product); `wider` (target 6 traps on 5th visit).
- **[Word distances](modules/word_distances.coda)**: `stripes` (`2 mod 4` excludes 0 and max word); `same` (scale diff 16; `19 -> 11` varies bit 3); `borrow` (`...001 - ...100 = ...101`); `fork` (allows 0); `moving` (`+13` vs. `+5` stays `5 mod 8`); `catch` (gap 8 meets in 1 turn); `ordered` and `independent` keep checks.

## Short copies

Compare [short_copies.coda](modules/short_copies.coda) with [short_copies_less.coda](modules/short_copies_less.coda) (`ahead abreast`), [pass requests](remaining.txt) ([threshold](../../../../coda/graph/checks.md#short-loops)), [remaining_actions.txt](remaining_actions.txt), and [vectors.txt](vectors.txt). `seven` (shared base: `-8` stores 7 words, `-7` wraps limit to 0 -> 0 words) and `down` drop vector copies; `eight`, `reversed` (wrap yields long loop), and `fork` (two switch starts) keep vectorization. `early` saves `≤ 3` comparisons (dropped); `keep` reaches 4 (kept); `checked` needs 8 rounds for a check alone and still traps on round 7.

## Bounded ends

[bounded_copies.coda](modules/bounded_copies.coda) and [bounded_copies_less.coda](modules/bounded_copies_less.coda) cover [entry intervals](../../../../coda/graph/checks.md#short-loops): `both` (min start 8, max limit 15), `count` (high 3 bits give rounds), and [edits](remaining.txt) crossing the threshold (including negative scale and shift `> 31`). Keep vector copies for `larger` (reaches 8) and `crossing` (`masked 0 - 1` wraps). Check [remaining_actions.txt](remaining_actions.txt) and [vectors.txt](vectors.txt); the last check in `test` fails at 18 and passes at 19.

## Cyclic gaps

Compare [cyclic_gaps.coda](modules/cyclic_gaps.coda) with [cyclic_gaps_less.coda](modules/cyclic_gaps_less.coda) (`ahead abreast`), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), and [vectors.txt](vectors.txt):

- `seven` ([clipped difference](../../../../coda/graph/checks.md#short-loops) `≤ 7` rounds) and `relative_split` (counts `2, 1, 0, 0`) drop vector copies.
- `small` (`2 * (-4..-1) + 8` = `0..6`) drops; `split` (`+7` wraps to max word) keeps vector copy.
- `before` (gap `-127..0`, misses `1..15` including equal starts); `both` tests reverse order only; `cyclic_wide` (`(9 - 2^30)*x`, first positive gap `36` at `x = 4`); `crossing` (`+1` byte tests both directions); `wrapped` (second stream in `-7..0` can trap).
- [distances.lyr](distances.lyr) reverses either/both arcs and checks affine image and clipped interval on every word of short arcs.

## Relative gaps

Compare [relative_gaps.coda](modules/relative_gaps.coda) with [relative_gaps_less.coda](modules/relative_gaps_less.coda) (`ahead abreast`), [edits](remaining.txt), [remaining_actions.txt](remaining_actions.txt), and [vectors.txt](vectors.txt):

- `separate` (`8*x` vs. `9*x + 16`, `x ∈ 0..127`, gap `≥ 16`); `later` (min gap 4 -> forward guard); `prior` (reverse guard); offset `-1` crosses zero -> both guards.
- `shared` (stream `i` starts at `(24 + i)*x + 16*i + i*i`, consecutive gap `≥ 17`, no tests; 1,024 turns at `x = 0` and `127` return first word `1`).
- For `x ∈ 0..3`, `shorter` (`x + 4`) and `down` (`7 - x`) drop copies, `longer` (`x + 5`) keeps one, and `stop` reaches early exit in `≤ 3` rounds.

## Bounded addresses

Compare [bounded_lanes.coda](modules/bounded_lanes.coda) and [bounded_lanes_less.coda](modules/bounded_lanes_less.coda) (`abreast`), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), and [vectors.txt](vectors.txt). [distances.lyr](distances.lyr) checks circle intersection for shifts `1..17`.

- `apart` (min gap 16; `-1` byte needs test), `touch` (max gap 0), `forward` (gap `0..14`, forward test only), `reverse` (reverse test only).
- `wrap`: gap always in `1..15` -> scalar only; starting at `-22` (`15..29`) needs a test; `-23` (`16..30`) needs none.
- `unknown` (`19, 0` -> addresses `18, 23`): byte `9` moves 5 bytes per overlapping copy to byte 58; load at 55 reads `9` in its high byte.
- `bands`: 11 streams in 128-byte intervals spaced 4,096 bytes apart (0 of 55 pairs need tests); 1,024 turns with `0..10` give word `1` at `+160` bytes (`0` for 4 turns).

## Masked addresses

Compare [masked_lanes.coda](modules/masked_lanes.coda) and [masked_lanes_less.coda](modules/masked_lanes_less.coda) on [flat.txt](flat.txt) and [vectors.txt](vectors.txt). `aligned` (4 clear low bits), `shared` (2 clear bits, scale diff 4), and `tagged` (16 bytes apart mod 32 despite low fields 31) drop overlap tests; `near` (gap 4) still carries `9`; `difference` (`4 * (...11)`) has low 4 bits `12`. In `many`, alignment drops all 55 hazards (2 clear bits on address 5 restores 10 tests); timing exports `many` alone (`ranges dead abreast`), 1,024 turns with `4097*i` (`i = 0..10`) -> `1`, with `i` -> `11` (4 turns take scalar path).

## Shared tests

[lane_tests.coda](modules/lane_tests.coda) tests run-time guards from [`abreast`](../../../../coda/graph/vectors.md#loops-in-lanes) on [flat.txt](flat.txt) and [vectors.txt](vectors.txt) (`through_passes` in [requests.lyr](requests.lyr) keeps vectorization separate): `copies` shares one distance (`+4` bytes needs another test); `orders` tests both directions on pair 2 (`16 4 0` gives `4`, vs. `5` if first only); `clash` separates distances `16,384` apart sharing a hash (`16 16384 4` gives `1`, vs. `3` if dropped). In `forty`, the last pair duplicates `(194 - 185)*x = (185 - 176)*x` on a full table (`117 -> 118` yields 41 distinct tests -> scalar, like `independent` with 55).

In [directions.coda](modules/directions.coda) ([directions_less.coda](modules/directions_less.coda)), `facing` combines `y - x` and `x - y` into one bidirectional test (`16 4 0` gives `5`, vs. `6` if one-way; `+4` on 4th address needs a separate test). `zigzag` (16 streams, 41 signed gaps) pairs opposites into 20 bidirectional + 1 single test; replacing multiplier `24` with `94` exceeds code-growth limit so only `facing` changes.

## Equal starts

In [in_place.coda](modules/in_place.coda) ([in_place_less.coda](modules/in_place_less.coda)), `together` starts both inputs equal (17 rounds -> last word `4`, no distance test). `update` and `wide` use the vector loop at equal starts and scalar for `±4`-byte gaps: on zeroed memory, `update 17 0 0` writes `7` over `1` then adds `2`; `+4` on arg 2 carries increments to `19`; `+4` on arg 1 overwrites with `1`.

## Path differences

In [path_differences.coda](modules/path_differences.coda) ([path_differences_less.coda](modules/path_differences_less.coda), [bounds.txt](bounds.txt), [arithmetic.txt](arithmetic.txt)), `guarded` computes `9*x + 16` and `8*x` before `x < 8`, proving diff in `16..23` (`8` traps, `-1` returns `-1`; limit `9` or second limit `23` keeps both tests). Joining `0` and `7` or subtracting scales `0x80000000` and `0x7fffffff` (`+16`) gives the same bound; `negative` (scales `8, 9`) gives `7 - (x & 7)`; `split` (`6 - ...`) reaches `0xffffffff`; `independent` keeps distinct inputs. In `loop`, seed adds `16 + (seed & 7)` (low 3 bits clear after 3 rounds; compare [steps.txt](steps.txt) at 0, 7, 8 rounds; time by exporting `loop` with `8,388,607`).

## Recovered bases

[`share`](../../../../coda/graph/shorter.md#recovering-a-base) rewrites `(9*x + 16) - 8*x` to `x + 16`, removing both products and the subtraction (check 7 and 8 rounds in [steps.txt](steps.txt)). In [recovered_bases.coda](modules/recovered_bases.coda) ([recovered_bases_less.coda](modules/recovered_bases_less.coda), [bounds.txt](bounds.txt), [arithmetic.txt](arithmetic.txt)), `root` reuses the original input twice; `back` uses scales `-1, -2`; `part` keeps division/trap; `live` tests extra readers and `±4095, ±4096`; `wide` (scale diff `2^32 + 1`) shifts high half from `1` to `4` when low half is `3`.

## Entry turns

In [entry_turns.coda](modules/entry_turns.coda) ([entry_turns_less.coda](modules/entry_turns_less.coda), [bounds.txt](bounds.txt), [remaining_actions.txt](remaining_actions.txt), [steps.txt](steps.txt)), `rise` (`x ∈ 0..7`, `8*x` to `9*x + 4`, diff `4..11`, step 3 -> 2–4 turns; last load `≤ 12`, exit `≥ 8`) and `fall` (inclusive `12 - x`, step `-2` -> 3–6 turns) drop both checks (tightening by 1 keeps them). `split` (`3 - x` ends at 3), `closed` (inclusive -> 4), `wrapped` (gap `9..16`, at `x = 0` seed `-8` to limit `1` traps on exit), `overflow 7` (`-8` to `-1` by 2 wraps -> 5th body visit), and `other` (independent). [distances.lyr](distances.lyr) checks 4 corners of sampled interval pairs for steps `1..17` (including 0 turns).

## Unavoidable dependences

In [blocked_pairs.coda](modules/blocked_pairs.coda) ([blocked_pairs_less.coda](modules/blocked_pairs_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [vectors.txt](vectors.txt)), `tight` (`8*x` vs. `10*x + 1`, `x ∈ 0..7`, gap `1..15`) always fails the vector test -> scalar (`alias` and `edge` shift by `±1` admitting `0` or `16` and keep copies). `odd` (`2*x - 7` crosses 0, always odd -> scalar; `equal` adds 1), `reverse` (gap `-15..-1`), `bands` (`0..7` vs. `8..15` -> scalar; `loose` shifts `+1` admitting `16`). [distances.lyr](distances.lyr) checks 4 orientations of 3,025 interval pairs (24,200 cases).

## Strided gaps

In [spaced_gaps.coda](modules/spaced_gaps.coda) ([spaced_gaps_less.coda](modules/spaced_gaps_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [vectors.txt](vectors.txt)), `apart` (`8*x + 16` vs. `41*x`, `x ∈ 0..7`, gap `33*x - 16` jumps `-16` to `17`) needs no test; `near` (scale `39` admits `15`) keeps forward test; `back`/`close` swap addresses; `same` (gaps `0, 17`); `fixed` (start `16`). `wide` (gap `(2^30 + 3)*x`: overflows width; at `x = 4`, gap `12` carries word 36 bytes; no `-15..-1` -> forward test only; masking to low 2 bits in [remaining.txt](remaining.txt) gives only gap `0`; check trap at `x = 1`).

Suite 52 runs [distances.lyr](distances.lyr) twice: empty input checks interval pairs from [samples.lyr](samples.lyr) plus 282,880 progressions (starts `-64..63`, magnitudes `0..64` both directions, steps `1..17`) against `1..15`; byte `a` checks affine extrema, exit steps, [wrapped gaps](#wrapped-gaps), and [independent strides](#independent-strides).

## Trip peaks

`ahead abreast` on [trip_peaks.coda](modules/trip_peaks.coda) ([trip_peaks_less.coda](modules/trip_peaks_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [vectors.txt](vectors.txt)) keeps 5 of 10 copies: `fall` (`-7*x` to `7 - 8*x`, `x ∈ 0..15`, `≤ 7` rounds), `rise` (only `x = 0` enters, `0..7`; `edge` limit 8 keeps copy), `early` (`≤ 3` rounds) vs. `late` (4 keeps copy), `high` (shifts `-16..-1` to `0`), `middle` (`2*x - 8` to `x + 4`, wraps to 0 at `x = 4` -> 8 rounds), `before` (`6 - 2*x` to `11 - x`, `x ∈ 0..7`, max 8 at `x = 3`; `-1` drops copy), `even` (doubled scales `4, 0 mod 2^32`, `≤ 7` even / `≤ 5` odd), `twice` (spans `> 1` word -> keeps copy). [distances.lyr](distances.lyr) tests 10,000 scale/offset pairs across widths `0..17` (180,000 cases).

## Ordered trip bounds

`ranges dead` on [peak_turns.coda](modules/peak_turns.coda) ([peak_turns_less.coda](modules/peak_turns_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [steps.txt](steps.txt)): `rise` (`x ∈ 0..15`, `-x` to `2x + 7`, diff `3x + 7`, only `x = 0` enters -> max 7), `down` (reverse), `closed`/`below` (inclusive, advance limit by 1), `steps` (step 3 -> `≤ 3` visits), `alternate` (even inputs only, gap `≤ 49` at `x = 14`), `wide` (arc covers word, max positive diff 7), `skip` (0 entries -> bounds `[0, 1]` because upper 0 discards proof). Traps kept: `independent` (`0, 1` reaches visit 8), `unsafe` (`x = 0`: `7 -> 5 -> 3 -> 1` wraps). [distances.lyr](distances.lyr) verifies short-arc and whole-circle quotient/remainder counts when exit fits.

## Exit residues

`ranges dead` on [aligned_turns.coda](modules/aligned_turns.coda) ([aligned_turns_less.coda](modules/aligned_turns_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [steps.txt](steps.txt)): `rise` (`x ∈ 0..15`, `x - 24` to `3x - 46`, always even -> step 2 lands exactly even at max word), `down` (to 0), `closed`/`below` (adjust inclusive limit first), `spare` (step 4, gap `3 mod 4`, needs 1 spare unit), `six` (step 6, even gap -> overshoots `0, 2, 4`; at `x = 15`, gap 8 uses all 4 spare units), `masked`, `separate`, `literal`. Traps kept: `unsafe` (`x = 15`, step 2 across gap 7 wraps -> visit 5 traps), `short` (gap 6, step 4 needs 2 spare units, has 1 -> visit 3 traps). [distances.lyr](distances.lyr) tests steps `1..64` against residues mod `1..64` (8,128 combinations, exact and `-1` spare) plus steps `2^31` and `2^32 - 2`.

## Unsigned order

`ranges dead` on [word_order.coda](modules/word_order.coda) ([word_order_less.coda](modules/word_order_less.coda), [remaining.txt](remaining.txt), [arithmetic.txt](arithmetic.txt), [steps.txt](steps.txt)): for `a <u b`, min positive part of `b - a > 0` proves true, max `0` proves false ([distances.lyr](distances.lyr) checks both extrema on the 180,000 [trip-peak](#trip-peaks) inputs; max also bounds [scalar trips](#ordered-trip-bounds)). `tight` (`9x < 8x + 8` on `0..7`), `touch` (`8x + 7` ties at 7), `never` (false), `branch` (true arm restricts `0..7`), `upper` (`-7..-1`; edits also compare literals), `wrap` (both alternate halves together), `jump` (split at `x = 2`), `middle` (`2x - 12` vs. `x - 8` fails at `4, 5`), independent/`x + 1 < x + 2` kept, `loop` (`8x < 9x + 16` drops trap and products).

## Minimum trip counts

`ranges dead` on [least_turns.coda](modules/least_turns.coda) ([least_turns_less.coda](modules/least_turns_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [steps.txt](steps.txt)) combines [exit fits](#exit-residues) and both [unsigned-order](#unsigned-order) extrema to tighten [counts](#ordered-trip-bounds): `rise` (`7x - 28` to `8x - 26`, `x ∈ 0..15`, both wrap between 3 and 4, gap `x + 2` -> exit in `2..17`), `down`, `closed`/`below`, `stride` (`1..9`), `alternate` (gap `x + 7`), `wide` (even `2^31 + 7`, odd `7`, step `2^30` -> 3 or 1 visits). Exit checks stay for independent bases, `miss` (`x = 3`: limit wrapped, seed not), and `touch` (equal at odd inputs). [distances.lyr](distances.lyr) checks exact corner counts on short arc vs. whole circle.

## Wrapped gaps

In [wrapped_gaps.coda](modules/wrapped_gaps.coda) ([wrapped_gaps_less.coda](modules/wrapped_gaps_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [vectors.txt](vectors.txt)), `apart` (`(9 - 2^31)*x`, `x ∈ 0..7`: even gaps `0, 18, 36, 54`, odd far apart -> no test), `near` (coeff `-2`: gap 14 at `x = 2` -> forward test), `back`/`close`, `even`, `fixed`, `high` (`-8..-1`), `last` (`7 * 613566757 = 2^32 + 3` -> gap 3), `miss` (scale `+2` -> 17). [distances.lyr](distances.lyr) checks widths `0..17` with 64 scales near `1/2, 1/3, 1/4, 1/7` of modulus, offsets `-16..15`, and 6 whole-word period inputs.

## Independent strides

In [separate_steps.coda](modules/separate_steps.coda) ([separate_steps_less.coda](modules/separate_steps_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [vectors.txt](vectors.txt)), `apart` (`32..38` vs. 8 values from 16 spaced by 38: `16` or `54`, gap `≥ 16` -> no test); `near` (spacing 37 admits `53`, gap `15` -> forward test); `back`/`close`; `fall` (down from 54); `cross` (from `-1` across 0); `high` (forced high bits); `over` (multi-wrap, input 4 -> `48`, gap `10`) and `almost` (enlarged window overflows) keep both orders. [distances.lyr](distances.lyr) checks dense widths `0..15` vs. 4 addresses from `-40..23` (spacing `1..40`) plus an exact `2^32`-byte window.

## Stepped inputs

With `K = 2^30`, [stepped_turns.coda](modules/stepped_turns.coda) ([stepped_turns_less.coda](modules/stepped_turns_less.coda), [remaining.txt](remaining.txt), [remaining_actions.txt](remaining_actions.txt), [steps.txt](steps.txt)) masks `x` with `60` (`K*x = 0 mod 2^32`): `short` runs `(K - 1)*x` to `(K + 2)*x + 7` (7 turns at `x = 0`, else skipped -> drops `< 7` check); `loose` (mask 62 admits `x = 2`, 13 turns -> 8th traps).

- `down` (reverse), `high` (`-61, -57, ..., -1`), `join` (`8*k` and `8*k + 4` keep 2 clear bits; `either` `+2` leaves 1 -> keeps check), `path` (limit 64 on entering arm, else `-1`).
- `rise` (`7*x - 112` to `8*x - 110`, both wrap between `12` and `16`, gap `x + 2 > 0`), `closed`, `always`; `miss` (only upper wraps at 12 -> loop skips, post-loop check traps).
- `gap` (diff `x + 7 ≤ 67`; lowering strict bound `68 -> 67` keeps comparison).

[distances.lyr](distances.lyr) checks 8,192 progressions (steps `2..256`, near 0 or max word) and mismatched lower bounds.

## Masked bases

In [indexed_gaps.coda](modules/indexed_gaps.coda) ([indexed_gaps_less.coda](modules/indexed_gaps_less.coda), [bounds.txt](bounds.txt), [remaining_actions.txt](remaining_actions.txt), [vectors.txt](vectors.txt)), `apart` (`x & 28`, gap `5*x`, first positive `20` -> no test); `near` (`x & 30`, `x = 2` -> gap `10`) and `dense` (quotient admits `2`) keep forward tests; `back`, `fixed`, `wrap` (`+2^31`), `high` (`-29..-1` step 4 -> `5*(x + 1)` in `-140..0` step 20), `cross` (`5*x - 32` hits `-12, 8` -> both orders). Length tests (like [stepped inputs](#stepped-inputs)): `short` (0 or 7 turns) and `flat` (`2^30 * masked = 0`, limit 7) drop copies; `edge` (`2` possible) and `eight` (8 turns) keep them.

## Address steps

In [address_steps.coda](modules/address_steps.coda) ([address_steps_less.coda](modules/address_steps_less.coda), [bounds.txt](bounds.txt), [remaining_actions.txt](remaining_actions.txt), [vectors.txt](vectors.txt)), `apart` (`x ∈ 32..38` step 2 vs. `16 + 19*(b & 14)` -> `16, 54`, gap `≥ 16` -> no test); `near` (scale `18` -> `52`, gap `14`); `loose` (mask `15` -> `35` on either side); `back`, `fall`, `high` (`-15` step 2), `wrap` (`19 - 2^31`, step `38`), `zero`, `mixed` (matching masks, independent inputs: `2, 0` -> `70, 56`; [common stride](dependences.md#common-strides) drops forward order), and `over` (`b = 4` wraps to `48`).
