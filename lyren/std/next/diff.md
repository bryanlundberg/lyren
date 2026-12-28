# What changes between two texts

[Library modules of the next dialect](README.md)

`env.std.text.diff` tells which lines go away and which ones come from one text to
another, and never more of them than necessary. `internal/diff` of Go and `difflib` of
Python do the same.

```text
$ cat page.lyr
// The changes from one file of settings to another.
let env.std.list.(cons, list, nil)
let env.std.text.diff

let main :=
  | () ->
    shown (
      diff.changes
        "name = demo\nport = 80\nlog = no\n"
        "name = demo\nport = 8080\nlog = no\nuser = web\n"
    )

let shown : list diff.change -> () / log :=
  | nil -> ()
  | cons (it, rest) -> (
    log "${it.before.line}+${it.before.count} -> ${it.after.line}+${it.after.count}";
    shown rest
  )
$ lyr exec page.lyr
1+1 -> 1+1
3+0 -> 3+1
value ()
```

## The changes

`changes : str -> str -> list change / alloc, fail oom, diverge` gives the changes in
their order.

| Type | Fields |
| --- | --- |
| `change` | `before`, the span of lines of the first text that go, and `after`, the span of lines of the second text that come |
| `span` | `line`, the number of its first line from 0 on, and `count` |

- A span without lines stands in front of its line. One of the two spans of a change
  can be without lines, but not both.
- Between two changes is at least one line that stays. Equal texts have no change.
- A line holds its break, so `b` at the end of a text and `b\n` are two lines.
- Two texts can have several shortest ways from one to the other. This is one of them,
  not always the one that `diff` takes.

## How it searches

The search of Myers goes from both ends of a box of lines, one change more in each
round, until the two ways meet. The point where they meet lies on a shortest way, and
the search goes on in the two parts of the box. Lines that are the same at the start
and at the end of a box cost one comparison each.

- The search owns 16 bytes for each line of both texts, in an arena that it gives back.
- Its time grows with the lines times the changes among them. Two texts of 120,000
  lines with five lines that differ take a [moment](../../../tests/next/text/diff/long.lyr).
- Two lines are compared by their lengths first, and by their bytes if those are equal.
  The library in S0 gives each line a number first. This module does not, so a text of
  many equal long lines that change a lot costs more here.

## Cases

The [cases](../../../tests/next/text/diff/cases.lyr) are those of the
[library in S0](../text/README.md#differences), with the example of the paper by
Myers, and 30 pairs of drawn texts. A program in Python checked for each pair that the
changes lead from the first text to the second and that no way has fewer lines, by a
table of the longest common subsequence. The
[transcript](../../../tests/next/text/diff/transcript.txt) runs them with the evaluator
and as a native program.

The module does not write the format of `diff -u` yet. The library in S0 does, as
`unified`.
