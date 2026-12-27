# A tally that follows its evidence

A report counts how many rules have evidence on both sides, on one side, from
a model only, or none. Counting again after each change reads all evidence.
This program reads it once and then changes one rule for each edit.

## Try it

Save this input as `evidence.txt`. It has four rules, six witnesses, an empty
line and four edits:

```text
4
10 R001 a 32 accepted.lyr
20 R001 r 32 rejected.lyr
30 R002 a 32 first.lyr
31 R002 a 64 second.lyr
40 R002 r 32 rejected.lyr
50 R003 a 1 model.lyr

- 31
- 10
+ 10
= - 10 - 20
```

Then run it with `lyr`:

```sh
lyr exec --dialect s0 lyren/examples/tally/main.lyr < evidence.txt
```

```text
start 2 0 1 1
- 31 R002 both both 2 0 1 1
- 10 R001 both one 1 1 1 1
+ 10 R001 one both 2 0 1 1
= - 10 - 20 R001 both none 1 0 1 2
```

The four numbers count the rules in the classes both, one, model and none.
Each edit also names its rule and the class before and after.

- Removing 31 changes no class, because 30 still accepts. A tally that keeps
  only one witness for each side could not tell.
- `=` removes 10 and 20 together. Either removal alone would move R001 from both
  to one. Adding those two changes gives `0 2 1 1`, which has the right sum and
  is wrong. The program changes the witnesses first and classifies the rule once.

## Input

A witness has its line number, its rule, `a` for accepting or `r` for rejecting,
the stage that ran it and a name. Stages below 4 are a model or an adapter and
the others a compiler. The class of a rule is

| Class | Evidence |
| --- | --- |
| both | A compiler accepted one program and rejected another |
| one | A compiler did only one of these |
| model | Only a model or an adapter ran |
| none | No witness is left |

An edit removes a witness with `-` or puts it back with `+`. `=` takes two edits
of different witnesses of one rule. Each must be possible on its own before the
first one happens. A malformed line or an edit that is not possible stops the
program with a trap and exit status 1. The lines before it stay.

There is room for 999 rules and line numbers below 60,000. Rules and stages
start at 1, and a number has at most six digits. The program does not check that
a witness is true, only how the counts follow from it.

The [native tests](../../../tests/compiler/semantics/tally.lyr) compile the program
once and replay edits in different orders, refused edits and sheets, the last rule
and line that have room, stages 3 and 4, and 256 witnesses of one rule, whose
count needs a second byte. The
[incremental proof](../../compiler/examples/dependent/incremental.lyr) shows why
changing one count agrees with counting again.
