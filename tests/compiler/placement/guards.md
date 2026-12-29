# Programs with guards

The [value programs](values.md) that ask how a generated program runs the
[guards](../../../lyren/generate/guards.md) of match arms. The ones named equal_ are in
the list of all value programs.

| Program | Shows | Observed |
| --- | --- | --- |
| guard_heads | Guards below two constructors, on texts, wide numbers and names of two depths. | `value ((11, 1, 2, 3, 11), (4, 5, 7, 8, 9, 10))` |
| guard_options | A guard that reads two options of a tuple, and guards on a result in an option in a sum. | `value ((1, 2, 3, 4, 5), (5, 1, 2, 5, 3, 4))` |
| guard_lent | Guards on a text and an index, behind a loan of a sum whose number is neither. | `value (5, 1, 2, 3, 4, 5)` |
| guard_texts | Sixty texts in the patterns of one match. | `value (1, 17, 60, 0)` |
| guard_order | Guards after arms that match: numerals of one and two words, a match in a guard, and 100,000 turns. | `value ((1, 2, 3, 3, 4, 4, 5, 6), (1, 2, 3, 4, 6, 7), 7)` |
| guard_predicate | A borrowed integer callback in both orders and on equal inputs. Different answers, shadowing, repeated tests, arithmetic and signed floating zeros keep their own behavior. | `value ((false, false, true), false, true, true, false, true)` |
| guard_predicate_failure | Opposite strict guards both give true. Only equal inputs reach the log and fail with a box live. | `heap+7`, `log equal`, `heap-7`, `heap 1`, `fail 7` |
| guard_loops | Guards and a decision that call functions which call themselves. | `value ((2, 1), (1, 4, 7, 9, 8), (true, false))` |
| guard_groups | Guards that call functions which call each other, from outside and from within. | `value ((10, 11, 12, 11), (true, false, true, false), (3, 5))` |
| guard_pairs | An anonymous group over a tuple takes the first, second and fallback arms on successive calls. | `value (3, 11, 5)` |
| guard_group_logs | A guard reaches a log through such functions. | unsupported expression at the guard |
| guard_own_logs | A guard calls the function that it stands in, which logs. | unsupported expression at the guard |
| arena_guarded | Guards tell the arms apart where the first two inputs are providers, and each arm takes a box from another one. | `r+4`, `q+6`, `value (4, 6)` |

The checker rejects guard_group_logs and guard_own_logs for `effect` and accepts
the others. The evaluator reports failure 7 after logging `equal` for
guard_predicate_failure. It gives the same values for the other accepted programs
except for guard_order, where it reaches its limit on events in the 100,000 turns.
