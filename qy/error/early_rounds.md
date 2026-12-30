# Rounds 1 to 9

Changes and findings from the first nine rounds. [history.md](history.md) holds the
summary tables for all rounds and covers rounds 10 onward.

## Round 1, 25 December 2026

At `9232266`, using the initial rubric with middle-model judges and small repairers:

- *Action* rewarded concrete false advice; three judge pairs were 2 apart.
- Bare `Rejected by the type check` left *cause* (names a kind of mistake) and *words*
  (known vocabulary) ambiguous.
- *Place* did not state whether to reward the rule-breaking text or the text to edit.
- [replay](replay.lyr) initially tracked only repaired vs broken. Programs that printed
  the right output by deleting the faulty step now count as a *detour*, and round 1
  results were recomputed.
- Wrong messages hurt repair: 7/18 repaired with a wrong message, 12/18 with none,
  14/18 with the compiler, and 18/18 with clear messages.

## Round 2, 25 December 2026

Expected: *action* ~0 on wrong messages with no pair 2 apart, and fewer splits on
*cause* and *words*. Rubric changes: *action* tests following advice to the letter; a
check name counts as a mistake kind (*cause*) but not known words (*words*); *place*
accepts both locations; *focus* counts findings and helpful lines.

All expectations held, but *focus* and *place* fell below 0.80:

- "Every line of it helps" made half the judges grade whether false help helps
  (*action*/*truth*).
- "Another part of the same step, clause or type" left step size vague.
- *Words* reached perfect agreement but gave wrong messages full marks because it judged
  phrasing alone.

## Round 3, 25 December 2026

Expected: *place* and *focus* >= 0.80, and *words* = 0 on wrong messages. Changes:
*words* = 0 when *cause* = 0; *focus* counts only findings and repeated lines; *place*
specifies the caret, smallest enclosing expression, and missing-token targets.

Every criterion reached >= 0.85 on both sets, but dropping "the text that breaks the
rule" cut clear messages on *place* from 2.00 to 1.50, with one pair 2 apart.

## Round 4, 25 December 2026

At `9ff8383`. Expected: *place* >= 1.90 on clear messages, agreement > 0.80, and no
pair 2 apart. Only change: *place* counts rule-breaking text alongside text to change.
All held, ending the rubric loop. Remaining observations:

- Main had moved: `unproved_index` changed from `Not checked yet` to
  `Rejected by the effect check`. Four new repairers ran, giving two attempts per
  message: 24/36 none, 15/36 wrong (4 detours), 29/35 compiler (3 detours), 36/36 clear.
- One reversal: on `missing_semicolon`, the compiler scored below the wrong message but
  had one detour vs all broken. Its three misleading findings justify the low score.
- Judges still split on whether "to the letter" allows substituting `x` and `y` in
  `write div x y`, and whether naming a similar identifier requests an edit.
- *Focus* now isolates multi-finding diagnostics (here only the compiler).
- The comment in `unproved_index` can be read as if the last index were 2 (no repair
  failed; reword only when changing the case, since that voids repairs).

Worst compiler messages (of 24): `missing_semicolon` 3 (`Expected ) to close the group`
a line early plus two later findings), `missing_argument` 8 (`Not checked yet:
unsupported expression`), and `unproved_index` 8 (`Rejected by the effect check`, no
mention of bounds). Thirteen of 18 cases say only `Rejected by the ... check` (11 still
score 14 for right place, truth, and single finding), and none has a help line.

## Round 5, 25 December 2026

First message round (rubric, cases, and controls unchanged). The compiler now prints the
checker's [reason](../../lyren/elaborate/README.md#reasons) behind the check name, and a
missing `;` or `=` for `:=` produces one finding at its location.

| Expected (compiler messages) | Result |
| --- | --- |
| *Cause* >= 1.80 on both sets | 1.79, 1.83 (missed tune by 1 score) |
| *Words* >= 1.50 | 1.08 on both sets (missed) |
| *Action* >= 1.00 | 1.20, 1.16 |
| *Place*, *truth*, *focus* do not fall | *Truth* 1.83 -> 1.75 on held (1 score); others held |
| No case below round 4 | Met |
| Four named cases gain >= 8 | Gained 9 to 21 |
| `unclosed_group` stays 12 (unchanged) | 16 |
| >= 32/36 repairs work | 34 |

Compiler totals (of 24), mean 12.6 -> 19.4 (clear 22.9):

| Case | R4 | R5 | Case | R4 | R5 | Case | R4 | R5 |
| --- | ---: | ---: | --- | ---: | ---: | --- | ---: | ---: |
| missing_semicolon | 3 | 24 | misspelled_name | 14 | 21 | missing_field | 14 | 18 |
| equals_in_let | 12 | 24 | hidden_effect | 13 | 20 | mixed_widths | 14 | 18 |
| missing_argument | 8 | 18 | unclosed_group | 12 | 16 | endless_recursion | 14 | 16 |
| unproved_index | 8 | 17 | missing_case | 14 | 20 | division | 17 | 18 |
| comma_arguments | 14 | 22 | unopened_option | 14 | 20 | moved_value | 14 | 19 |
| capital_type | 14 | 21 | escaped_task | 14 | 19 | wrong_argument | 14 | 19 |

Findings:

- Unchanged `unclosed_group` gained 4 across six new judges, so gains <= 4
  (`missing_field`, `mixed_widths`, `endless_recursion`, `division`) are within noise.
- *Words* gave 1 to every message prefixed with `Rejected by the ... check` (1 pt per
  judge across 13 cases).
- Two hints cost *truth*: `or write / diverge` (missing countdown) and `or write / fail
  bounds` (comment asks for 0). In `mixed_widths`, `expected u8` risks a lossy cast.
- *Action*, *cause*, and *truth* dipped just below 0.80 on one set each (whether facts
  like `A similar name is height` ask for action, and whether unnamed causes are
  complete). *Focus* was -0.02 (35/36 scores identical).
- Repairs (8 new repairers, 2x each, of 36): none 27 (+1 detour) vs earlier 24; wrong 13
  (+6 detours) vs 15 (+4); compiler 34 (0 detours) vs 29/35 (+3); clear 35 vs 36.
  Previously failing `capital_type`, `hidden_effect`, `missing_semicolon`, and
  `unproved_index` all repaired without detour. Failures: in `missing_semicolon`, one
  compiler and one clear repairer inserted `;` and deleted the next `;`; in
  `moved_value`, reading `A function that takes a ref borrows it` led to changing the
  type and writing `number (ref mine)`.

Next: drop the check-name prefix, place `/ diverge` and `/ fail bounds` after primary
fixes, note that the call stays in `moved_value`, and fix `unclosed_group` in
[recovery](../../lyren/syntax/README.md).

## Round 6, 25 December 2026

Messages only. Diagnostics with a reason drop the check-name prefix and name source text
(e.g., `Write div n 2 to round down` for `n / 2`); `/ diverge` and `/ fail bounds` come
last with conditions.

| Expected (compiler messages) | Result |
| --- | --- |
| *Words* >= 1.80 on both sets | 2.00, 1.83 |
| *Cause* >= 1.90 on both sets | 2.00, 1.83 (held miss) |
| *Truth* >= 1.85 on both sets | 1.95, 1.75 (held miss) |
| *Action* >= 1.35 on both sets | 1.54, 1.16 (held miss) |
| Mean total >= 21.5 | 22.3 (clear 22.9) |
| No case drops > 2 from R5 | `unclosed_group` -4 |
| 3 named gain >= 3, 2 gain >= 2 | Gained 5 to 8 |
| 3 unchanged cases move <= 2 | `unclosed_group` -4 |
| >= 34/36 repairs work | 36 |

Compiler totals (of 24), mean 19.4 -> 22.3:

| Case | R5 | R6 | Case | R5 | R6 | Case | R5 | R6 |
| --- | ---: | ---: | --- | ---: | ---: | --- | ---: | ---: |
| endless_recursion | 16 | 24 | missing_argument | 18 | 22 | unopened_option | 20 | 22 |
| division | 18 | 24 | escaped_task | 19 | 22 | capital_type | 21 | 21 |
| mixed_widths | 18 | 24 | misspelled_name | 21 | 24 | equals_in_let | 24 | 24 |
| moved_value | 19 | 24 | comma_arguments | 22 | 24 | missing_semicolon | 24 | 24 |
| unproved_index | 17 | 22 | missing_case | 20 | 22 | unclosed_group | 16 | 12 |
| hidden_effect | 20 | 24 | missing_field | 18 | 20 | wrong_argument | 19 | 22 |

Findings:

- Byte-identical `unclosed_group` (12, 16, 12 in R4–R6) caused all three held misses;
  without it, held means were *cause* 2.00, *truth* 1.90, *action* 1.40. No changed
  message dropped.
- *Words* gained 31 points overall (full marks on all 17 other cases). Of 31 remaining
  lost points, 21 are *action* where the compiler cannot know the exact edit (clause
  bodies in `unopened_option`, fallback in `unproved_index`, await placement in
  `escaped_task`). `missing_field` omits available field names for `height`. Compiler
  beat clear by 1–2 points in three cases.
- Repairs (of 36): none 27, wrong 14 (+5 detours), compiler 36, clear 35. Both
  `moved_value` repairs succeeded with the call unchanged.

Next: fix `unclosed_group` [recovery](../../lyren/syntax/README.md), list fields in
`missing_field`, and add cases from real sessions.

## Round 7, 25 December 2026

Only `unclosed_group` changed: a line leaving a group now
[ends it](../../lyren/syntax/unclosed.md) with the caret at the unclosed `(` instead of
reporting the enclosing block a line early:

```text
main.lyr:4:20  error[N5] This ( has no ) that closes it. Write ) behind the last thing that it should hold
  |     let sum := add (times 2 3 (times 4 5)
  |                    ^
```

| Expected (compiler messages) | Result |
| --- | --- |
| `unclosed_group` >= 20, *place* 4/4 | 22 (4/4) |
| Other 17 mean within 1.0, max move <= 4 | 22.9 in both rounds; max move 2 |
| Mean total >= 22.5 | 22.9 (clear 23.0) |
| Held *cause* >= 1.90, *truth* >= 1.85, *action* >= 1.25 | 2.00, 2.00, 1.41 |
| >= 34/36 repairs, both `unclosed_group` | 34 (1/2 `unclosed_group`) |

Findings:

- `unclosed_group` rose from 12 to 22 (missing 2 *action* points because the reader must
  choose where to close). The failed repair wrote `add (times 2 3 (times 4 5))` (valid
  syntax, wrong arity for `add`). Only `capital_type` also gained on held (+2). The
  other failure was unchanged `escaped_task` (awaited outside scope despite advice).
- Repairs (of 36): none 25, wrong 11 (+4 detours), compiler 34, clear 36. Because
  `unclosed_group` passed 2/2 without a message in R6 and R7, repairs cannot show a
  gain; the caret location justifies the fix.

Next: `missing_field` (lowest at 20), then real-session cases.

## Round 8, 25 December 2026

Only `missing_field` changed, appending `Its fields are width and depth. Use one of them
or add height to the type` (similar-name fields stay alone as in `misspelled_name`).

| Expected (compiler messages) | Result |
| --- | --- |
| `missing_field` >= 22, *action* >= 2/4 | 22 (was 20 in R6–R7), *action* 2 (was 0) |
| Other 17 mean within 1.0, max move <= 4 | 22.9 vs 23.1; max move 1 |
| Mean total >= 22.9 | 22.9 (clear 22.9) |
| >= 34/36 repairs, both `missing_field` | Missed: 32 (both `missing_field` worked) |

Findings:

- `missing_field` got 1/2 *action* per judge (same as clear) since the reader must pick
  the field; all 10 no-message attempts also repaired it. *Action* agreement fell to
  0.78 on tune (4/5 splits on whether facts like `A similar name is height` or
  `Expected u32, found string` ask for action).
- Repairs (of 36): none 26 (+1 detour), wrong 13 (+2 detours), compiler 32, clear 36.
  All four compiler failures were two each on `unclosed_group` and `missing_semicolon`:

| Case | Compiler message | Compiler | None | Clear |
| --- | --- | ---: | ---: | ---: |
| unclosed_group | R1–R6: `Expected ) to close the group` | 6/6 | 9/10 | 9/10 |
| unclosed_group | R7–R8: `Write ) behind the last thing that it should hold` | 1/4 | | |
| missing_semicolon | R5–R8: `Expected ; before the next step` | 5/8 | 0/10 | 9/10 |

- All three R7–R8 `unclosed_group` failures wrote `add (times 2 3 (times 4 5))`, showing
  the new advice misled readers toward line end (round 7 wrongly blamed luck). All three
  `missing_semicolon` failures moved the next `;`.
- Concurrent replays overwrote shared files and miscounted eight results; both R7 and R8
  were replayed alone twice with identical outcomes.

Next: fix `unclosed_group` advice, then tighten `missing_semicolon`.

## Round 9, 25 December 2026

Only `unclosed_group` changed: when arity is known in the unit, it writes the call
directly (falling back to `Write ) where it should end`):

```text
main.lyr:4:20  error[N5] This ( has no ) that closes it. Since times takes 2 inputs, write (times 2 3)
  |     let sum := add (times 2 3 (times 4 5)
  |                    ^
```

| Expected (compiler messages) | Result |
| --- | --- |
| `unclosed_group` >= 23, *action* 4/4 | 24 (was 22 in R7–R8), *action* 4 |
| Other 17 mean within 1.0, max move <= 4 | 23.1 vs 22.9; max move 1 |
| Mean total >= 22.9 | 23.1 (clear 23.0) |
| Both `unclosed_group` repairs; >= 34/36 overall | 2/2 (was 1/4); 36/36 |

Repairs (of 36): none 25, wrong 13 (+3 detours), compiler 36, clear 35. Caveats:

- Two of the four gained repairs were unchanged `missing_semicolon` (now 7/10 compiler,
  0/12 none, 10/12 clear). `unclosed_group` works 11/12 without a message, so it can
  detect misleading advice but not helpfulness.
- A pre-change trial on 12 other open-group programs (8 small models, 4 messages: old
  advice, none, `Write ) behind the last input of times`, and `It may belong before the
  end of the line`) got 96/96 (24 each). The chosen wording was selected for
  completeness rather than that trial.

## After round 9, 25 December 2026

No judges ran (the 18 messages did not change). Testing showed `missing_semicolon`
needed a better parser location, not new wording.

### The words stay

Small models repaired missing-`;` programs across four messages. Trial 1 had 12
missing-`;` programs alone; trial 2 mixed 3 programs (each with one other `;`) among 6
cases without `;`:

| Message | Trial 1 | Trial 2 |
| --- | ---: | ---: |
| None | 12/12 | 0/6 |
| `Expected ; before the next step` (current) | 24/24 | 12/12 |
| `A ; is missing behind this step` | 24/24 | 12/12 |
| Above + `Between ( and ) every step but the last ends with ;` | 24/24 | 12/12 |

Without a message, all six in trial 2 removed the other `;` (matching round failures).
No wording performed better, so `Expected ; before the next step` stays.

### The place was wrong

Deleting one line-ending `;` from every accepted repository source <= 30,000 bytes
showed most non-`let` cases missed the right diagnostic:

| `lyr check` output across 1,386 sources | Before | Now |
| --- | ---: | ---: |
| `Expected ; before the next step` at the missing place | 383 | 979 |
| `Expected ; and the expression that the binding scopes over` (mostly wrong line) | 470 | 2 |
| `One input too many` at the next step | 296 | 296 |
| Only a warning about an unknown form | 55 | 55 |
| Anything else | 182 | 54 |

The parser now [reads such a step twice](../../lyren/syntax/steps.md). Two consecutive
calls still parse as one call, so the checker reports them; in 292/296 of those cases
its message now ends with `If the next step starts here, write ; before it`.

### Repairs do not show the gain

Ten small models repaired six non-`let` next-step programs (expected 5/12 old, >= 10
new): parser-found got 3/3 none, 6/6 before, 6/6 now; checker-found got 0/3 none, 6/6
before, 6/6 now. Two of six old-parser repairs added an unnecessary `u32` where the
message said `Unexpected token` (0/6 new), too small to count, though the fixed location
lets the editor offer `;` insertion.

Next: add cases from real sessions and inspect `lyr check` across repository sources
before rewording messages.
