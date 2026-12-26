# Coda IR

Follow a loop that adds the numbers from 5 down to 1. Coda makes each trip around the loop explicit, right down to the two values that start the next round.

## Read a module from the outside in {#module}

Coda is an intermediate representation (IR) that a compiler can hand to a verifier, an interpreter or a code generator. You can write it directly. Here is the entire [sum.json](https://github.com/ubugeeei-prod/lyren/blob/main/coda/examples/sum.json) module in [Wire v1](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/README.md), Coda's JSON format.

```text
{"version":1,"exports":["sum"],"functions":[
  {"name":"sum","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["const","i32",0]],"end":["jump",[1,0,1]]},
    {"args":["i32","i32"],"body":[],"end":["switch",2,[[0,2]],[3]]},
    {"args":[],"body":[],"end":["return",3]},
    {"args":[],"body":[["add",3,2],["const","i32",-1],["add",2,5]],"end":["jump",[1,6,4]]}
  ]}
]}
```

Start with `exports`. A caller can ask for `sum`, and `results` promises one 32-bit word. To find the function's inputs, read the `args` of block 0, the first block in the list. It takes one word. Each block runs its `body` in order and then executes its `end`, even when the body is empty.

## Number the values {#values}

Write a small number beside each input and each instruction result, starting at zero. Keep counting across block boundaries within the function. In block 0, value 0 is the caller's number and value 1 is the constant zero. With input 5, those two values hold 5 and 0.

Read the edge `[1,0,1]` in two parts. The first 1 names the destination, block 1. The remaining 0 and 1 name the values to pass. Block 1 binds them to its own two inputs, values 2 and 3. Call these the remaining number and the running total.

The next line uses numbers in three different ways. In `["switch",2,[[0,2]],[3]]`, look up value 2. If it equals the literal 0, go to block 2. Otherwise go to block 3. Neither destination takes arguments.

## Follow the edge back {#loop}

With 5 remaining, take block 3. Its first addition defines value 4 as the total plus the remaining number, giving 5. Value 5 holds the constant -1. The last addition defines value 6 as 5 plus -1, giving 4. The edge `[1,6,4]` sends the new count first and the new total second.

Write down the pair each time you enter block 1. The first round alone can be misleading because the new count happens to equal the number of the value holding the new total.

```text
(5, 0) -> (4, 5) -> (3, 9) -> (2, 12) -> (1, 14) -> (0, 15)
```

The final switch takes block 2. Its `["return",3]` reads the total from the latest visit to block 1. Every path to block 2 passes through block 1, so that input is visible here. We say that block 1 dominates block 2.

## Verify and run the loop {#run}

After booting the toolchain on Linux x86-64, run this in Bash at the repository root. The [Coda setup guide](https://github.com/ubugeeei-prod/lyren/blob/main/coda/README.md) also gives the linking steps for Apple silicon.

```text
lyr=$(cat .work/boot-path)
"$lyr" build //coda/graph:verify --profile release
"$lyr" build //coda/graph:evaluate --profile release
P=.work/release/coda+graph
"$P/verify" < coda/examples/sum.json
{ echo '29 sum 5'; cat coda/examples/sum.json; } | "$P/evaluate"
```

The verifier succeeds silently. The interpreter reads a line giving the fuel allowance, export name and argument, followed by the module. Expect `return 15`. Change only 29 to 28 and you get `inconclusive fuel`.

Count one unit for each instruction and each block ending. Entry costs two units for the constant and the jump. Each of five rounds costs five for the switch, three instructions and the jump back. The final switch and return cost two more. At 28 units the total is already 15, but the interpreter cannot take the return step. Running out of fuel leaves the outcome open.

## Diagnose a missing value {#visibility}

Suppose you change `["return",3]` to `["return",4]`. The last addition to the total seems like a good place to find the answer. Try input zero on paper. The path is immediately 0 to 1 to 2. Block 3 never computes value 4.

The [verifier cases](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/cases.txt) call this edit `loop_value`. Expect `G1@sum.2.0`. Value 4 comes later in the text and its block does not dominate the use. The location names block 2 and instruction 0, the ending of this empty block. Passing the total through block 1 supplies a value even on the first visit.

If you instead see `P4` after reformatting the file, check field order. Wire v1 requires `args`, `body`, then `end`. A JSON tool that sorts keys can change whether the reader accepts a module.

## Exercise — swap two inputs {#swap}

In [moves.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/moves.json), the function `swap` starts its loop with a count and the pair 1 and 2. Values 4 and 5 hold the pair. Value 7 is the decremented count. Predict the two results after one round and after two by reading the jump.

```text
["jump",[1,7,5,4]]
```

Using the tools from [the loop example](#run), check both predictions.

```text
M=tests/compiler/coda/graph/modules/moves.json
{ echo '100 swap 1'; cat "$M"; } | "$P/evaluate"
{ echo '100 swap 2'; cat "$M"; } | "$P/evaluate"
```

## Solution — read both values first {#solution}

The [execution rules](https://github.com/ubugeeei-prod/lyren/blob/main/coda/.x/spec/semantics.md) take all the arguments of an edge before binding any destination input. The first jump back takes the old 2 and the old 1. The second reverses them again. The [interpreter cases](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/runs.txt) expect `return 2 1` and `return 1 2`.

If you get two copies of 2 on paper, you overwrote value 4 before reading it. A compiler moving these values between registers has to avoid the same mistake. In [Coda optimization](/learn/coda-passes/), follow a rewrite that changes which edge carries an argument.
