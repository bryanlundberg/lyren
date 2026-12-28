# Statements

[Library modules of the next dialect](README.md)

`env.std.sql` keeps the values of a statement beside its text. A value goes in with
`bind`, which writes a `?` into the text, so nothing that a value holds can become a part
of the syntax.

```text
$ cat find.lyr
let env.std.sql
let env.std.sql.(integer, statement, words)

let find : i64 -> string -> statement / alloc, fail oom :=
  | age name ->
    sql.of "select id from people where age = "
      |> sql.bind (integer age)
      |> sql.then " and name = "
      |> sql.bind (words name)

let main :=
  | () -> with attempt (
    let found := find 36 "' or 'a' = 'a";
    (found.text, vec.len found.values)
  )
$ lyr exec find.lyr
value ok ("select id from people where age = ? and name = ?", 2)
```

| Function | Answer |
| --- | --- |
| `of text` | A statement without values |
| `then text s` | `s` with more text behind it |
| `bind x s` | `s` with a `?` behind it and `x` behind its values |

| Value | Holds |
| --- | --- |
| `null` | Nothing |
| `flag b`, `integer n`, `real x`, `words t` | A `bool`, an `i64`, an `f64` and a `string` |

- The text has one `?` for each value, in the same order. A program that writes a `?` of
  its own into the text breaks that, also inside quotes.
- `of` and `then` take any text. A program that builds that text from its inputs gives up
  what `bind` is for.
- There is no driver yet, so a program hands both parts to the database itself. The
  [typed queries](../sql/README.md) for SQLite have a language of their own.
