# Static texts in Coda modules

[data.lyr](data.lyr) keeps one record for each different text: its length and its
bytes, aligned to 4. It writes them as the F0 [start data](../../coda/graph/data.md) of
the module.

## Finding a record

Between the declaration and Wire traversals, the 8,192 words of the
[DFS table](frame_graph.lyr) index the records by a
[hash of the decoded bytes](../syntax/arena.lyr). The first traversal
clears its rows on return. The second clears them on entry. Each probe
advances one slot farther than the last, comparing lengths and bytes
at occupied slots. After 32 probes, scan the pool. Slots stay occupied
throughout lowering, so the same string always reaches the same record,
even if the index fills up. A new record always goes at the end.

## Where the records stand

Library and World modes prefix the records with the initial bump cursor at
address `0`. The bump heap starts behind them.

Program mode has no bump heap. The records start at `4160`, behind the error
buffer, and stand in front of the request header and the frames. The addresses
of those go into the first function already. So [`fr_count_texts`](frame_scan.lyr)
adds up the records of all literals before that, also of those that nothing
reaches. It goes through the node records and not down the tree, so a new place
for a literal, as the default of a field, needs no line there. A walk that misses
one would let its text take the room that the escapes of another literal leave,
and the verdict would depend on that one.

In Library mode the same count tells whether the frames have to stand behind the
texts.
