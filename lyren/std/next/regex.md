# Searches with an expression

[Library modules of the next dialect](README.md)

`env.std.regex` finds in a text what an expression describes, takes the parts of it out and
puts something else in their place. `find` and `matches` of a [text](text.md) are faster
where they can say it.

```text
$ cat dates.lyr
let env.std.(regex, regex.(hit, regex), text.builder)

let r := arena 1000000

let main :=
  | () -> (
    let date := mut (regex.parse_in r raw "(\d{4})-(?<month>\d\d)-(\d\d)");
    let text := "from 2026-12-24 to 2027-01-06";
    let days := regex.fold (told text) "" text date;
    log "days:${days}";
    match regex.first text date with
      | none   -> log "no day"
      | some x -> (
        let groups := regex.groups_of x text date;
        match regex.group 2 groups with
          | some at -> log "the first one is in month ${regex.part at text}"
          | none    -> ()
      );
    let page := mut (builder.empty_in r);
    regex.replace "$3.$<month>.$1" text date page;
    log (builder.view page)
  )

let told : str -> string -> hit -> string :=
  | text line x -> "${line} ${regex.part x text}"
$ lyr exec dates.lyr
days: 2026-12-24 2027-01-06
the first one is in month 12
from 24.12.2026 to 06.01.2027
value ()
```

A program reads an expression once with `parse_in` and searches many texts with it. `x` is
that expression. It is on loan with `mut`, since it [keeps what it learns](#how-it-searches).
A `hit` has the offset `from` at which a match starts and the offset `to` behind it.

| Function | Answer |
| --- | --- |
| `parse_in r form` | The expression, whose storage comes from the provider `r`. It fails with a `problem` if the text is none |
| `message why` | What is wrong and at which offset, in a few words |
| `first text x` | `some` hit for the first match, or `none` |
| `next at text x` | The same for the first one that starts at an offset or behind it. What stands in front of the offset still counts for `^` and `\b` |
| `after hit text x` | The next one behind a hit |
| `here at text x` | The match that starts at this offset, or `none` if another one comes first |
| `occurs text x` | Whether there is a match |
| `whole text x` | Whether the whole text can be a match |
| `fold step start text x` | `start` with each hit taken in by `step`, from the first one on |
| `split step start text x` | The same with the parts of the text between the matches |
| `part hit text` | What a match or a group has found |
| `captured text x` | What the groups of the first match have found, as a list of texts, or `none` without a match. A group that took no part gives `""` |
| `groups_of hit text x` | The groups of a match, for `group` |
| `group n groups` | `some` hit for the group with this number, or `none` if it took no part. Group 0 is the match |
| `count x`, `number_of name x` | How many groups there are, and which one has a name |
| `replace form text x page` | Adds the text to a [builder](builder.md) with `form` in place of each match. `$1` stands for what group 1 has found, `$<name>` for the group with this name and `$$` for a dollar |
| `escape text page` | Adds the expression that matches this text alone |

- **The first match.** Of all matches the one counts that starts first. Of those that start
  there it is the one that comes from trying one way after another: in `a|ab` the first way
  wins, and `a*?` takes as little as it can. `whole` alone also takes a later way.
- **Empty matches.** `after` goes on one character behind an empty match, and an empty one
  right at the end of the match before does not count. So `x*` finds three places in `axb`:
  the start, the `x` and the end. `split` cuts nothing at an empty match at the start or the
  end of the text. All other `n` matches make `n + 1` parts.
- **Groups cost more than the match.** So they are a question of their own. The answer is a
  loan of `x`, and no other search goes on [while it is in
  use](../../../tests/next/regex/kept.lyr). A hit that is no match of this text gives
  `none` for every group.
- **Characters.** A text is UTF-8, and `.` and a class take a whole character. Offsets are
  bytes. No match starts or ends within a character.
- **Refused storage.** Each search may need some, and fails with `oom` where the provider
  refuses. The expression [still answers](../../../tests/next/regex/storage.lyr) what needs
  no more than it has.

## What an expression can say

| Form | Matches |
| --- | --- |
| `abc`, `.` | These characters, any character but a line feed |
| `[a-z_]`, `[^a-z]`, `[[:alpha:]]` | A character of a class, or any other one |
| `\d`, `\w`, `\s`, `\D`, `\W`, `\S` | A digit, a letter or digit or `_`, a space, and any other one. All below 128 |
| `x*`, `x+`, `x?`, `x{2}`, `x{2,}`, `x{2,5}` | `x` as often as it can come. A `?` behind it prefers to take less. A count goes up to 1000 |
| `xy`, `x\|y` | `x` and then `y`, `x` or else `y` |
| `(x)`, `(?<name>x)`, `(?:x)` | A group with a number, one with a name too, one without both |
| `^`, `$`, `\A`, `\z` | The start and the end of the text |
| `\b`, `\B` | The edge of a word, any other place |
| `(?i)`, `(?m)`, `(?s)` | From here on letters below 128 match in both cases, `^` and `$` match at each line, `.` matches a line feed. `(?-i)` ends it, and `(?i:x)` holds for the group |
| `\n`, `\t`, `\x41`, `\x{1f600}`, `\.` | One character |

These are forms of the package `regexp` of Go with the same answers, also for the groups.
[The module in S0](../regex/README.md#what-an-expression-can-say) takes the same ones and
says what of Go is missing. Looks and references, such as `(?=x)` and `\1`, are a
`problem` here, since they take more than one pass, and
[another engine](#looks-and-references) has them. Groups lie at most 64 deep in one
another, because each takes room on the [stack](../../build/next.md) of calls. An
expression has at most 65,536 steps: one for each byte of a character that it takes, each
edge and each choice, where `x{3}` has those of `x` three times.

## Looks and references

`env.std.regex.backtrack` tries one way after the other and goes back where a way ends. It
takes all the forms above and these:

| Form | Matches |
| --- | --- |
| `(?=x)`, `(?!x)` | The place in front of an `x`, any other place |
| `(?<=x)`, `(?<!x)` | The place behind an `x`, any other place. `x` can have any length |
| `\1`, `\k<name>` | What this group has found, once more. The group has to end in front of it. If it took no part, nothing matches |

The time has no bound that a program could rely on: `(a|a)*b` takes twice as long for
each `a` more. So a program says how many steps a search may take. If they do not do,
the search fails with `out_of_steps`, which never means that there is no match. No
function of `env.std.regex` goes over to this engine by itself. Who wants it writes its
name.

```text
$ cat twice.lyr
let env.core.(
  effect.(attempt, log),
  mem.(arena, mut),
  result.(err, ok),
)
let env.std.(
  io.(println),
  regex.backtrack,
  regex.backtrack.(out_of_steps),
  text.builder,
)

let r := arena 1000000

let main :=
  | () -> (
    let twice := mut (backtrack.parse_in r raw "\b(\w+) \1\b");
    let page  := mut (builder.empty_in r);
    let text  := "it was the the best of of times";
    let made  := with (attempt out_of_steps) (
      backtrack.replace 100000 "$1" text twice page
    );
    match made with
      | ok _  -> println (builder.view page)
      | err _ -> println "this takes too long"
  )
$ lyr exec twice.lyr
it was the best of times
value ()
```

The functions have the names of those above and take the steps first: `first steps text x`,
`next steps at text x`, `after steps hit text x`, `whole steps text x`, `occurs steps text
x`, and `fold`, `split` and `replace`, whose searches share the steps. `groups x` gives the
groups of the last match, and nothing is searched again for them. On the forms that both
engines take they find the same matches and groups.

A step is one of the expression, or a byte that a reference compares. A search keeps what it
has to come back to, which is sixteen bytes for a step at most and as a rule far less. These
rules say what else could differ from one library to the next:

- A look finds its body once. The search does not come back into it for another match.
- The groups in `(?=x)` and `(?<=x)` keep what they have found. Those in `(?!x)` and
  `(?<!x)` never take part, as in Node.
- `(?<=x)` tries the nearest start first. That decides what its groups find, and Perl and
  Node can find something else there.
- A way that comes to the same step again without a byte ends. That is how `(a*)*` stops.

## Two expressions together

`env.std.regex.together` makes an expression that no text can say:

| Function | Answer |
| --- | --- |
| `both_in r x y` | An expression for the texts that `x` and `y` both match |
| `other_than_in r x` | An expression for the texts that `x` does not match |

```text
$ cat names.lyr
let env.core.(
  effect.(diverge, fail, log, state),
  failure.(oom),
  mem.(alloc, arena, mut),
  text.(str, string),
)
let env.std.(io.(println), regex, regex.(hit), regex.together)

let r := arena 1000000

let main :=
  | () -> (
    let word    := mut (regex.parse_in r raw "\b[a-z]\w*\b");
    let keyword := mut (regex.parse_in r "let|match|with");
    let other   := mut (keyword |> together.other_than_in r);
    let name    := mut (other |> together.both_in r word);
    let line    := "let total := match lettuce with";
    let names   := regex.fold (listed line) "" line name;
    println "names:${names}"
  )

let listed : str -> string -> hit -> string :=
  | line names x -> "${names} ${regex.part x line}"
$ lyr exec --native names.lyr
names: total lettuce
value ()
```

What they give is a `regex` like any other, and each search takes the same time. It has no
groups. Of the matches that start first the longest one wins, whatever way the two
expressions would take.

- **They speak of the text of a match.** Without the `\b` above, `other_than_in` of a
  keyword still finds `le` in `let`, which is another text than `let`.
- **Edges see what stands around.** `^`, `$` and `\b` hold or fail in the new expression at
  the places where they do in the old ones.
- **Some pairs are too large.** Both functions go through all states that the two machines
  can be in together, before there is any text. If these are more than 1,000, or have more
  than 65,536 cells with one for each class of bytes, they fail with `too_large`. An
  expression such as `(a|b)*a(a|b){12}` has too many, since it remembers twelve letters.

## How it searches

[tree.lyr](regex/tree.lyr) and [syntax.lyr](regex/syntax.lyr) make a tree of the
expression, [flow.lyr](regex/flow.lyr) steps over bytes and [code.lyr](regex/code.lyr) a
class for each byte, so that bytes which no step tells apart are one.
[states.lyr](regex/states.lyr) has two machines. One goes forward from where the search
starts and finds the end of the match. The other one goes backward from there and finds its
start. So a search reads each byte at most twice, whatever the expression is: `(a|a)*b`
takes no longer than `a*b`.

What a machine can still do at a place is a state. It makes a state when a text first leads
there and keeps the way to it in a table. After that a byte costs two loads. When the table
has 65,536 entries it starts anew, so an expression that has more states than that takes
longer and no more memory.

[pairs.lyr](regex/pairs.lyr) lets two machines go through the same text for
`env.std.regex.together`. A pair of their states is a state of the new expression, and its
ways become the steps of new [code](regex/code.lyr).

[groups.lyr](regex/groups.lyr) goes through the match once more. It takes the only way
there is up to the first choice. From there the backward machine comes from the end of the
match and leaves a word for each byte that says which steps lead to the end. With that the
walk takes the first way of all and never turns back.

## How it is tested

[draws.lyr](../../../tests/next/regex/draws.lyr) draws 1,200 expressions and three texts
for each. What it finds there, with all groups, parts and replacements, is what Go
finds. [laws.lyr](../../../tests/next/regex/laws.lyr) runs what [chapter
46](../../.x/spec/46-library-laws.md#searches-with-an-expression) says.
[draws_back.lyr](../../../tests/next/regex/draws_back.lyr) lets the engine for looks
find the same there. [looks.lyr](../../../tests/next/regex/looks.lyr) has what that one
alone can say, with the answers of Perl.
[both.lyr](../../../tests/next/regex/both.lyr) has rows for two expressions together, and
[draws_both.lyr](../../../tests/next/regex/draws_both.lyr) asks for all pieces of drawn
texts whether such an expression says what the two say.
[cases.lyr](../../../tests/next/regex/cases.lyr) has one example for each form,
[refused.lyr](../../../tests/next/regex/refused.lyr) each problem,
[captured.lyr](../../../tests/next/regex/captured.lyr) the texts of groups,
[strays.lyr](../../../tests/next/regex/strays.lyr) offsets and hits that fit nothing,
and [tables.lyr](../../../tests/next/regex/tables.lyr) texts that fill a table. The
[transcript](../../../tests/next/regex/transcript.txt) runs them as native programs.

## What it costs

In 7 million bytes of a log the program
[`finds`](../../../.x/bench/std/README.md) takes 100,000 dates apart, finds words and
addresses, looks for what is not there and writes every date in another order. It takes
200 ms, one in MoonBit 198 and one in Go 1,604. The
[report](../../../.x/bench/performance.md#searches-with-an-expression--2026-12-27) has more.
