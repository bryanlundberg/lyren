# Options of a command line

[Library modules of the next dialect](README.md)

`env.std.flags` reads the arguments of a program, as `getopt` and Go's `flag` do. A
program lists the options that it knows, without the dashes, and gets back what the
arguments say.

```text
$ cat page.lyr
// The program of the page: the options of a command, then what three lines say.
let env.std.flags
let env.std.flags.(setting, switch)
let env.std.list
let env.std.list.(cons, list, nil)

let main :=
  | () -> (
    let files := cons ("a.lyr", cons ("--dry-run", nil));
    show (cons ("--seed", cons ("4", files)));
    let after := cons ("--", cons ("--seed", nil));
    show (cons ("-seed=5", after));
    let value := cons ("4", nil);
    show (cons ("--seeds", value))
  )

let show : list str -> () / alloc, fail oom, log :=
  | arguments -> (
    let options := cons (switch "dry-run", cons (setting "seed", nil));
    match with (attempt flags.problem) (flags.parse options arguments) with
      | err why  -> log "--${why.name} ${flags.message why.what}"
      | ok found -> (
        match flags.value_of "seed" found with
          | some value -> log "seed ${value}"
          | none       -> log "no seed";
        list.fold said () (flags.operands found)
      )
  )

let said : () -> str -> () / log :=
  | () name -> log "operand ${name}"
$ lyr exec page.lyr
seed 4
operand a.lyr
seed 5
operand --seed
--seeds is no option of this program
```

| Name | Type | Meaning |
| --- | --- | --- |
| `switch name` | `flag` | An option that stands alone, as `--dry-run` |
| `setting name` | `flag` | An option with a value, as `--seed 4` or `--seed=4` |
| `parse options arguments` | `list item / alloc, fail oom, fail problem` | Every option with its value and every operand, in their order |
| `given (name, value)` | `item` | An option. The value of a switch is the empty text. |
| `operand argument` | `item` | An argument that is no option |
| `value_of name found` | `option str` | The value of the last option with this name |
| `operands found` | `list str / alloc, fail oom` | The arguments that are no options, in their order |
| `message what` | `str` | A flaw in words, for the end of a line that starts with the name |

`parse` fails at the first option that is wrong. The `problem` has its `name` and what
is wrong with it:

| Flaw | The option |
| --- | --- |
| `unknown` | is not in the list |
| `no_value` | is a setting at the end of the arguments |
| `extra_value` | is a switch with a value, as `--dry-run=yes` |

- One dash means the same as two, so `-seed` is `--seed`. A third dash belongs to the
  name.
- Letters do not combine: `-ab` is one option with the name `ab`.
- A setting takes the text after the first `=`, or the whole next argument, even one
  that starts with a dash.
- After `--` every argument is an operand. So are `-` alone and the empty argument.
- A later option wins over an earlier one with the same name.
- The texts of the items are those of the arguments, so the arguments have to live as
  long as the items. The name of a problem is a text of its own.
- The type for an option that a program knows is `flag`, since `option` is the type
  of a value that may be missing.

```text
value_of n (parse options (a + ["--n=v"])) = some v
operands (parse options (a + ["--"] + b)) = operands (parse options a) + b
operands (parse options a) = a, if no item of a starts with a dash
```

The first two hold if `n` is a setting of `options`, `a` has no `--` and `a` does not
end with a setting that waits for its value. With `a = ["--seed"]` the next argument
is the value of `seed`, whatever it looks like. A
[program](../../../tests/next/flags/flags_laws.lyr) tries these laws and one for an
option that is not in the list, on 6 lists of arguments.

The module has the functions of [the bootstrap library](../flags/README.md), which
gives the four answers of `parse` as one sum. The
[cases](../../../tests/next/flags/cases.lyr) are those of its suite and three more for
the empty argument. The [transcript](../../../tests/next/flags/transcript.txt) runs them
with the evaluator and as a native program, and ends with the error for bytes in the
place of a name.
