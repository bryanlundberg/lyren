# Samples

[Library modules of the next dialect](README.md)

With `env.std.testing.sample` a [test](testing.md) draws its inputs and says what holds
for all of them. Where a sample misses something, the module looks for a smaller one that
does, too, and the report shows that one. No type needs a function for it.

```text
$ cat middle.lyr
let env.std.testing.(it, missed, suite)
let env.std.testing.sample.(draw, each, up_to)

let greatest : u64 := 0xffffffffffffffff

let middle : u64 -> u64 -> u64 :=
  | a b -> (a + b) >> 1

let between : () -> () / alloc, fail oom, draw, missed :=
  | () -> (
    let a := up_to greatest;
    let b := a + up_to (greatest - a);
    match middle a b with
      | n when a ≤ n ∧ n ≤ b -> ()
      | n -> missed ("${n}", "one from ${a} to ${b}")
  )

let main :=
  | () ->
    with suite (
      with (it "the middle of two numbers lies between them") (each 1000 between)
    )
$ lyr test middle.lyr
FAIL the middle of two numbers lies between them
  sample 1 of 1000 drew 9223372036854775808, 0
  expected one from 9223372036854775808 to 9223372036854775808, found 0
0 passed, 1 failed
lyr: Test failed.
```

The sum has no room in 64 bits. With `a + ((b - a) >> 1)` the test passes.

| Function | What it does |
| --- | --- |
| `each count body` | Runs the body on so many samples, and shows the smallest one that missed something |
| `seeded seed count body` | The same with other samples. `each` has the seed 0 |
| `draw most one` | The operation behind all of these: a number from 0 to `most`. With `one` above 0 it is 0 once in so many draws |

| A draw | Its values | The simplest one |
| --- | --- | --- |
| `up_to most` | From 0 to `most`, an `u64` | 0 |
| `between first last` | From `first` to `last`, an `i64` | The one nearest to zero |
| `index count` | A place below `count`, for `xs[index (vector.len xs)]`. Without any it is 0 | 0 |
| `flag ()` | `true` or `false` | `false` |
| `character ()` | The number of a character of Unicode, most often a letter or another one of ASCII | 97, an `a` |
| `fill most item xs` | Puts at most so many items behind those of a vector, each from `item ()` | None |

A function that draws is a generator, so there is no type of generators to learn. It has
`draw` in its row, and `match`, a loop and other functions work in it as anywhere else:

```lyren
let word : u32 -> mut {r} builder -> () / draw, alloc, fail oom, state r, diverge :=
  | 0 _ -> ()
  | n b -> match flag () with
    | false -> ()
    | true  -> (
      builder.add_char (character ()) b;
      word (n - 1) b
    )
```

- **A sample is a row of numbers.** `each` keeps what it answered to `draw`. After a miss it
  runs the body again and answers from a row with some numbers left out or with one of
  them smaller, and zeros behind the end. Each answer is still at most `most`, so a
  smaller sample is one that the body could have drawn, also where one draw depends on
  another. The report names the row, then what the body [notes](testing.md), then what it
  missed.
- **What gets smaller.** Up to eight numbers in a row go at once, and a search finds how
  small each one can be with the others as they are. It trades nothing between two numbers.
  So the row above stays at 2⁶³ and 0, though 1 and 2⁶⁴ - 2 miss the same thing and come
  first in the order of rows. After 5,000 runs the smallest row so far stands.
- **Which numbers come.** One in eight draws gives 0, 1, `most` or the number before it.
  Three in eight have any count of digits, each as often, and the rest are spread evenly.
  With `most` below 16, and with `one`, all are spread evenly.
- **The same each time.** A program draws the same samples in each run and on each
  machine, so a test that passed goes on to pass until the program changes. Give
  `seeded` a number from [the system](random.md) for others.
- **A body starts afresh.** What it keeps from one run to the next, in a place or in a
  [state](handlers.md) around `each`, may let a smaller row pass or miss by chance. If the
  smallest row misses nothing in the last run, the report says so.
- **Storage.** Take an arena within the body, so that each sample gives its storage back.
  `each` has one of its own for its rows. A row that has no room there goes on with zeros.
- **Failures.** Only what is missed counts. A failure that the body does not answer with
  `attempt` leaves the program, and nothing looks for a smaller sample.
- **Output.** Whatever the body does happens in each run, so a `log` in it writes a line
  for every sample. `note` waits for the report.
- **No proof.** That 1,000 samples passed says nothing about the next one. A
  [proof](../../.x/spec/09-types.md#propositions-and-equality) does.

[samples.lyr](../../../tests/next/testing/samples.lyr) has laws of
[large integers](big.md), [base64](encoding.md), the [heap](heap.md) and the
[deque](deque.md), and [ranges.lyr](../../../tests/next/testing/ranges.lyr) those of the
draws. [smaller.lyr](../../../tests/next/testing/smaller.lyr) misses something in each case,
and the [transcript](../../../tests/next/testing/transcript.txt) shows the smallest samples.

## Not yet

- The evaluator reaches a [limit](../../interpret/README.md) after some thousand samples and
  ends with N36. `lyr test` runs a native program.
- No function draws a text, and `fill` fills vectors alone. Write a loop as `word` above
  for another container.
- A miss does not stop the case, so a body that goes on after one may show several lines.
