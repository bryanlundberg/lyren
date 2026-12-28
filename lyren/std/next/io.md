# Output

[Library modules of the next dialect](README.md)

`env.std.io` writes a text to the output of the program.

```text
$ cat greet.lyr
let env.std.io.(print, println)

let main :=
  | () -> (
    println "Hello, Ada";
    print "one, ";
    print "two\n";
    println "a \"quoted\" word"
  )
$ lyr exec greet.lyr
Hello, Ada
one, two
a "quoted" word
value ()
```

| Function | What it writes |
| --- | --- |
| `println text` | The text and a line end |
| `print text` | The text alone, so the next one goes on in the same line |

Both write the text as it is and spell nothing. Both have the effect `log`, so the type
of a function says that it writes, and both give `()`.

`log` of [env.core.effect](../core/effect.lyr) writes a text too, but as a literal
spells it: `log "a\nb"` gives the one line `a\nb`. An entry can therefore never look
like two, which is what the trace of a test needs. A program that talks to a person uses
`println`.

## The text stays with its owner

A call only reads the text. So a literal, a part of a text and a string all fit, and a
string is still there after the call:

```text
$ cat twice.lyr
let env.std.io.(println)
let env.core.num.(u32)
let env.core.text.(string)

let shout : string -> string / log :=
  | name -> (
    println name;
    println "${name}!";
    name
  )

let main :=
  | () -> shout "Ada"
$ lyr exec twice.lyr
Ada
Ada!
value "Ada"
```

No type says yet that an input may be either of the two, so `println` is a word of the
language, as `log` is, and [core/io.lyr](../core/io.lyr) declares it. As a value, both
have the type `string -> () / log`, so `println` can be the function that another one
takes. It takes the string then, as the type says.

## Order

One order holds for `print`, `println` and `log`. The output shows what they write in
the order of the calls, in front of the value of `main`, and a task that runs [beside
others](../../generate/turns.md) hands over what it wrote with its result. Each call
gives its text to the system before it returns, so a question is there before the
program waits for its answer. [flush.lyr](../../../tests/next/io/flush.lyr) checks that.

The [transcript](../../../tests/next/io/transcript.txt) runs all of this in the
evaluator and as native programs.
