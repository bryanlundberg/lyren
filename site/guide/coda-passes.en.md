# Coda optimization

This page follows two optimization passes of Coda. The first removes a comparison with zero and lets the branch test the value itself. We check that both paths give the same result before and after.

## Read the original branch {#branch}

A pass examines a module and rewrites parts of it. Start with `is_zero` in [turned.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/turned.coda). If the numbers in the edges are unfamiliar, review the loop in [Coda IR](/learn/coda/). Here is the entry block.

```text
{"args":["i32"],"body":[["const","i32",0],["eq",0,1]],"end":["switch",2,[[0,1,0]],[2]]}
```

Call the argument x. Value 1 holds zero and value 2 holds the result of comparing x with zero. For x equal to 9, the comparison gives 0. The explicit case `[0,1,0]` matches and passes x to block 1, which doubles it to 18. For x equal to 0, the comparison gives 1. The default edge goes to block 2, which returns 7.

The easy mistake is to read the zero in the case as a test for x equal to zero. It tests the result of `eq`. Here the explicit case means the comparison was false.

## Let the switch do the comparison {#fold}

The `fold` pass recognizes a [shorter test](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/shorter.md). It can switch directly on x if it also exchanges the destinations. Once the switch stops reading the comparison, `dead` can remove both the comparison and its zero constant. Find the new entry in [turned_less.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/turned_less.coda).

```text
{"args":["i32"],"body":[],"end":["switch",0,[[0,2]],[1,0]]}
```

Now zero goes straight to block 2. Every other input takes `[1,0]`, which still gives block 1 the original x. If you change only the operand of the switch and leave the old edges in place, input 9 returns 7 and input 0 returns 0. Even that broken version has the right number and types of arguments on each edge.

## Ask for a report and a module {#report}

After bootstrapping on Linux x86-64, run these commands in Bash at the repository root. See the [tool setup](https://github.com/ubugeeei-prod/lyren/blob/main/coda/README.md) for Apple silicon. Use the pass order from the `turned` and `turned_counted` cases in [passes.txt](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/passes.txt).

```text
lyr=$(cat .work/boot-path)
"$lyr" build //coda/graph:optimize --profile release
"$lyr" build //coda/graph:evaluate --profile release
P=.work/release/coda+graph
M=tests/compiler/coda/graph/modules
{ echo 'report fold dead fold dead'; cat "$M/turned.json"; } | "$P/optimize"
{ echo 'write fold dead fold dead'; cat "$M/turned.json"; } | "$P/optimize"
```

Look for `fold is_zero 1` and `dead is_zero 2` in the report. One switch changed and two values disappeared. The last line, `cells 457 407`, counts two-byte cells across the entire module before and after the passes. It tells you how much space the graph takes. You would need a separate measurement to say how fast the code runs.

The second command prints a module. The [optimizer](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/optimize_main.lyr) checks each rewritten function and keeps the previous version if verification fails. Check the report for `refused` before attributing an unchanged function to a missed opportunity.

## Compare both paths {#compare}

In the same shell, give the interpreter the original module and then the output of `write`. Keep its request line ahead of the JSON. Feeding it the output of `report` would give it a list of changes where it expects a module.

```text
{ echo '200 is_zero 9'; cat "$M/turned.json"; } | "$P/evaluate"
{
  echo '200 is_zero 9'
  { echo 'write fold dead fold dead'; cat "$M/turned.json"; } | "$P/optimize"
} | "$P/evaluate"
```

Both should print `return 18`. Change 9 to 0 in both requests and expect `return 7`, as in [runs.txt](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/runs.txt). These inputs catch reversed edges. To see why the rewrite works for all words, split them into zero and every other word. In each group the two versions reach the same block with the same inputs.

## Find a second use {#uses}

Compare `one_if_zero` in the same two files. Its rewritten ending is `["switch",0,[[0,2,2]],[1]]`. In the case `[0,2,2]`, the first 2 names a block and the second 2 supplies the comparison result to that block. The block returns its input. With x equal to zero the caller gets 1.

The comparison has lost its role in choosing a destination, but it still supplies a result. This explains why the report has `fold one_if_zero 1` and no corresponding line for `dead`. Running the same passes again leaves that use intact.

## Follow a byte through memory {#loads}

Open [loads.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/loads.coda) and [loads_after.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/loads_after.coda). In `forward_byte`, a store puts 65 at the given address. Two loads read it, with a `write` between them. That action sends a byte to output and leaves memory alone. The [loads pass](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/loads.lyr) can reuse 65 twice. At address 0 the function prints `A` and returns 130.

Now read `trunc_byte`. The store takes 300, but only its low byte reaches memory. The first load gives 44 because 300 minus 256 is 44. Reusing 300 twice would give 600. The pass keeps the first load and uses its result twice in `["add",2,2]`, giving 88.

```text
{ echo 'report loads'; cat "$M/loads.json"; } | "$P/optimize"
```

Look for `loads forward_byte 2` and `loads trunc_byte 1`. This pass tracks matching addresses and widths within one block, and on into a block that only this one leads to. A call can change memory, so the pass discards what it knew before the call.

## Exercise — remove an unused load {#exercise}

The same module reserves one page of 65,536 bytes. Its function `unused_oob` takes an address, reads four bytes and returns the constant 7. Could `dead` safely drop the read? Try addresses 0 and 65536, then find the last address at which the read fits.

```text
{"args":["i32"],"body":[["load32",0],["const","i32",7]],"end":["return",2]}
```

## Solution — preserve the trap {#solution}

Address 0 gives `return 7`. At 65536 the first byte already lies outside the page, so the result is `trap`. Removing the read would let that call return 7. The [action tests](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/actions.txt) check both outcomes.

The last valid start is 65532. It spans bytes 65532 through 65535. Starting just one byte later puts the fourth byte outside the page. Under the [execution rules](https://github.com/ubugeeei-prod/lyren/blob/main/coda/.x/spec/semantics.md), even an instruction whose result nobody reads can end the run. That is why counting uses alone cannot decide which instructions to delete.
