# Texts

This page reads a time sheet, a text with a name, a colon and some hours on each line. The programs add up the hours, report a line that is wrong and print a table.

## Read line by line {#lines}

Save this as `sheet.lyr`.

```lyren
let env.core.(
  effect.(log),
  option.(none, some),
  text.(str),
)
let env.std.(io.(println), text)

let main :=
  | () -> text.lines told () sheet

let sheet := """
  Ada:  7
  Leo: 12
  Mio:  9
  """

let told : () -> str -> () / log :=
  | () line -> match text.cut ":" line with
    | some (name, hours) -> println "${name} worked ${text.trim hours} hours"
    | none               -> println "no colon in ${line}"
```

```sh
lyr exec sheet.lyr
```

```text
Ada worked 7 hours
Leo worked 12 hours
Mio worked 9 hours
value ()
```

A text between three quotes can have several lines, and the indentation is not part of it. `text.lines` hands its lines to `told` one after another. `text.cut ":"` splits a line at its colon, and `text.trim` leaves out the blanks around the hours.

These functions do not copy the text. A `str` is a view of a part of it.

## Read the numbers {#numbers}

This program reads the hours as numbers. A line without a number stops the sum.

```lyren
let env.core.(
  effect.(attempt, fail),
  num.(u64),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), option, parse, text)

let main :=
  | () ->
    println (total sheet)
    println (total "Leo: twelve")

let sheet := """
  Ada:  7
  Leo: 12
  Mio:  9
  """

let total : str -> string :=
  | lines -> match with (attempt string) (text.lines add 0 lines) with
    | ok sum     -> "${sum} hours"
    | err reason -> reason

let add : u64 -> str -> u64 / fail string :=
  | sum line ->
    let (name, hours) := text.cut ":" line |> option.or_value (line, "")
    match parse.natural 24 (text.trim hours) with
      | ok n     -> sum + n
      | err what -> fail "the time of ${name} ${parse.message what}"
```

```text
28 hours
the time of Leo has no digit at offset 0
```

`text.lines add 0` starts at 0 and lets `add` take in each line. `fail` leaves the sum with a reason, and `attempt` makes a [result](/learn/std-option/) of that. `parse.natural 24` also refuses a day with more than 24 hours.

## Print a table {#table}

`fmt.left 6` fills a text up to six characters, and `fmt.right 5` puts the blanks in front.

```lyren
let env.core.(effect.(log), text.(str, string))
let env.std.(fmt, io.(println), option, text)

let main :=
  | () ->
    println (row "name" "hours")
    println (text.repeat 11 "-")
    text.lines told () sheet

let sheet := """
  Ada:  7
  Leo: 12
  Mio:  9
  """

let told : () -> str -> () / log :=
  | () line ->
    let (name, hours) := text.cut ":" line |> option.or_value (line, "")
    println (row name (text.trim hours))

let row : str -> str -> string :=
  | name hours -> "${fmt.left 6 "${name}"}${fmt.right 5 "${hours}"}"
```

```text
name  hours
-----------
Ada       7
Leo      12
Mio       9
```

## Split into a list and join {#join}

`text.parts` makes a [list](/learn/std-list/) of the parts of a text, and `text.join` makes a text of a list.

```lyren full
let env.core.(mem.(ref), text.(string))
let env.std.(cmp.(by, texts), io.(println), list, text)

let main :=
  | () ->
    "Mio, Ada, Leo"
      |> text.parts ", "
      |> list.sort by_name
      |> text.join " and "
      |> println

let by_name := texts |> by (| (name : ref string) -> string.view name)
```

```text
Ada and Leo and Mio
```

## Functions for texts {#texts}

| Name | Type | What it does |
| --- | --- | --- |
| `text.lines` | `(b -> str -> b / e) -> b -> str -> b / e` | Goes from line to line with an answer so far |
| `text.words` | `(b -> str -> b / e) -> b -> str -> b / e` | The same with the words |
| `text.split` | `str -> (b -> str -> b / e) -> b -> str -> b / e` | The same with the parts between a sign |
| `text.cut` | `str -> str -> option (str, str)` | What stands before and after the first sign |
| `text.trim` | `str -> str` | Leaves out the blanks at both ends |
| `text.has` | `str -> str -> bool` | Whether a text stands in it |
| `text.count` | `str -> str -> u32` | How often a text stands in it |
| `text.starts` | `str -> str -> bool` | Whether it starts with a text |
| `text.drop_start` | `str -> str -> option str` | What follows a text that it starts with |
| `text.find` | `str -> str -> option u32` | Where a text stands in it first |
| `text.parts` | `str -> str -> list string / alloc, fail oom` | The parts between a sign as a list |
| `text.join` | `str -> ref (list string) -> string` | The texts of a list with a sign between them |
| `text.replace` | `str -> str -> str -> string` | Puts one text in place of another |
| `text.repeat` | `u32 -> str -> string` | The text several times |

The text is the last input, so each function can stand behind a `|>`. A place in a text counts bytes, and `é` has two of them.

## Functions for numbers in texts {#fmt}

| Name | Type | What it does |
| --- | --- | --- |
| `parse.natural` | `u64 -> str -> result u64 problem` | Reads a number from 0 to a limit |
| `parse.whole` | `i64 -> i64 -> str -> result i64 problem` | Reads a number between two limits, also below 0 |
| `parse.message` | `problem -> string` | Says what is wrong with it |
| `fmt.left` | `u32 -> string -> string` | Fills up with blanks on the right |
| `fmt.right` | `u32 -> string -> string` | Fills up with blanks on the left |
| `fmt.zeros` | `u32 -> string -> string` | Fills up with zeros on the left |
| `fmt.wrap` | `u32 -> str -> string` | Breaks a long text into lines |

To put a number into a text, write it into the literal: `"${sum} hours"`.

:::sources
[env.std.text](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/text.md) · [env.std.parse](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/parse.md) · [env.std.fmt](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/fmt.md) · [Regular expressions](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/regex/README.md)
:::
