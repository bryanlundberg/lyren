# Statements

[Library modules of the next dialect](README.md)

`env.std.sql` keeps the values of a statement beside its text. The statement is written as
one text with [holes](../../.x/spec/14-data.md#templates), and a `?` stands in the text
for each of them:

```text
$ cat find.lyr
let env.core.(effect.(fail), failure.(oom), mem.(alloc), num.(i64), text.(str))
let env.std.(io.(println), sql)

let find : i64 -> str -> sql.statement / alloc, fail oom :=
  | age name -> sql.of """
    select id from people
    where age = ${age} and name = ${name}
    """

let main :=
  | () -> with attempt
    let found := find 36 "' or 'a' = 'a"
    println found.text
    vec.len found.values
$ lyr exec find.lyr
select id from people
where age = ? and name = ?
value ok 2
```

| Function | Answer |
| --- | --- |
| `of "…"` | A statement |
| `then "…" s` | `s` with more behind it |

| In a hole | Becomes |
| --- | --- |
| A `bool` | `flag b` |
| An `i64` | `integer n` |
| An `f64` | `real x` |
| A `str` | `words t`, with a copy of the text |
| `null` or another `value` | Itself |

- Both functions take a template and no `str`. So a text that the program has read cannot
  become a part of the syntax: `sql.of input` is an error of the type check. A statement
  that depends on an input chooses between literals.
- `then` puts a statement together where the number of its values is not known before, as
  for `in (?, ?, ?)`:

```text
$ cat among.lyr
let env.core.(
  array.(array),
  effect.(diverge, fail),
  failure.(oom),
  mem.(alloc),
  num.(i64, nat, u32),
)
let env.std.(sized.(len), sql, sql.(statement))

let among :
  {n : nat} -> u32 -> array i64 n -> statement -> statement / alloc, fail oom, diverge :=
  | i ages s when i < len ages -> among (i + 1) ages (sql.then ", ${ages[i]}" s)
  | _ _ s                      -> sql.then ")" s

let main :=
  | () -> with attempt
    let found := sql.of "select id from people where age in (0" |> among 0 [7, 11, 36]
    found.text
$ lyr exec among.lyr
value ok "select id from people where age in (0, ?, ?, ?)"
```

- A numeral in a hole needs a type, as in `${i64 7}`, since both an `i64` and an `f64`
  could stand there.
- A program that writes a `?` of its own into the text has one more `?` than values, also
  inside of quotes.
- There is no driver yet, so a program hands both parts to the database itself. The
  [typed queries](../sql/README.md) for SQLite have a language of their own.
