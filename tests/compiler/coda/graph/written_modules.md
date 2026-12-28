# Modules that a program writes

Many rows of the [graph suites](README.md) need a module at a limit, or one that would take a
wrong algorithm too long. Such a module is large, so a program writes it, and EDIT says which
one.

## Limits

For the module `limit`, EDIT is a request to [limits.lyr](limits.lyr), which writes a module
of that size. Each limit has a line for the largest module that fits and one for the next
larger one. A tool also refuses a module that could spend its budget, so rows of a few
thousand blocks have such lines too. The same program writes a byte behind a module that a
line of a table cannot hold.

## Functions of one kind

For the module `apart`, EDIT is the number of functions that [apart.lyr](apart.lyr) writes.
Their loads take turns at many addresses, and a pass that looks for each one among the last
accesses spends its budget before it has an answer.

With a `q` before the number, each function has 4,095 divisions on one branch and 4,096
remainders on the other. All divisions, including one in the entry block, have the same
hash. The first lookup must discard the whole sibling branch once and keep the entry
quotient for the last lookup.

With an `i` the number counts block inputs after the entry. Each receives the preceding
value or the original one, and a loop may give it back to itself. A scan of the whole
function per change runs out of steps at 3,200.

With a `j` the number counts functions. All 3,000 inputs in each chain also feed a final
block. Its list starts with 1,024 copies of the original value. Checking those copies on
every visit runs out of steps at `j8`. Keeping one copy lets [the
pass](../../../../coda/graph/inputs.lyr) drop all 3,001 inputs in each function.

With an `r` the last input changes first. Each preceding input then gets itself back on one
edge and its predecessor on the other. At `r4094` the entry and exit bring the function to
the limit of 4,096 blocks. Moving the uses of inputs that already have replacements or
following the chain again on every edge spends the budget. Only the first block after the
entry should gain a literal.

With an `s` the number counts functions of 63 blocks, the most that take the [quick
dominator search](../../../../coda/graph/flow.lyr). The first 62 blocks form a path to a
switch. Its 1,024 cases alternate between blocks 2 and 3 and the default also goes to 3. The
two targets need just two climbs of the path per search. In `s240` the verifier keeps the
blocks for `report fold`. Nothing folds, so all 4,354 cells of each function stay.

With an `n` that many functions hand on 128 inputs, each to the next one in three calls. All
of them are 7 in the end, which [given](../../../../coda/graph/given.lyr) finds as long as
its table has room for each input of a call: with `n171` and not with `n172`. The second
table has a row for each input and ends between `n256` and `n257`.

With a `c`, `f0` calls a function with one literal and that many charges. Up to 128
instructions of this kind go where the call was.

With an `l`, `f1` has that many literals and gets one more from its only call. A pass has
places for 7,900 numbers, and `given` needs one for each input that it drops. Without places
of its own the sum in `l7900` came out as 7,901.

With a `b`, `f0` calls three functions once each, of that many blocks, of 32 and of 3. With
`b60` the function around the calls gets 96 blocks. With one more the largest stays.

With an `o`, so many functions have 10,000 charges each and call a small one of their own.
[move](../../../../coda/graph/tails.md#what-a-move-costs) writes 30 of them. Behind `share`
less of the request is left, and it writes 10. Behind ten other passes it stops after 12 of
16 functions.

With an `x`, each of so many functions returns what the next one gives. Those with an odd number
stand behind all others, so whether [answers](../../../../coda/graph/answers.md) begins with the
first function or the last one, each time only one of them gets an answer. With `x23` the search
takes too long, and no number may come of it then.

With an `h` the number counts calls of `f1`, each with 128 of 3,000 literals. All literals
have one hash in the [table of constants](../../../../coda/graph/locals.lyr). In `h100` a
search without a bound spends the steps of `compile`.

## Far behind the start

For the module `stretched`, [stretched.lyr](stretched.lyr) writes sums and
bytes far behind the start of a function, at both sides of the most that a pass takes.

With an `e`, `fold` makes a function of that many cells
longer by two. The new code of `e65533` takes all the space that a function has. Up to
`e65529` the [copy](../../../../coda/graph/plain.lyr) asks for space once for the whole
row.
