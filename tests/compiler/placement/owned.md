# Programs of options, results and sums with owners

The [value programs](values.md) of what the generator's guide says about [options and
results with owners](../../../lyren/generate/holders.md) and of [sums](../../../lyren/generate/sums.md), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| owned_option | A box under `some` is taken out, left by a wildcard, moved and never touched. | Each of the four boxes once, then `value 23` |
| owned_result | Both sides hold a list, one of them in a tuple. | `value (101, 4)` |
| owned_order | Names drop before what has none, and a tuple from its last part. | `heap-3 heap-1 heap-2`, `heap-5 heap-4` and `heap-8 heap-7` |
| counted_failure | One arena slot holds the box. Refusing the control slot drops it. | `arena+9 arena!N arena-9`, then `heap 0` |
| counted_product | The last strong handle drops the pair of boxes in reverse order. | `heap-2 heap-1 heap-N` |
| counted_refused | A refused control slot leaves a constructed receiver. | `arena!N log closed` |
| counted_unwind | A second request fails. The destructor runs before the handler. | `arena!0 log closed arena-N log caught` |
| counted_weak | A weak handle outlives the box and an unrelated allocation. | `heap-9 heap+3 heap-3 heap-N`, then `value false` |
| owned_passed | Generic and recursive functions take and give options of lists. | Seven slots, each once, then `value (1, 3, 12)` |
| owned_refused | An arena refuses a slot while a call holds two options. | `s!6 s-5 s-4`, then `value (ok 3, err oom)` |
| owned_attempt | An attempt keeps an option of two boxes, and one that fails halfway drops the first box. | `r-1 r-2`, `r!4 r-3`, then `value (1, 3)` |
| owned_question | `x?` gives the list of `ok`, and a raised `err` drops the list beside it. | `value (err 7, ok 64)` |
| owned_popped | Pops of lists: one is read, two stay in their locals, and one finds none. | `value (3, 0, 0)` |
| owned_pushed | A refused push gives the list back to a match and to a local. | `r![2]` twice, then `value (2, 1)` |
| owned_kinds | An option holds a vec or a cell. | `r-[1]`, `heap-6 heap-7 heap-5`, then `value (1, 2)` |
| owned_record | A record has an option of a box as a field. | `heap-4`, then `value 3` |
| owned_region | The option outlives the arena of its box. | rejected region at the arena |
| owned_field | A sum that holds itself has a field of such a type. | `heap-N heap-3`, then `value 1` |
| owned_lent | Two calls borrow such an option. | `heap+5 heap-5`, then `value 2` |
| owned_lent_boxes | Patterns open boxes in a borrowed option, tuple and result, also below guards. | Each of the eight slots once, then `value ((1, 2, 0, 1), 25, (3, 4), 7, 8)` |
| owned_lent_taken | A list would move out of the box in a borrowed option. | rejected type at `taken` |
| owned_guard | An arm for such an option has a guard, which looks at the pair and moves nothing. | `heap-5` once, then `value 3` |
| owned_shown | main gives such an option. | `heap+5`, then `value some (box 5)` |
| owned_raised | `x?` where `err` carries a box. | unsupported handler at `with` |
| owned_captured | A function value takes such an option, and drops it when it ends. | `heap+4 heap-4`, then `value 3` |
| owned_state | A handler has an option and a result as inputs when its computation fails. | `heap-3 heap-2 heap-1`, then `value err 7` |

The checker accepts all but two. It leaves owned_region unsupported `region`, and rejects
owned_lent_taken too. Where a program passes the evaluator gives the same value, except
that it runs neither owned_captured nor owned_state. It runs owned_raised too. The box is
one of two failures beside `oom`, so its value is `err (inl (box 7))`.
The placement replay gives the generator no evidence of the order of those
alternatives. With it, [RUN.UNIT.828](../../../lyren/.x/tests/evaluation/units/boxed_failures.lyr)
gets the same value in both runtimes even after a turn.

## Declared sums

A sum that does not name itself, or only in a box, asks for no slot, so these traces
show the boxes alone.

| Program | Shows | Observed |
| --- | --- | --- |
| owning_tuple | The fields are a tuple of boxes and an option of a box. | Each of the eight boxes once, then `value (1, 2)` |
| owning_chain | A sum holds itself inside an option. | `heap-N heap-3 heap-2 heap-1`, then `value 3` |
| owning_refused | An arena refuses a box while a tuple and a call hold two others. | `r!2`, then `value (1, 2)` |
| owning_generic | A sum with parameters holds a vec, and then a tuple with a text. | `value (1, 3)` |
| owning_lent | A loan reads the number beside a vec twice. | `value 10` |
| owning_shown | A loan of the sum lends its vec. | `value 5` |
| owning_view | A pattern on a loan looks into a tuple, an array and an option of a vec. | `value 109` |
| owning_attempt | Of two attempts around an arena of one slot the first has room for its box, since the sum itself takes none. | `r+1 r-1 r!2`, then `value (1, 3)` |
| owning_kinds | One constructor holds a cell, the other a vec and a box. | `r-[2] heap-2 heap-1`, then `value 12` |
| owning_cell | An arm takes the cell out and writes it. | `heap-1 heap-2`, then `value 4` |
| owning_order | An arm names one part. It drops before those without a name. | `heap-1 heap-N heap-2` in the first match, then `value 1` |
| owning_arena | A sum of words fits an arena without a slot, and one that holds a box an arena of one. | `one+5 one-5`, then `value 3` |
| owning_arena_tree | The twin whose sum names itself. | `none!4`, then `fail oom` |
| owning_boxed | A sum names itself in a box only, so its constructor asks for nothing. | `heap+N` three times, `heap-N` three times, then `value 1` |
| owning_boxes_refused | An arena of two slots refuses the third box of such a sum. | `r+N` twice, `r!N`, `r-N` twice, then `value 100` |
| owning_boxed_region | Such a sum outlives the arena of its box. | rejected region at the arena |
| owning_mutual | Two sums hold each other, and each payload takes a slot. | Six requests and six drops, a node before its fields, then `value 2` |
| owning_mutual_region | Such a sum outlives the arena of its slots. | rejected region at the arena |
| owning_ring | Three sums form a cycle. Two alternatives reach the same sum. | Four requests and four drops, then `value 7` |
| owning_region | The sum outlives the arena of its box. | rejected region at the arena |

The checker accepts these but owning_kinds and owning_cell, whose cell in a field is an
unsupported `type` there, and owning_region, owning_boxed_region and
owning_mutual_region, which it rejects for `region` as the generator does, since the
type of a sum notes the arena of its box or slot. The evaluator gives the same values.

## Fields with a default

A field that a construction omits takes the value of its initializer. Chapter 07 runs
the explicit values first, and a failure drops what is there in the reverse order.

| Program | Shows | Observed |
| --- | --- | --- |
| filled_owner | Two fields own a box by their defaults, and one record gives one of them itself. | `heap+7 heap+4 heap+9 heap+5`, then `heap-5 heap-9 heap-4 heap-7` and `value 43` |
| filled_failing | The last default fails after an explicit box and one of a default. | `heap+1 heap+7 a+8 a!9 a-8 heap-7 heap-1`, then `value 5` |
| filled_lent | A default lends the field before it. | `value 236` |
| filled_all | `all ()` and `all (b := 6,)` leave the boxes to the defaults. | Each of the four boxes once, then `value 56` |
| filled_generic | A record with a type parameter has a box by default. | `heap+5 heap-5`, then `value 6` |
| filled_region | The default makes its box in an arena that the record leaves. | rejected region at the arena |

The checker accepts these and rejects filled_region for region at the scope of `s`.
The evaluator gives the same values.

## Elements of vecs

| Program | Shows | Observed |
| --- | --- | --- |
| holding_refused | A push gives its tuple back, and the match drops the box. A discarded push drops it at once. | `r![2] heap-2`, `r![2] heap-3`, then `value (20, 1)` |
| holding_popped | Three pops of records: one is kept, one matched and one discarded. | `heap-1`, at the end `heap-3 r-[4]`, then `value (2, 0, 0)` |
| holding_written | Three writes of an option. Each drops the one that stood there. | `heap-1`, `heap-2`, at the end `heap-3 r-[2]`, then `value 2` |
| holding_nested | A pop moves two boxes out of a result with an option. | `heap-2 heap-1 r-[2]`, then `value 1` |
| holding_failed | A write past the end fails, and the vec keeps its element. | `r![2] heap-1 heap-2 r-[1]`, then `value (ok 3, err bounds, 1)` |
| holding_cells | An element holds a cell and a box, and a pop takes the cell out. | `heap-2 heap-1 r-[2]`, then `value 2` |
| holding_generic | A function with a type parameter pushes tuples. | `heap-2 heap-1 r-[2]`, then `value 3` |
| holding_read | A function takes a loan of an option in a vec. | `heap-1 r-[1]`, then `value 1` |
| holding_lent | A field and a loan of a record in a vec are read. | `heap-1 r-[2]`, then `value (true, false, 3)` |
| holding_walked | A loan of a tuple is taken apart, and a write follows the walk. | `heap 3`, then `value (430, 400)` |
| holding_bounds | An index past the end gives no loan. | `heap-1 r-[1]`, then `value (err bounds, ok 1)` |
| holding_kept | A name for a part of a lent element goes into a tuple, which holds a loan of it. | `heap-1 r-[1]`, then `value 10` |

The checker accepts these but holding_lent, holding_walked and holding_kept, whose field
or pattern behind `xs[i]` is an unsupported `expression` there. The evaluator gives the
same values and drops as many values.

## Contents of cells

| Program | Shows | Observed |
| --- | --- | --- |
| cell_taken | A cell of a number, an array and an option of such a cell leave a box in an arena, and the arena. | `r+N r+N`, then `value (7, 2, 4, 9)`, in parts |
| cell_taken_box | The cell that leaves the box holds a box of the same arena. | unsupported expression at the arena |
| box_taken_held | A box of the heap leaves a box in an arena. | unsupported expression at the arena |
| crate_tuple | An exchange gives a tuple back, and the scope drops two others. | `heap-1 heap-3 heap-2 heap-4`, then `value 4` |
| crate_result | A write drops the box of `ok`, an exchange gives an `err` with another back. | `heap-1` before `heap+3`, then `heap-2 heap-3` and `value 7` |
| crate_record | A function gives the cell of a record back. | `heap-3`, then `value 3` |
| crate_lent | A function takes the option out through a loan, twice. | `heap-1` once, then `value (true, false)` |
| crate_vec | A vec of such cells, one written and one popped. | `heap-1` once, then `value 1` |
| crate_full | A write whose box is refused leaves the old option there. | `r+1 r!2 r-1`, then `value (err oom, 1)` |
| crate_moved | An option is read after it moved into a cell. | rejected ownership at `x` |
| crate_kept | Old contents leave the scope of the arena that serves them. | rejected region at `a` |
| crate_param | New contents that a function was given. | unsupported expression at `x` |
| crate_escape | Contents of a local arena for an older cell. | unsupported expression at `some` |
| crate_part | A cell takes one box of a pair that a call gave. | `heap-4 heap-1 heap-3`, then `value 41` |
| crate_matched | The same for a pair that a match gave. | `heap-2 heap-1 heap-5`, then `value 21` |
| crate_longer | The cell outlives the arena of the pair. | unsupported expression at `a` |

The checker accepts the first six, crate_part, crate_matched and crate_param, which the
evaluator runs. It rejects crate_moved for ownership and crate_escape for region, and
crate_kept and crate_longer are unsupported `region` there.

## Contents of boxes

| Program | Shows | Observed |
| --- | --- | --- |
| crated_boxes | Boxes of a tuple, of options and of three numbers. | Ten requests, each dropped once, then `value 7` |
| crated_owners | Boxes of two and of three owners, alone and in a vec, a cell and a sum. | Each of `heap-1` to `heap-13` once, `heap 19`, then `value 15` |
| crated_refused | An arena of two slots has no room for the box around two boxes. | `r!N r-2 r-1`, then `value 0` |
| crated_vec | A vec of boxes of tuples goes into a box. | `heap-1` before `r-[1]`, then `value 8` |
| crated_fields | A field of a tree, and a function with a type parameter. | `heap 8`, then `value 9` |
| crated_contents | A cell of such a box, and `box.init` around one. | `heap 7`, then `value 3` |
| crated_moved | A tuple is read after it moved into a box. | rejected ownership at `x` |
| crated_escape | A box of an option leaves the scope of the arena that serves the option. | rejected region at `a` |
| crated_array | Boxes of an array, of two arrays and of a cell. | `heap-N` for the one that no pattern opens, then `value (11, 17, 8)` |
| crated_opened | A vec of pairs comes out of a box. | `r-[1]`, then `value 78` |
| opened_crates | `box p` opens boxes of tuples, options and a sum, by a sequence and in clauses. | `heap 10`, then `value (13, 7, 8)` |
| opened_lent | The same through a loan, twice for each box. | `heap 4`, then `value (24, 6)` |
| opened_guards | Guards on boxes of a number, a tuple and an option, and on two boxes. | Each box dropped once, `heap 13`, then `value ((1, 77, 9), 123, 910, 3, 12)` |
| opened_guard_lent | A guard lends the box in a box or reads the number beside it. Only the chosen arm moves it. | `heap 10`, then `value (3, 9, 62, 60)` |
| opened_guard_moved | A guard moves what is in the box. | rejected type at `x` |
| opened_guard_sum | A guard looks into a list, in a box and through a loan. It runs only for `cons`. | `heap 6`, then `value (10, 7, true, false)` |
| opened_guard_taken | Guards look at two nodes and lend the rest of a list, which the chosen arm takes. | `heap 7`, then `value (3, 4, 60, 0)` |
| opened_guard_option | A guard reads a box under `some`. | `heap 3`, then `value (30, 20, 5, 1)` |
| opened_guard_result | A guard on a box under `ok`, whose word is a number under `err`. | `heap 3`, then `value (30, 40, 5, 4000000000)` |

The checker accepts all of these but crated_moved and opened_guard_moved, which it
rejects for ownership, and crated_escape, which is unsupported `region` there.

## Replacing and swapping

| Program | Shows | Observed |
| --- | --- | --- |
| exchanged_taken | `take` empties a place twice, which then gets a new box. | Both boxes once, then `value 707` |
| exchanged_dropped | Old contents drop at once under `_`, and at the end of the scope under a name. The place drops what it holds last. | `heap-1`, then `heap-2` and at the end `heap-3 heap-5`, then `value 6` |
| exchanged_swapped | Swaps of two locals, one of them in a callee. | `heap-2 heap-1`, then `value 770` |
| exchanged_moved | One arm moves the local, and the other leaves it to its scope. | `heap-2 heap-9` for the first call, `heap-9 heap-5` for the other, then `value 72` |
| exchanged_failing | An arena refuses the third box. What the place holds at that time drops. | `r-3 r!1 r-2`, then `fail oom` |
| exchanged_held | Function values replace, lend and take the local around them. | `heap-1 heap-2`, then `value 814` |
| exchanged_rounds | 5,000 places in turn, where the table has room for 1,024 records. | `value 5000` |
| exchanged_letters | Functions with a type parameter for the contents exchange options of boxes, elements and fields of elements. | `heap-1 heap-2`, then `value (7, 7, 0, 4563, 142)` |
| exchanged_elements | The same for an element of a vec and one of an array in a record. | `slots+[1] slots-[1]`, then `value (4, 9, 2, 8, 3)` |
| exchanged_owners | Whole elements of a vec change places, one gives its old value back, and two change their boxes. | `heap-4`, then the vec drops `heap-9 heap-2`, then `value (34, 7, 2, 1, 9)` |
| exchanged_owners_field | The same for a vec that a field of a record holds, in a callee. | `heap-4`, then `heap-2 heap-9` with the vec, then `value (4, 9, 2)` |
| exchanged_owners_options | An option in an element gives its box away, and another element gets it. | `heap-5`, then `heap-2` with the vec, then `value (0, 5, 0, 2)` |
| exchanged_owners_fails | The index of the last exchange is past the end, so its new box is not made. | `heap-4 heap-2 heap-6`, then `fail bounds` |
| lent_results | Functions give a loan of a pair, an option and an array back, also as `ref a`. | `heap-2 heap-1`, then `value (4, 7, 0, 9)` |
| exchanged_field | The option is a field of a record. | `heap-1` once, then `value 2` |

The checker accepts all but exchanged_field, unsupported `region` there. The evaluator
gives the same values and the same failure, and 2 for exchanged_field.

## Writes of places

| Program | Shows | Observed |
| --- | --- | --- |
| assigned_box | `b := box e` and an option that is filled twice. | `heap-1` behind `heap+2`, each box once, then `value (2, 9)` |
| assigned_refused | An arena refuses the fourth box, and its place keeps the old one. | `r!4 r-2 r-3`, then `fail oom` |
| assigned_field | A field gets another box, and the one beside it stays. | `heap-1` behind `heap+9`, then `value (9, 2, 4)` |
| assigned_field_element | A field of an element of an array in a record is written, once after the right side gave the record another array. | `value ((1, (50, 7), 3), 20, (21, 5000000000), 99, (23, 7), 1)` |
| assigned_whole | A record is written, and then a field of the new one. | `heap-2 heap-1`, then `heap-6`, then `value (5, 8, 7)` |
| assigned_input | A callee writes the field of its caller. | `heap-1` in the callee, then `value (4, 9)` |
| assigned_rounds | A loop writes the field three times. | Each round drops one box, then `value 1` |
| assigned_sum | A list in a slot is replaced twice. | Three times `heap-N`, then `value 2` |
| filled_applied | A function calls `put 5`, which lacks the input that it writes, while another function of the unit writes a whole input. | `value (8, 12, 1)` |
| filled_given | A name and a function that lacks an argument go to a function that writes no input, while another one writes a whole input. | `value (3, 23, 0)` |
| kept_blocks | Functions with guards, loops, a ref call and two records write the elements of arrays in lent records. The caller exchanges and writes the arrays between the calls. | `value (11349, 8702, 6841, 232969, 118670)` |
| kept_cells | Functions that write or exchange such an array, copy it, write a number beside it, keep the record in a clause, stand as a value or take an element. | `value (1077, (77, 2), (100, 5, 300), (11, 61), 82, 1, [46, 63, 11], [110, 5, 173])` |
| kept_names | The record is named `cell` and a function that writes an element `u8`, as words of the prelude are. | `value (99, 5, 7, 55, 55, 9, 3)` |
| refilled_box | `b := grow b` twice. | Each box once, then `value 3` |
| refilled_arms | One arm takes the box, one fills the place again, and one leaves it alone. A write follows. | `heap-6` last each time, then `value (16, 26, 96)` |
| refilled_refused | An arena refuses the box for an empty place. | `r-1` before `r!4`, then `r-3` and `fail oom` |
| refilled_record | A record moves into a call and comes back, and a whole new one replaces it. | Six boxes, each once, then `value (3, 4)` |
| refilled_input | A callee writes the box of its caller, before and after a move. | `heap-1` and `heap-2` in the callee, then `value (8, 3)` |
| handed_deep | A box is handed on through two functions to the one that writes it. | Four boxes, each once, then `value (64, 2)` |
| handed_failed | The write fails in the innermost function, which leaves the box from before. | `heap+2`, then the box 90 of the function between and `heap-2` |
| handed_refused | An arena refuses the box behind a call that handed the place on. | `r!4`, then `r-3` and `fail oom` |
| handed_value | A function value that only reads takes a place, as another function writes one. | `heap-1` in the writer, then `value 4` |
| handed_exchange | `mem.replace` and `mem.swap` of inputs. | Nothing drops before the end, then `value (1, 2, 6)` |
| contents_vec | Three vecs of boxes pass through one place, two of them after a move. | `r+[1]` and `r-[1]` three times each |
| contents_cell | A cell with a box moves away and a function fills the place. | Four boxes, each once, then `value 5` |
| contents_record | A record with a cell, a vec and a box moves, and no arm fills the place. | Three boxes and one buffer, each once |
| contents_arm | One arm moves a vec and a cell, and another one writes both. | `heap-8`, then `heap-1` and its buffer |
| contents_exchange | `mem.swap` and `mem.replace` of vecs. | Three vecs, each once, then `value (2, 2, 3, 7)` |

The checker and the evaluator give the same values and the same failure.

## Boxes of two arenas in one result

Each function gives a box of the arena `r` and one of `s`. One box leaves
`s`, which closes before `r`.

| Program | Shows | Observed |
| --- | --- | --- |
| call_swapped | The call gets the arenas in the other order, and the second box leaves. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_arms | Two arms give the boxes in the same order. | `r+5 s+6 s-6 r-5`, then `value 5` |
| call_turns | A function that calls itself gives them. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_part | They come out of a part of a function. | the same |
| call_crossed | The literal 0 selects the arm that calls `both r s`. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_crossed_inner | The literal 1 selects `both s r`. | rejected region at the arena `s` |
| call_alias | The alias chooses the `u8` clause. Its argument 6 selects `both s r`, so the second box can leave. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_alias_inner | The first box of the same call still needs `s`. | rejected region at the arena `s` |
| call_arithmetic | The computed bound is 2. The call stops at 1. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_arithmetic_inner | The first box still needs `s` at 1. | rejected region at the arena `s` |
| call_arithmetic_wrap | Adding one to the largest word meets the guard immediately. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_bits | At 6 the masked complement and XOR sum to 5. The fallback swaps the providers. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_bits_inner | The low bit changes on the first step from 6. | rejected region at the arena `s` |
| call_bits_shift | From 9 the right shift first gives 1 at 7. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_bits_xor | From 7 the XOR first gives 7 at 4, after three exchanges. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_changing | Two exchanges restore the order of the inputs. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_changing_odd | Three exchanges put the first box in `s`. | rejected region at the arena `s` |
| call_changing_second | The second box after three exchanges belongs to `r`. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_changing_stride | Subtracting two from 2 takes just one step. | rejected region at the arena `s` |
| call_compound | Only `back` sees 4. Its second comparison succeeds. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_compound_inner | The first box needs `s` at this exit. | rejected region at the arena `s` |
| call_compound_tie | Both guards hold at 3. The first reverses the exchange. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_decisive | The first comparison fails for 6, so the second arm wins. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_decisive_inner | The first box of the second arm still needs `s`. | rejected region at the arena `s` |
| call_decisive_nested | The conjunction fails at 2. The disjunction and the bound hold at 1. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_decisive_right | The second comparison decides the disjunction at 6. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_exits | Counting from 2 to 1 puts the second box in `r`. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_exits_inner | The first box still needs `s` at 1. | rejected region at the arena `s` |
| call_guarded | The guard first succeeds at 1, after one exchange. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_guarded_inner | The first box needs `s` when the guard holds. | rejected region at the arena `s` |
| call_guarded_mutual | Only `back` can stop at 2. Its exit reverses the boxes. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_mutual | Only `turn` swaps. It runs twice in three steps. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_mutual_inner | In two steps `turn` swaps just once. | rejected region at the arena `s` |
| call_mutual_stop | From 4, `turn` skips 3 and `back` reverses the boxes at 1. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_negated | At 6 the negated equality is false for either sign of `m`. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_negated_inner | The first box in the fallback arm needs `s`. | rejected region at the arena `s` |
| call_negated_range | From 4 the negated disjunction first holds at 2. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_negated_wrap | The square wraps to zero at 65536 and becomes nonzero after one exchange. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_periodic | The low byte first reaches 1 after 65 exchanges. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_periodic_inner | The first box after those exchanges needs `s`. | rejected region at the arena `s` |
| call_periodic_miss | Counting down from 134 by two skips 1 and reaches 0 after 67 exchanges. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_periodic_outside | No low six bits equal 64, so all 66 exchanges run. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_periodic_wrap | Counting down from 325 reaches a low byte of 1 at 257. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_scaled | Doubling 2147483650 gives 4. After one exchange it gives 2. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_scaled_inner | The first box after the exchange lives in `s`. | rejected region at the arena `s` |
| call_sparse | The mask matches 3 before the literal exit at 2. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_alternating | The two high bits alternate until they agree at 384. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_both | The two masked words first meet at 43 after 101 exchanges. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_carry | The triple reaches 513 at 171 before the exit at 170. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_cycle | The high bits first agree at 512 after 255 exchanges. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_cycle_even | From 766 the first match takes 254 exchanges. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_cycle_five | Over five visits the changes are +3 and -5 modulo 2048. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_cycle_inner | The first box at 512 still needs `s`. | rejected region at the arena `s` |
| call_sparse_cycle_tie | The earlier arm at 512 reverses the providers. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_even | The first match is at 383 after 128 exchanges. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_even_inner | The second box at 383 still needs `s`. | rejected region at the arena `s` |
| call_sparse_flip | The high bits first agree at 192 after 575 exchanges. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_flip_even | From 766 the same match takes 574 exchanges. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_flip_inner | The first box at 192 still needs `s`. | rejected region at the arena `s` |
| call_sparse_flip_tie | The earlier arm at 192 reverses the providers. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_four | Only one visit in four can match. The first hit is at 767. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_gap | The first match at 57 takes 454 exchanges. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_gap_edge | The first possible difference of 63 gives a match. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_gap_inner | The second box at 57 still needs `s`. | rejected region at the arena `s` |
| call_sparse_gap_tie | The earlier arm at 57 reverses the providers. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_inner | The first box at 3 still belongs to `s`. | rejected region at the arena `s` |
| call_sparse_jump | The first match at 225 takes 542 exchanges. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_jump_inner | The second box at 225 still needs `s`. | rejected region at the arena `s` |
| call_sparse_jump_shift | Adding 16 to both words moves the first match to 198. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_jump_tie | The earlier arm at 225 reverses the providers. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_many | Only the high and low bits of the byte matter. The first hit is 127. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_offset | The first match is at 382 after 129 exchanges. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_offset_even | The low two bits are both set at the first match at 383. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_offset_inner | The first box at 382 still needs `s`. | rejected region at the arena `s` |
| call_sparse_offset_pair | Both masked words first agree at 256. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_sparse_offset_tie | The earlier arm at 382 reverses the providers. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_stride | Steps of three skip 3 and reach 1 after 66 exchanges. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_sparse_tie | The earlier arm at 383 reverses the providers. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_square | The square wraps to zero at 65536 after one exchange. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_square_inner | The first box at 65536 still needs `s`. | rejected region at the arena `s` |
| call_square_flat | The products are 0, 0 and 2. Two exchanges restore the order. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_square_mutual | Only `back` sees 4. It reverses the boxes when the square equals 16. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_stride | Subtracting two from 4 twice restores the order. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_stride_skip | The steps from 5 to 3 to 1 skip the exit at 4. | `r+1 s+2 s-2 r-1`, then `value 1` |
| call_stride_skip_inner | The second box still needs `s` at 1. | rejected region at the arena `s` |
| call_unequal | The two steps from 3 to 2 to 0 swap just once. | `s+1 r+2 s-1 r-2`, then `value 2` |
| call_unequal_inner | That exchange puts the first box in `s`. | rejected region at the arena `s` |
| call_unequal_stop | Only `back` sees 4. Its exit reverses the boxes. | `s+1 r+2 s-1 r-2`, then `value 2` |

The checker follows the [providers of the returned boxes](../../../lyren/elaborate/regions.md#boxes-returned-in-a-product).
The generator uses the per-word masks of the selected call. The checker leaves
call_alias and call_alias_inner unsupported at the local arena. For the other
calls above, both accept the safe cases and the checker rejects escaping boxes
at the use of `a`. The generator reports the arena `s` that would close too soon.
