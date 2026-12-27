# Which calls embed replaces

[`embed`](README.md#passes-on-calls) writes a function in the place of calls to it. The
bodies are those from before the pass, and [embed.lyr](embed.lyr) decides before it
changes any function.

A function has a weight: one for each block and for each instruction other than a
literal or a charge. It can go into its callers if it has up to 20 blocks and 120
instructions, weighs at most 40, does not call itself and has no edge that leads back.

| Weight | Its calls go |
| --- | --- |
| Up to 10 | Always. A call takes about as much |
| 11 to 40 | If weight times copies is at most 80 |

There are as many copies as calls, but one less if nobody needs the function itself
afterwards: no export, no tail call and no [reference](references.md). So a function
with a single call goes at any weight up to 40, since it only moves. Generated programs
consist of such functions, one for each arm and for each step of a fold.

A tail call in the function becomes a call. It takes the frame that the function had, so
no run needs more frames.

The usual order [runs it four times](../../.x/bench/optimizer.md#a-row-with-two-ends--2026-12-26)
as `gather`, see [below](#small-modules). Programs have small functions that call each other.
More of them are light each time.

## How large the code gets

All of these hold at once:

- A module grows by at most half of its [work](README.md#refusals). If all calls bring
  more than that, only the lightest functions go: all up to the greatest weight that
  fits together with the lighter ones. What goes with its last call counts as saved. The
  calls of one weight go together or not at all, so the order of the functions plays no
  part.
- The passes behind `embed` still have to fit. The dearest of them in the usual order is
  `thread`, which takes 72,000,000 / 64 = 1,125,000 units of work. Only a module of more
  than 750,000 can meet this limit.
- A function gets at most 96 blocks this way. If its calls bring more, all of them stay.
  A lowerer keeps a [list of the values that each block needs](../machine/README.md),
  and without this limit a function of `lsp_check` had 55,530 entries where 12,288 fit.
- The calls of all functions bring at most three quarters of the work of the module
  before anything goes. The calls of a function that would bring more than is left stay.

Half as a limit for the module gave the fastest tools on 2026-12-26 for about the same
size. With a third, `lower` took 2 % more instructions than before the rule. With three
quarters, `link` had 37 % more bytes than before and was no faster.

## Small modules

`gather` does the same with the limits for the weight, the blocks and the length of a
function four times as high, and the module may grow by three times its work. It does so in
a module of less than 60,000 units of work and is `embed` in any other one. The program of a
user is that small, and the tools of this repository are not. Its loops call functions that
the generator wrote one for each arm, and a value of several words goes through the memory at
each of these calls. `nbody` of [Are We Fast Yet](../../.x/bench/awfy/README.md) took 0.6
times as long with it, `bounce` 0.8 and `towers` 0.7, and none of the twelve took longer than
the noise of the machine.

## A small change can move a whole weight

`next_generate` is so large that the second limit decides. With another one the program
would have these bytes:

| Most units of work | Bytes | More than the line above |
| --- | --- | --- |
| 1,090,000 | 1,287,342 | |
| 1,110,000 | 1,297,320 | 9,978 |
| 1,125,000 | 1,297,320 | 0 |
| 1,140,000 | 1,308,413 | 11,093 |
| 1,160,000 | 1,334,279 | 25,866 |
| 1,200,000 | 1,348,901 | 14,622 |

A change of its sources moves a weight in or out in the same way, so its size can jump
by about 26,000 bytes. [tool_sizes.lyr](../../.x/tool_sizes.lyr) allows it 1,343,488.
