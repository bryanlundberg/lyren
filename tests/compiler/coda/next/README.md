# Next-dialect lowering to Coda

Suite 75 tests [`next_coda`](../../../../lyren/coda/README.md) end-to-end.
On Apple silicon [`aarch64_macos`](../../darwin/README.md#sources-through-coda) takes the
place of `x64_linux` below, and [on_macos.lyr](on_macos.lyr) that of
[on_linux.lyr](on_linux.lyr).

[GPU selection](pairs.lyr) links [gpu.txt](gpu.txt) with the standard
module and with a differently named control. Ordinary calls must produce
identical program bytes. Only the standard operation selects exports,
including through an import alias. The test compares the complete `V`
output against the descriptor list in source order and the Wire library
of [gpu_roots.txt](gpu_roots.txt). A public function and `main` stay out.

1. Every program in [programs.txt](programs.txt) (and its sibling program
   tables, including [float_programs.txt](float_programs.txt),
   [atomic_programs.txt](atomic_programs.txt) and
   [instance_programs.txt](instance_programs.txt)) runs through
   `lsp_parse` (`I`), `lsp_check` (`M`), `lsp_settle` (`C`), `next_coda`, and
   `//coda/graph:verify`. Its `main` value in `//coda/graph:evaluate` is
   compared directly against the Lyren reference evaluator (`next_run` +
   `next_observe`).
   The [program cases](program_cases.md) explain the expected results and
   which checks catch incorrect lowerings.
2. Every row in [cases.txt](cases.txt) is checked in `//coda/graph:evaluate`, after
   `//coda/graph:optimize` (re-verified with `//coda/graph:verify`), after
   `//coda/graph:halves`, which writes it without an `i64` for processors of 32 bits,
   and in compiled WebAssembly (`//coda/graph:compile` + the Wasm reference engine).
   Every row in [float_cases.txt](float_cases.txt), [ref_cases.txt](ref_cases.txt),
   and [atomic_cases.txt](atomic_cases.txt) runs the same checks except
   `//coda/graph:halves`, which does not support floats, references, or atomic forms.
   The rows of [lane_cases.txt](lane_cases.txt), whose programs compute with
   [vectors](../../../../lyren/elaborate/lanes.md), run in the interpreter, before and after
   `//coda/graph:optimize`, and as native programs for x86-64. The engine knows no vecs, so
   [lane_tests.lyr](../../../../.x/lane_tests.lyr) runs each program as a component in Wasmtime
   and compares its `main`. `lane_wide` has vecs of 256 and 512 bits. `lane_features` asks for
   [AVX2](../../../../lyren/coda/README.md#features-of-the-processor) and gives the same on both ways.
   `lane_counts` compares the frequencies of two bytes in 17 lanes. Nine ones,
   seven twos and one three leave no zero, even when the final register has
   empty lanes. The 17 equal lanes in a self-comparison must all count.
   A separate three-lane mask compares against 4294967295 to catch a signed
   ordering and against zero on the left to distinguish an empty mask.
   `lane_scan` finds where the plain part of a JSON string ends, 16 bytes at a time from a
   running place of a slice. Its rows put an end into the first and the last lane, the second
   block and the tail, and quotes right outside of the slice. A block that is taken for a hit
   by mistake only costs time in `found`, so the rows of `block` ask the comparison itself.
   Bytes from 128 on are no end, which a comparison with a sign would get wrong.
3. The rows of [native_cases.txt](native_cases.txt) are wrapped with
   [`wrap.lyr`](../machine/wrap.lyr), lowered to standalone Linux x86-64 binaries with
   `//coda/targets:x64_linux`, executed natively, and compared with
   `//coda/graph:evaluate`.
4. Every program in [entry_programs.txt](entry_programs.txt),
   [entry_array_programs.txt](entry_array_programs.txt),
   [entry_number_programs.txt](entry_number_programs.txt),
   [entry_lane_programs.txt](entry_lane_programs.txt),
   [text_programs.txt](text_programs.txt),
   [joined_programs.txt](joined_programs.txt),
   [frame_programs.txt](frame_programs.txt),
   [request_programs.txt](request_programs.txt),
   [moved_programs.txt](moved_programs.txt),
   [provider_programs.txt](provider_programs.txt),
   [counter_programs.txt](counter_programs.txt),
   [payload_programs.txt](payload_programs.txt),
   [payload_path_programs.txt](payload_path_programs.txt),
   [vec_programs.txt](vec_programs.txt),
   [place_programs.txt](place_programs.txt),
   [partial_programs.txt](partial_programs.txt),
   [long_programs.txt](long_programs.txt),
   [clause_programs.txt](clause_programs.txt) and
   [exchange_programs.txt](exchange_programs.txt) runs through
   `next_coda` Program mode (`P`), `//coda/graph:verify`, `//coda/graph:optimize` (`all`),
   `//coda/graph:verify`, `//coda/graph:compile_wasi`, and `//coda/targets:x64_linux`,
   executes natively, and compares exact stdout, stderr and exit status against the
   Lyren reference evaluator (`P`), covering normal values, `main : () -> exit`
   entries lowered through the F0 `["start", "exit"]` import, arrays in results and in
   failures, uncaught
   prelude/user failures (`main failed with ...\n` via `send` on stream 2 and
   `stop 1`), layouts, and frames with cells, arrays, `mut`
   places and closures, and boxes, vecs and providers with their drops: at the end of a
   scope, by a new value, by a move in one arm only and by a failure.
   `imported_loop` enters [a loop](../../../../lyren/coda/iterations.lyr)
   in a closed module. `nested_loop` returns from an inner loop before its outer
   `next`. `loop_turn` keeps a mutable place but drops a box each turn, and
   `text_turn` replaces the text of the state. `loop_failure` fails while computing
   a new state. The declared function in `named_next` is still a call.
   The loops in [joined_programs.txt](joined_programs.txt) selected by
   [run_joined_turns](frames.lyr) also run for
   100,000 turns each in one page. In `joined_replaced` the right side of
   `s := "${s}!"` reads either a literal or a joined text. Each turn compares
   the result to an independently constructed string, adding 1 for equal bytes
   and 1,000 for a mismatch.
   [The order check](pairs.lyr) compares `joined_order` with `boxed_order`.
   In a test build, lengths 1 through 4 give the allocation letters A through D
   and the corresponding lowercase letters on release. The trace `ABaCDdcb`
   puts the replacement B before the release of A. The two locals D and C end
   on failure in reverse order, then B after its last read in the caller. This
   leaves three live blocks at the peak and zero at exit. Each release clears
   the payload. The evaluator destroys the corresponding boxes in order
   `held, fourth, third, held`.
   In `joined_unfinished`, the second hole fails after making C. The trace
   `ABCcba` ends C in the callee and B from the first hole on the way to the
   handler. The outer text never gets a block. A lives through the handler.
   In `boxed_unfinished` the evaluator drops the corresponding boxes in order
   `third, second, first`.
   In `joined_elements`, failure in the last array element releases the
   first two in reverse order (`ABba`). On success the replacement reads A
   to make C before A goes back. The array then drops B and C (`ABCabc`).
   Its literal element takes no block. The evaluator sees the same five
   releases in `boxed_elements`. The long run alternates both paths.
   In `joined_refill` a local takes field A beside B. Only one arm puts C
   in the empty field. The next write makes D before releasing C if present.
   At scope exit the local gives back A and the record gives back B and D.
   Check `ABCDcabdABDabd` against `boxed_refill` and run both paths in one page.
   In [`joined_decimal`](long_programs.txt) failure in an `i128` hole
   gives back the preceding `u128` digits. Success makes both decimal
   texts and their join, then releases the temporary texts in reverse order.
   Check `AaABCbac` against `boxed_decimal` and compare both ends of the
   128-bit ranges in [`str_long`](string_programs.txt).
   In `joined_capture` the reader borrows an argument A and a local B.
   Failure abandons the reader. Success calls it twice through a tail call.
   Both paths release B then A, giving `ABbaABba` as in `boxed_capture`.
   Comparing both payloads catches a release before the last call.
   [A move after a view](program_refusals.txt) must still be refused.
   In `joined_wide` the first 32 leaves move together, including A. A local
   takes C from the last of 64 leaves. Both locals end before the remaining
   record, whose high word still owns B and, on one path, D in place of C.
   The two paths give `ABCDcadbABCcab`. In [across_mask_words](place_programs.txt)
   the replacement covers leaves 26 through 33 after either end moves.
   [part_of_many](counter_refusals.txt) refuses the 65th owner.
   In `copied_slice` the copy of a slice holds a multibyte character and
   a zero byte after its original dies. Three copies per turn, without any
   interpolation, have to fit in one page over 100,000 turns. In
   [prov_copy](provider_programs.txt) the first copy uses the only arena
   slot. The second fails with `oom` and the third uses the heap.
   In [entry_number_programs.txt](entry_number_programs.txt) `floor_powers` divides the
   least and the largest numbers with a sign by powers of two and by other divisors,
   `high_products` has the upper halves of products, and the arrays of `constant_numbers`
   are start data in the bytes of each type.
   In [request_programs.txt](request_programs.txt) `default_order` logs the order of
   written values and defaults, and `req_default_drops` fails between two defaults.
   `req_ended_part_drops` ends a block behind boxes in tuples, records, arrays,
   options, a push and one arm of a match. It then takes two boxes, which read the same
   number if one went back twice. Its run has 4,096 pages and cannot tell a lost box.
   With `P` and the byte 1, and 20,000 turns, one box lost in each turn would fill
   the page. `req_moved_arguments` hands boxes to closures, fields, the dispatcher
   and an over-application, and checks three new boxes behind
   each. Its turns run in one page too, where a box kept by the piped argument of a
   call or by a tail call of a reference would end them. A reference tail call
   there leaves a live box, moves two, or reads one of its own, which it has to
   come back from. One lends a box that moved in to a callee that takes boxes of
   its own first. `req_moved_failing` hands
   two boxes to a call that fails. Its arrow has a failure row, which turns typed
   references off, so it stands on its own. `req_ended_arguments` fails in an
   argument or an operand of each of those calls, behind a box that waits for the
   call, and drops it. It also fails behind the first call of a piped
   over-application, and in the cell of a piped `set` or `replace`.
   `req_lent_parts` takes values apart that hold a loan beside an owner: tuples, options,
   results, records, boxes and arrays, in a `let`, an arm, an input and an attempt that
   fails. The lent box stays with `main`, which reads it at the end.
   `req_discarded_attempts` names nothing that its attempts give, and would keep four
   boxes in most turns. `stress_caught_boxes` in [frames.lyr](frames.lyr) does the same
   with a box that a failure carries, which the evaluator does not catch yet. In
   `frame_loan_of_a_loan` an input `ref (mut a)` takes the exclusive loan itself, also through
   `|>` and a held function. In `text_static` a program logs, compares, reads and gives
   literals. `text_beside_frames` keeps two of them beside the slot of a provider, a
   vec, a box and frames. With frames at 4800 as without texts, it traps in a memory of
   one page. `text_scan` is a scanner of JSON strings that loads blocks of 16 from
   `str.bytes`, with an end in the first and the last lane of a block and behind it.
   The default of a field in `text_default` is the only text there. Beside it
   `text_default_tight` has a literal without room to spare and `text_default_slack` one
   with escapes. A count of literals that misses defaults takes only the last of the three.
   `logged_pieces` logs known texts between holes, some of which need escapes.
   `texts_from_octets` reads characters of four bytes behind a function with many blocks.
   One of its blocks had the number of a value, and the program was refused.
   `text_places` has texts in the other places outside of a body.
   [provider_programs.txt](provider_programs.txt) holds the scopes that
   [select a provider](../../../../lyren/coda/providers.md) for the boxes of a body. A box
   behind a scope has to come from the surrounding provider again, after the body in
   `prov_served`, after a failure that leaves it in `prov_left_by_failure`, after an inner
   scope in `prov_nested` and after a `?` and each arm of a match in `prov_other_exits`.
   `prov_order` logs what runs before a request is refused, also before that of an outer
   box, and `prov_spent` asks for a slot that a dropped box or a failed `box.init` has
   spent, or a failed `box` has not. `prov_owned` drops a box behind the scope that served
   it beside a vec with a provider of its own. A constant in `prov_constant` counts for
   all of its scopes, and `prov_to_main` ends with `oom`. `prov_values` calls lambdas and
   partial applications on the other side of a scope than they were made on, `prov_generic`
   boxes in instances, `prov_recursion` calls itself from the body and `prov_deep_unreached`
   has the deepest body that the scan can meet.
   [counter_programs.txt](counter_programs.txt) counts in arenas whose counter is not
   in the frame of a function that has ended: passed down in `counter_passed_down`, given
   back from an input in `counter_given_back`, given by a function for a constant in
   `counter_constant`, and made and kept in `counter_kept`. Each fills its arena after
   another call has taken the stack. `counter_beside_list` gives a list, which names
   itself and holds no provider, as `scratch_beside_list` and `scratch_beside_sums` of
   [memory_programs.txt](memory_programs.txt) do in a library.
   `counter_beside_four_sums` and `counter_beside_numbers` are as deep and as long as
   the walk takes. The rows of [counter_refusals.txt](counter_refusals.txt) make a
   counter where the result or a failure can hold a provider: their own counter in each
   form that the checker takes, also from a constant that holds it in an array or makes
   a second one, or only what an input holds. Before the refusal they were accepted, and
   those that give their own counter then counted in another call's frame.
   [payload_programs.txt](payload_programs.txt) catches failures whose payload lies in the
   frame of the function that fails: each form that holds an array or a vec, and a
   `cell`, through several frames, tail calls, generic instances, lambdas and loops. Each
   takes the stack with another call before it reads. All but `payload_in_result`, the
   control, gave another answer before the payload was copied to the caller, as
   `fail_payload_left_the_frame` of [failure_programs.txt](failure_programs.txt) did in a
   library. `payload_between_columns` fails between two calls, and `verify` refused its
   module while the second call wrote over the types of the block that ends the copy.
   [payload_path_programs.txt](payload_path_programs.txt) takes the other ways out: from a
   box that the failure drops, through `x?` and `box.init`, beside a payload of another
   size, after 1,000 tail calls, to a row in another order and with cells in and around
   arrays.
   [vec_programs.txt](vec_programs.txt) holds `vec.append` and `vec.truncate`.
   `turned_parts` has `vec.turn` and `vec.pour`, also where the other vec has no room.
   `turned_sizes` has parts of one byte and more for each way that a turn takes.
   In `grown_in_place` one vec is the last block of the heap and two others grow in turn.
   Its 20,000 turns in one page notice a block that grows though a free one would do.
   `parts_append` shows by the capacity which slots a part asks for, and `parts_refused`
   that a refusal adds no item and costs no slot. `parts_kinds` has items with a gap
   behind them and items without a size, `parts_order` logs which input runs first,
   also behind a pipe, and fails in one. `parts_turns` cuts vecs whose items own a
   box or a vec. Its 20,000 turns in one page notice an item that is not dropped,
   and one that is dropped though it stays. `handed_vecs` hands a vec on in 1,000 tail
   calls of three functions.
   [place_programs.txt](place_programs.txt) moves parts out of a record with a `mut` place.
   In `placed_parts` two of three vecs go and one stays, and in `placed_parts_on_ways` each
   arm of a match takes another part, one of them in a record in the record. A command has
   two pages here and does not end if a part stays behind.
   `whole_after_last_field` refills the whole place after both boxes move.
   After the last move, [`last_field_back`](place_programs.txt) reads
   both the moved text and the replacement. `last_field_back_in_arm` and
   `last_field_back_behind_arm` check it in
   and after a branch that begins without an owner, where the entry has only a flag.
   `whole_in_arm_after_last_field` fills the whole place in one such arm and stays direct.
   `whole_after_some_fields` replaces a partly moved pair, refills each
   field separately and replaces the pair again after a conditional move.
   In `whole_after_moved_addresses` and `whole_in_arm_after_moved_addresses` the parts that
   moved are vecs, arrays, cells and an option, whose words are addresses in the slot that
   the whole write fills again. `grouped_places` spells places with parentheses, and the
   three `grouped_field_back` rows write a moved field that way before,
   beside and in a branch.
   The [CLI replay](../../../next/transcript.txt) checks the value after filling two
   fields separately, and [that of units](../../../next/units/transcript.txt) in the arms
   of a match, also behind parentheses.
   [partial_programs.txt](partial_programs.txt) hands on functions that can fail and have
   only their first inputs, numbers or a text. A handler catches the failure in
   `failing_partials`, and in `failing_partials_end` it ends the program.
   In `partial_value_first` and `partial_callback_first`, two partial applications
   of the same function need different wrappers. Only the callback returns a
   status. In either order, adding three twice to one and then five gives 12.
   [`closure_captures_a_callee`](closure_programs.txt) calls a named
   callback through another lambda. The rows for limits 10 and 6 return
   success with 12 and failure with 6. In `captured_partials` a nested
   callback calls an alias of a partial and a declared function. The two
   failures and success give `(103, 126, 8)`. A [returned reader](closure_refusals.txt)
   still cannot keep a partial from the frame it leaves.
   [`long_bounded`](failure_programs.txt) exports all three forms of each
   bounded operation. [The rows](cases.txt) compare the tag, both words of the
   payload, the overflow flag and the clamped result. `long_bounds` in
   [long_programs.txt](long_programs.txt) takes borrowed operands and crosses
   the limit with a carry from the low product.
   `long_distance` subtracts two unsigned counts in `i128` and catches a
   difference beyond either end of `i64`. The [`long_range` exports](failure_programs.txt)
   check changes of sign, narrow widths and inputs whose low word would fit
   by itself. The [cases](cases.txt) require a zero payload on failure.
   `long_odd_widths` and `long_odd_bounds` there compute with 65 to 127 bits at both ends
   of their ranges, and `long_odd_places` puts such numbers into records, arrays, vecs,
   cells, closures and failures.
   `long_floats` there rounds `u128` and `i128` to both floats: ties that go to the
   even number, a bit far below a tie, and the largest `f32` before infinite. It also
   flips every bit with `~`.
   [long_programs.txt](long_programs.txt) divides numbers of 128 bits. `long_quotients`
   has divisors of one word and of two on both sides of a number, and `long_numbers`
   numerals and patterns that take more than 64 bits. `signed_quotients` checks
   both rounding rules, a remainder with only a high word and a piped zero divisor.
   [`long_signed_quotient`](failure_programs.txt) also exports the operations for
   the [word-level cases](cases.txt), including the least signed value over -1.
   [clause_programs.txt](clause_programs.txt) has functions with several clauses whose
   inputs are loans. A guard makes the first of these the subject of a match. Clauses
   write through the place in `clause_places`, `clause_literals` and `clause_uses`, and
   the caller sees it. `clause_loops` lends arrays in tail calls, which refuse as a
   recursion if they are none. `clause_swapped` gave 176 for 173 while a name meant the
   copy in the subject. `clause_owners` replaces boxes behind a loan, also in 20,000
   turns in one page, and `clause_copies` writes to copies beside what is lent.
   [exchange_programs.txt](exchange_programs.txt) holds `mem.replace` and `mem.swap`: each
   kind of place in `exchange_places`, the old array beside a write to its place in
   `exchange_arrays`, the order of the inputs and one that fails in `exchange_order`, and
   boxes and vecs that change hands in `exchange_owners`, also in 20,000 turns in one page.
   In `restored_sibling` both boxes move before a branch writes one back.
   Reading the other and two new boxes must give `(42, 29, 3, 5)` across both arms.
   In `inline_places` an arm writes into a generic sum, keeping the tag and
   its other fields. In `sole_place` the caller writes through a returned
   loan into a sum with no tag. In `outcome_places` the tuple is on opposite
   sides in a result and an anonymous sum. Both use the same alignment.
   In `exchange_frame`, three 20-byte arrays fit in 64 bytes. Copying the old
   array again needs 80. In `exchange_bounds`, a piped box must drop once when
   the index fails. Each turn reads 3 from the untouched element and 4 and 5
   from two fresh boxes. A double drop aliases the boxes, and a leak exhausts
   the page before 20,000 turns can give 345 × 20,000 = 6,900,000.
   `exchange_fields` writes cells in the fields of types that `new` makes, one behind
   two of them. A turn that fails gives the length 3 of the old vec, and one that ends
   gives 3 + 4 + 3 + 1, so 20,000 of each give 311 × 20,000 = 6,220,000 in one page.
   [frames.lyr](frames.lyr) runs 10,000,000 tail calls that pass an
   array and 1,000,000 that make a cell and an array, each in 64 bytes of room, and
   1,000,000 tail calls of a generic function over an array in 192. It gives a program one
   or two pages of memory, makes and drops 50,000 vecs of 64 elements and 100,000
   boxes there, catches `fail oom`, and sees a push give its element back. With a `next_coda`
   whose `rt_req_free` keeps no block, the same program ends with `main failed with oom`.
   In [`forward_frames`](memory_programs.txt) four cells are live at once. Both modes need
   four 64-byte frames and the answer is 20. Library mode needs the last edge to account
   for the fourth frame. Program mode has six rows in the frame graph. With 13 buckets the
   program entry and the row for calls through references share buckets 0 and 1 with `main`
   and `first`. Both lookups must compare the full function id. In
   [`cycle_frames`](memory_programs.txt), only `main` allocates a cell. The call from
   `step` to `hub` forces a frame on both and on `back`, which can reach that call and
   return through `hub`. The caller `outside` stays frameless. In
   [`linked_ring`](instance_programs.txt) the cycle lies in an imported module. Unless the
   scan clears its rows for imported names, the search for cycles skips `hub`, and only one
   of the three frames is left. The generated `deep_frames` program reaches its one cell
   through 512 functions, needs 64 bytes of room and returns 11.
   [host_programs.txt](host_programs.txt) has programs that ask the
   [host](../../../../lyren/coda/host.md). The evaluator asks none, so each source states
   its output behind `//>`, its error output behind `//!` and its status behind `//?`, and
   [host_programs.lyr](host_programs.lyr) runs it with the words behind its name. It also
   lowers each for macOS, where the module may have no `send`. `host_streams` has both
   streams in the order of the calls, `host_names` two functions with the names of symbols
   of C, `host_failing` a payload with a text and a float, `host_not_text` an argument that
   is no UTF-8, and `host_beside_memory` arguments beside literals, frames and boxes.
   [read_programs.txt](read_programs.txt) has programs that
   [read](../../../../lyren/coda/files.md#a-program-for-a-processor) files and their input.
   Each states what it reads behind `//<`, and `//*` repeats that. It is the standard input
   and also the file whose path stands for the argument `@`. Behind `//=` stands a recorded
   run, from which the evaluator has to come to the same output and status.
   [reads.lyr](reads.lyr) lowers each program for the other system too. `read_pieces` ends
   with a short read, `read_long_input` takes 360,000 bytes in pieces, `read_no_room` keeps
   what did not fit for the next read, and in `read_wrong_paths` each error is a value of a
   program that ends with status 0. `read_then_fails` ends with a failure of its own. What
   such a program may not ask for yet stands in [read_refusals.txt](read_refusals.txt).
   [figure_programs.txt](figure_programs.txt) has the same for the time and random bytes,
   among them more bytes than one read gives and counts that no vec holds.
   [write_programs.txt](write_programs.txt) writes and changes files, and
   [list_programs.txt](list_programs.txt) lists folders, reads links and asks for the
   running folder, and [tree_programs.txt](tree_programs.txt) copies files and removes
   folders. [Transcripts](../../../next/host/transcript.txt) run `written` and `words` both
   ways: with `--memory` a program goes through the generator.
   [commands.lyr](commands.lyr) lowers each program of Program mode once more, as a
   [command](../../../../lyren/coda/command.md), and runs it in the
   [engine](../../wasm/README.md) of the Wasm suite, where it has to write the same and end
   the same way. That engine has no vectors and few steps, so the lanes, `text_scan` and
   `clause_loops` stay out. [command_programs.txt](command_programs.txt) has what only a
   command can do: nodes of a sum whose blocks come back, also where the walk needs no
   stack, input that a program reads, its error output, and the status of a failure. In
   `lists_in_places` a list grows through the place in its last node, and 128 KiB are too
   few if one of the 92 lists stays, or in `lent_blocks_go_back` if a block stays that `ref`
   lends. In `frames_in_a_cycle` 200 calls of a function wait with an array each, which
   Program mode refuses for a processor. [program_refusals.txt](program_refusals.txt) holds
   what Program mode refuses. [The entry tests](entry_refusals.lyr) check that
   64 integer holes give 64 digits in one page. Repeating four bytes 1,024 times
   twice gives 4 MiB. A third call would give 4 GiB and must report a full
   text space with status 3. With 2,048 holes the function itself reaches
   `limit steps` before it runs. Missing or non-unit `main` entries and non-printable
   results or failure payloads refuse with `unsupported entry@<offset>`, bare `fail`
   and an unsupported host effect refuse with `unsupported effects@<offset>`. An
   operation with `io` that has no form here refuses with `unsupported expression@<offset>`
   where it is declared, and `debug` of a cell where it is called. The
   bump heap (a `string` with a hole, also in the default of a field, a recursive sum),
   a box in a type that holds itself and a frame in a recursion that is no tail call refuse with
   `unsupported memory@<offset>`: the native runs of `fill` show the end of that memory.
   In `kept_inner_box`, searching `outer` reaches `nums`, which holds
   itself through a box. The next search starts at `nums` and must visit
   it again. Reusing the first search's marks gives `limit depth` at
   `box nil` instead of the required memory refusal.
   [constant_programs.txt](constant_programs.txt) hands out each kind of loan of a
   constant and reads it after another call took the frame, in Program and Library
   mode. The case of `constant_once` has fuel for one fill of its table and not for one in
   each turn. [constant_held_programs.txt](constant_held_programs.txt) holds such loans in
   partial applications, as a library, and lends tables of texts that are joined at run
   time. In `constant_lent` they hold a whole array, a row, a field, a range and a record,
   and are called after another function has used the frame.
5. Every module in [refusals.txt](refusals.txt), in
   [partial_refusals.txt](partial_refusals.txt), which has some of partial
   applications, in [closure_refusals.txt](closure_refusals.txt), whose closures would
   lose a write in a copy or lend that copy, in
   [counter_refusals.txt](counter_refusals.txt) and in
   [program_refusals.txt](program_refusals.txt), whose modules are lowered in Program
   mode, is accepted by `lsp_settle` and refused cleanly by `next_coda` with exit 1 and
   the expected verdict and source offset. Put new sources into these tables. The unit of
   this suite may have 122,879 bytes and is near that.
   In `callback_width` the last input is a `u128`. It is a leaf for
   [frame planning](../../../../lyren/coda/ref_plan.lyr) but too wide for
   [lowering](../../../../lyren/coda/types.lyr). Skipping that
   check moves the diagnostic from the lambda to the declaration of `read`.
   For [#5059](https://github.com/ubugeeei-prod/lyren/issues/5059),
   `type_too_large_called` calls the tenth result of `grow`. Frame planning walked
   each part of its type once for each way to it and ran out of fuel. Now
   [scanned.lyr](../../../../lyren/coda/scanned.lyr) records what it has walked.
   In `linked_depth` of [linked_refusals.txt](linked_refusals.txt) the scan has been
   through an imported function once when a use further down takes it past its 96
   levels, so it has to go there again. In `linked_edges` five modules call the one
   before six times each. Their edges only pass the limit if each use counts all of them.
   In `constructor_frees_number` a wrong guess for `f` frees the number 200000 as a box.
   Without the check in [applied.lyr](../../../../lyren/coda/applied.lyr) the program
   runs and prints `value (2, 2)`, since its two boxes share a place.
   [`inst_constructors`](instance_programs.txt) is the control, whose guesses are right.
6. The module of each program is one of Wire v2, which `verify`, the interpreter, the
   passes and the compilers read. `coda_dis` prints it where the suite looks at its
   instructions. In [pairs.lyr](pairs.lyr) stands a generated module of 507 functions with
   1,017 constants, most of whose numbers take two bytes.
   [`wire_carries`](entry_number_programs.txt) returns eight unsigned bit
   patterns. The [constant order](../../../../lyren/coda/wire/numbers.lyr)
   for i64 uses signed zigzag even here. The inputs cross the low word's
   carry for both signs and put the final two keys in reverse order.
   [`wire_constants`](programs.txt) adds three multiples of `2^32 - 31`
   with factors 1, 10,947 and 21,893. All three start at slot 5,478 with
   increment 303 in the [constant table](../../../../lyren/coda/wire2.lyr).
   They occupy slots 5,478, 27,693 and 7,696. The last value occurs again
   in `main`. Its lookup must find the same row, and the sum must be
   235,080,738,282,510 to return 37.
   [`wire_order`](programs.txt) mixes descending and ascending runs of lengths
   3, 2 and 2. The name `node` precedes both `nodeazzz` and `nodebaaa`. After
   the common four bytes, comparing `azzz` and `baaa` as little-endian words
   reverses their byte order. The result 30 checks the calls, and `verify`
   refuses a table that is out of order.
   [`wire_prefixes`](string_programs.txt) uses `path_mid` as the first name
   starting with `p`. Both `path_atom` and `path_at` match five bytes and
   then have `at`, so they have equal sort keys. The shorter name must
   move ahead. Above the pivot, `path_mid_extra` matches eight bytes,
   `path_miz` seven and `path_z` five. They must end up in that order.
7. The `semantics_shift` negative control mutates `next_coda` to drop the
   dynamic shift count guard (`ir_end_switch` -> `ir_end_jump`) and verifies
   that `shift_left 1 32` stops trapping and returns `1` instead, confirming
   that the test detects a missing shift guard. The `dropped_end` control makes
   `ir_goes_on` answer yes always. The tail call behind a failing argument then
   ends its block a second time, and `next_coda` has to refuse the function with
   `unsupported expression` at that call instead of printing it. No source reaches
   that refusal while each consumer asks.
   The `leaking_free` control removes the free-list push. The box loop must
   then fail with `oom` and status 1. The same copy of the filter also runs
   `joined_replaced` in one page for 100,000 turns. It must report a full
   text space with status 3 instead of returning 100000.
8. [deep_programs.txt](deep_programs.txt) has recursions
   [beside frames](../../../../lyren/coda/recursion.md), lowered with the request `PR`. Native
   programs and the evaluator have to agree, and the evaluator nests about 20 of these calls.
   [deep.txt](stress/deep.txt) goes further. Each call reads its frame again behind the call
   below, so 130,000 calls that wait give 130,000 only if each has kept its own numbers.
   With 131,073 calls the program ends with status 3 and says that the call stack is full.
   [deep_wide.txt](stress/deep_wide.txt) does the same with frames of 100,000 bytes, which
   the question has to count. [deep_refusals.txt](deep_refusals.txt) has a call below
   such a frame that takes more than the question leaves for calls that do not ask.
   Two controls in [deep.lyr](deep.lyr) change `next_coda`. The one that gives all frames
   the same address logs 4294967269 in place of 9. Without the question in front of a
   frame, 131,073 calls end in a trap. `deep_owner` and
   `deep_link_boxes` run in no command, since two pages leave them no heap.
9. [handler_programs.txt](handler_programs.txt) has [handlers](../../../../lyren/coda/links.md)
   whose clauses end with `k` or never call it, and `deep_links` and `deep_link_boxes` of the table above put
   a handler around themselves. `links_after_failure` needs the word of the outer link back
   behind a failure, and `links_provider` the provider around the handler in each clause.
   In `lost_nearest` a request passes an `attempt` and the handlers of other names. The
   stress test runs `links_turns` and `lost_turns` in one page. [program_refusals.txt](program_refusals.txt)
   has the clauses that stay refused, and [closure_refusals.txt](closure_refusals.txt) a
   handler in a library.

## Fixed array indices

In `array_extents` of [array_programs.txt](array_programs.txt), the first
and last words start at offsets 0 and 12. The [step limits](cases.txt)
include the return instruction. A read takes two or three steps, and a
write followed by a read takes five. The same write through a base one
byte above the last legal start must still trap. In `main`, read 3 and
17 before writing and reading 22. [Lowering](../../../../lyren/coda/README.md#fixed-array-indices)
takes this example from 40 to 27 interpreter steps and preserves 42.

The two large lengths use references to arrays of units. No storage is
needed for the elements. Pass the least signed word to both exports.
At length 2³¹ the unsigned comparison rejects it. At 2³¹ + 1 the
additional sign check must reject it. The largest signed word succeeds
in both cases. This distinguishes the two guards without a large allocation.

### Rows and ranges

In [row_loans](row_programs.txt), `a` and the two rows made from it
hold distinct words. After two writes the sum is 5 + 7 + 30 + 0.
[Direct row copies](../../../../lyren/coda/README.md#copies-into-a-fresh-array)
and range proofs reduce the frame from 80 to 64 bytes and the run of
`main` from 72 to 49 steps. The [cases](cases.txt) exercise the dynamic
upper bound, a reversed range and a negative signed endpoint. A slice
shorter than the written end must still fail.
