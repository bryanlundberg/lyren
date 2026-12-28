# Texts between tasks

[Library modules of the next dialect](README.md)

`env.std.channel` sends texts from one task to another, also to one on another
[worker](../../generate/turns.md#tasks-on-other-workers). Workers share no memory. So if
several need one value that changes, one worker owns it, and the others ask that one:

```text
let keeper : ref line -> ref (cell u32) -> () / async, net, alloc, state, diverge :=
  | end words -> match channel.receive end with
    | ok (some text) -> (
      cell.set words (cell.get words + u32 (str.len (string.view text)));
      let answer := "${text} is kept";
      let _      := channel.send end (string.view answer);
      keeper end words
    )
    | _ -> ()
```

[owner.lyr](../../../tests/next/channel/owner.lyr) is the whole program, with one worker
that owns the value and two that ask.

| Function | What it does |
| --- | --- |
| `open body` | Lends both ends to `body` and closes them on return, failure or cancellation |
| `pair ()` | Makes a line and gives both ends away, for tasks that outlive the function. The program has to close them |
| `close end` | Closes an end. No task may use it any more |
| `send end text` | Sends a text. The task waits while the line is full |
| `receive end` | Waits for the next text. The answer is `none` once after the other end has finished, and always if it is closed |
| `ask end text` | Sends a text and receives the one that answers it |
| `finish end` | Says that no text follows. The other end can still send |

Both ends can send. The texts come out whole and in the order in which they went in.

- **An end belongs to one task at a time.** A long text goes over the line in several steps.
  If two tasks send at one end, their texts can mix. So give each task that asks a line of
  its own. That is also faster than taking turns.
- **A line that is full makes the sender wait.** 32,768 bytes fit each way. Two
  tasks that both send long texts and do not receive can wait for each other forever.
- **`none` comes once for a `finish`.** An end is a number and keeps no state, so a task
  that receives again then waits until the other end closes.
- **`open` owns both ends.** It closes the first and then the second before the
  caller sees the outcome, as the [recorded run](../../../tests/next/channel/cleanup.run)
  shows. `body` has them on loan and may
  [give none of them away](../../../tests/next/channel/returned.lyr). Use `pair` when the
  caller needs to [keep an end](../../../tests/next/channel/kept.lyr) or close it explicitly.
  The checker does not see whether a program uses an end of `pair` after its `close`.
  A function without a name writes the types of its inputs, as in
  `| (near : ref line) (far : ref line) -> ...`. What `body` gives has to be an owned
  value, such as a `string`. The checker cannot tell an unrelated `str`, function or
  future from one that holds an end, so it stops the use of either. The constructor
  `held` is public, so a program can still make an end of a bare number.
- **A task leaves its worker only without `fail` in its effects**, as
  [turns.md](../../generate/turns.md#tasks-on-other-workers) says. So `receive` answers
  with an error if it has no memory. If the task allocates itself, put
  `with (attempt oom)` around that.
- **What a program receives stays in its memory** until it ends, as with
  [connections](tcp.md#what-this-version-does-not-do).
- **The evaluator does not run it yet**, since `receive` pauses inside of an `attempt`. Use
  `lyr exec --native`.

## How it works

A line between workers is a queue in memory that all threads of the program share, and
only the runtime can reach it. A text goes there and comes out again without the system.
The system has a part only if the receiver sleeps, and then the sender wakes it. The
receiver first looks for the answer for a moment, since that is often sooner there than a
thread wakes. [turns.md](../../generate/turns.md#lines-between-workers) has the details.

A program without workers uses a pair of connected sockets instead, and so does one that
has more than 120 lines open, from the next line on. That is why the effect is `net`. See
[`pair_peers`](../../elaborate/host.md#connections).

## What is missing

[Chapter 21](../../.x/spec/21-resources.md) has a channel for every type that may
go to another task. Its ends are owned values that close themselves, and the program says
how many values fit. This version takes texts only, so a program has to write its values
as texts and read them again. Values need the generator, which already writes the result
of a `fork` for another worker.
