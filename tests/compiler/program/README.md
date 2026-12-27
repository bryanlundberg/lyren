# Programs of a user

The bootstrap job of CI runs [replay.lyr](replay.lyr) with the
[packaged tools](../../../lyren/generate/program.md#packaged-tools). For each
program `NAME.lyr` of this directory it writes the tree image, the table of its
declarations and what the checker solved for it, asks the generator for the
[program of a user](../../../lyren/generate/program.md) with request `P`, binds it with
its runtime, links it and runs it. `NAME.out` has its standard output, its standard error
and its exit status. An output of 4,096 bytes or more shows its length.

The replay asks for 16 MiB so that programs soon reach a limit. A program with
workers gets [15 MiB](../../../lyren/generate/room.lyr). To reproduce
[full_before_spawn.lyr](full_before_spawn.lyr), omit `--memory`. An explicit
`--memory 16` leaves enough room to start a worker that waits for a caller.
`NAME.256.out` is for a run with 256 MiB. The comment at the top of a program says what it
shows. To add one, write both files. A program without its `.out` and an `.out` without
its program stop the replay, and it prints how many runs passed.

On Linux on x86-64 each program is built a second time [through
Coda](../../../lyren/generate/program.md#through-coda) and has to do the same. The lifter
has to refuse those that start programs or use workers. The suite fails if fewer than
77 runs go through Coda. Raise the number in replay.lyr when new programs do.

The generator writes each program twice, with request `P` and with `p`, which takes no
[draft](../../../lyren/generate/drafts.lyr) of an earlier pass. The two have to be the
same. The [conformance shards](../../../lyren/.x/tests/) compare `V` and `v` in the same
way.

The binder gets each program twice, too: with the marks in front of the declarations of
its runtime, where it keeps [what the program
uses](../../../lyren/build/native/README.md#a-library-in-front-of-a-unit), and without
them. The two images have to be the same.

The checker accepts all of them. The
[placement replay](../placement/README.md#value-programs) and the
[conformance shards](../../../lyren/.x/tests/) run programs of a test, whose
events show what happened to each slot.

Each of these changes makes the suite fail:

- A program that loads all of its texts in one function: `optimize` refuses long with
  `G9`. One that begins a new text for each part of a long one: long prints
  other texts.
- A draft that stays although a function of its group was found later: drafts differs
  from the program without drafts. One that forgets which helpers it uses: fitting does.
- A division that does not read what the checker proved: refined tests its divisors.
- A generator or a C0 that writes the digits of `word_and` in another way: the linker
  does not know the function that joins bits. Teach it the new one.
- A load that forgets the sign, a store that keeps the upper bits of its word or puts a
  half in one byte, a wrong place of the first word of a block or a check that takes the
  length for an index: placed or placed_vectors print another number.
- Loads in place at every level, or up to two levels later: C0 refuses levels, whose
  program nests too deep.
- A factor of a divisor that is one off or lacks its last bit: divisors prints other sums.
- A machine that starts without the tags in front of its slots: tags prints another number.
- Calls for all elements: placed calls `octet_signed`.
- A drop that forgets the slot: reuse prints `main failed with oom`.
- [counted.lyr](counted.lyr) checks immediate release under a box, slot reuse
  after the final weak release and local execution for two layers of boxes.
- [count_cleanup.lyr](count_cleanup.lyr) retires a nested handle before
  the child tries to upgrade it, with and without a spare worker. It also
  checks a single boxed payload.
- [count_drop.lyr](count_drop.lyr) moves the final owner of a receiver
  with a declared destructor to a child. The replay checks that the
  generator allows its frame to leave.
- [count_logs.lyr](count_logs.lyr) checks the child's own log and its
  destructor log before a text result, with and without a spare worker.
- [count_cancel.lyr](count_cancel.lyr) checks that a sibling failure
  discards the result but keeps the final release and its log.
- [count_race.lyr](count_race.lyr) checks that a paused loser drops its
  handle before the caller gets the winner. A weak upgrade succeeds until
  the caller drops the returned handle.
- [shared_counts.lyr](shared_counts.lyr) races a weak upgrade against final
  release. After both joins no strong handle may remain. The program also
  checks a live and a dead payload separately and transfers two strong handles
  for the same slot. The replay counts the forks eligible for another worker.
- [full_awaited.lyr](full_awaited.lyr) and [full_shared.lyr](full_shared.lyr) fail with
  `oom` on another worker, and the `await` hears it. The replay checks that these tasks
  leave: one that stayed would print the same.
- A local arena that takes memory for its name: arenas prints nothing and ends with
  status 1.
- Generations of a provider that do not start over: generations breaks the rule that a
  provider handle must not outlive its provider.
- A provider that takes the number behind the last one in use, even if one before it is
  free: waiting_arenas ends with status 3 and a full provider table.
- A slot from the list that drops nothing: reuse prints the same.
- A slot from the list that keeps its block: blocks says that the array space is full.
- A push, a box or a constructor that ends the program without room for its block:
  full_requests stops before its first `refused`, or before the next one.
- A slot from the list that drops its block before it leaves the list: kept prints
  `main failed with oom`.
- A drop that calls itself for each field: deep prints nothing and ends with
  status 1. Only deep notices it.
- A last call that keeps the frame since the function owns a vector or a box: last_calls
  ends with status 3 and a full call stack.
- A pass of Coda that takes a count that nobody knows for a number: moved_halves prints
  1608028106 and 1 in its third line.
- A buffer that starts over when it is full: output prints its last 9 bytes.
- An entry that waits for the end: texts prints no `before`.
- Functions that leave room for 10 calls instead of 20: nested completes.
- Functions that all ask for room: leaf stops before its first entry.
- A call that ends a sequence but gives no tail call: lines ends with status 3
  before its last line.
- A text that stays although its owner ends: freed_texts, freed_states, freed_items,
  freed_rows or shown_texts fails with `oom`.
- A field of an element that is read as a value and no loan: freed_rows ends the text of
  the element with the reader, and its next read never ends.
- A `stack.array` that keeps the words of its block: unwritten ends with `value 6`.
- Texts that do not count the blocks of arrays: shared completes.
- A block that has the word of its size within its power of two: tables stops before
  its first entry.
- A table that takes no space: constants gives another prime.
- Built texts that start where the tables lie: constants gives another prime.
- A worker that serves requests for the arena of its caller: spread gives another count
  for the next vector.
- A text of a worker that keeps its key, or octets that the caller does not take: spread_texts
  prints another text. If it leaves a file open, `again` runs out of descriptors.
- A worker with a loop that keeps its queue, or a caller that keeps a pipe for it:
  spread_talks runs out of descriptors. One that nobody stops: it never ends.
- A worker that reads a different port before accepting a caller on Linux:
  spread_talks prints `same port no`.
- A result block allocated after the worker starts: full_before_spawn prints the
  array-space error but times out joining the idle worker instead of exiting with 3.
- A task with connections that starts again at home when its worker is full: full_beside
  waits for a second caller.
- A text for the log alone that fails with `oom`: full_shown completes.
- A full call stack that is a failure or that runs the cleanup: cut_short writes a line more.
- A task that leaves although it writes to a vector around it: spread counts the tasks
  that may leave.
- A task that leaves although a call of it writes to a place around it or waits: at_home
  prints other numbers and counts more tasks.
- A generator that takes a write of a number for one of a whole input: written_numbers is
  an unsupported instance.
- A program with tasks on other workers, with files or with other programs that does not
  say so in its [second line](../../../lyren/generate/program.md), or one with log entries
  alone that does: the replay names it.
