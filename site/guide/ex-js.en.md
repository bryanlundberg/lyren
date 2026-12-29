# A JavaScript engine

Run a small JavaScript program inside a full Lyren program. Start with a bill
that doubles the daily charge on days three and four. The interpreter turns
the program into rows of statements and then steps through them.

:::hint Which rate will the last line print?
Find the two declarations of `rate`. Draw a box around the braces that enclose
the second one. Where is the final call to `console.log`?
:::

For a version with a JIT, compare its generated WebAssembly with the interpreter.
[Open the project](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/js)

```lyren
let env.core.(
  array.(slice, vec),
  bool.(bool, false, true),
  effect.(attempt, diverge, fail, log, state),
  failure.(oom),
  mem.(alloc, arena, mut, ref),
  num.(u32),
  option.(none, option, some),
  result.(err, ok),
  text.(bytes, str, string),
)

let env.std.(io.(println), text)

let input := """
  let rate = 3;
  let total = 0;
  let day = 1;
  while (day < 5) {
    let cost = 2 + day * rate;
    if (day < 3) {
      total = total + cost;
    } else {
      let rate = 2;
      total = total + cost * rate;
    }
    console.log(total);
    day = day + 1;
  }
  console.log(rate);
  """

let term := (
  | number u32
  | variable string
  | binary u32
)

let action := (
  | declare string
  | assign string
  | print
  | block
  | branch
  | otherwise
  | loop
  | close u32
)

// Each statement owns a range of postfix terms. An opener also points
// just past its closing brace. A close points back to the opener.
let row := (act : action, first : u32, stop : u32, after : u32)

let lexer := (
  code : string,
  start : u32,
  at : u32,
  kind : u32,
  count : u32,
  rows : vec row,
  terms : vec term,
  opens : vec u32,
  ops : vec u32,
)

let main :=
  | () -> match with (attempt string) (interpret "${input}") with
    | err message -> println message
    | ok _ -> ()

let interpret : string -> () / state, alloc, fail oom, fail string, diverge, log :=
  | code -> (
    validate (str.bytes (string.view code)) 0;
    let room := arena 4294967295;
    let source := lexer (
      code := code, start := 0, at := 0, kind := 0, count := 0,
      rows := vec.empty_in room (),
      terms := vec.empty_in room (),
      opens := vec.empty_in room (),
      ops := vec.empty_in room (),
    );
    let s := mut source;
    advance s;
    sequence s;
    let initial := machine (
      locals := vec.empty_in room (),
      values := vec.empty_in room (),
      steps := 512, lines := 100,
    );
    let m := mut initial;
    reserve s m 0;
    run s m 0
  )

let validate : bytes -> u32 -> () / fail string :=
  | data i when i < slice.len data -> (
    match data[i] with
      | 0 -> fail "NUL in input"
      | _ when i = 2048 -> fail "Input too long"
      | _ -> validate data (i + 1)
  )
  | _ _ -> ()

// One token of lookahead. Punctuation keeps its ASCII code.
let advance : mut lexer -> () / state, fail string :=
  | s -> (
    let (start, end, tag) := token (string.view s.code) s.at;
    s.start := start;
    s.at := end;
    s.kind := tag;
    match tag with
      | 0 -> ()
      | _ when s.count = 192 -> fail "Too many tokens"
      | _ -> (s.count := s.count + 1; ())
  )

let token : str -> u32 -> (u32, u32, u32) :=
  | code at -> (
    let data := str.bytes code;
    let i := skip data at;
    match slice.get i data with
      | none -> (i, i, 0)
      | some b -> match u32 b with
        | c when digit c -> (i, scan data i false, 256)
        | c when letter c -> (
          let end := scan data i true;
          (i, end, keyword (part code i end))
        )
        | c -> (i, i + 1, c)
  )

let skip : bytes -> u32 -> u32 :=
  | data i when i < slice.len data -> (
    match data[i] with
      | 32 -> skip data (i + 1)
      | 9 -> skip data (i + 1)
      | 10 -> skip data (i + 1)
      | 13 -> skip data (i + 1)
      | _ -> i
  )
  | _ i -> i

let digit : u32 -> bool :=
  | c when 48 ≤ c ∧ c ≤ 57 -> true
  | _ -> false

let scan : bytes -> u32 -> bool -> u32 :=
  | data i word when i < slice.len data -> (
    let c := u32 data[i];
    match word with
      | _ when digit c -> scan data (i + 1) word
      | true when letter c -> scan data (i + 1) word
      | _ -> i
  )
  | _ i _ -> i

let letter : u32 -> bool :=
  | 95 -> true
  | c when 65 ≤ c ∧ c ≤ 90 -> true
  | c when 97 ≤ c ∧ c ≤ 122 -> true
  | _ -> false

let part : str -> u32 -> u32 -> str :=
  | code start end -> match str.slice start end code with
    | ok value -> value
    | err _ -> ""

let keyword : str -> u32 :=
  | "let" -> 258
  | "if" -> 259
  | "else" -> 260
  | "while" -> 261
  | "console" -> 262
  | _ -> 257

let sequence : mut lexer -> () / state, alloc, fail oom, fail string, diverge :=
  | s -> match s.kind with
    | 0 when vec.len s.opens = 0 -> ()
    | 0 -> fail (syntax_error s)
    | 125 -> (finish s; sequence s)
    | _ -> (
      let first := vec.len s.terms;
      let act := statement s;
      add_row s act first;
      sequence s
    )

let finish : mut lexer -> () / state, alloc, fail oom, fail string :=
  | s -> match vec.pop s.opens with
    | none -> fail (syntax_error s)
    | some i when i < vec.len s.rows -> (
      let accepts_else := match ref s.rows[i].act with
        | branch -> true
        | _ -> false;
      s.rows[i].after := vec.len s.rows + 1;
      advance s;
      let first := vec.len s.terms;
      add_row s (close i) first;
      match (accepts_else, s.kind) with
        | (true, 260) -> (
          advance s;
          expect s 123;
          open s;
          add_row s otherwise first
        )
        | _ -> ()
    )
    | _ -> fail (syntax_error s)

let add_row : mut lexer -> action -> u32 -> () / state, alloc, fail oom :=
  | s act first -> (
    let stop := vec.len s.terms;
    let after := vec.len s.rows + 1;
    push (row (act := act, first := first, stop := stop, after := after)) s.rows
  )

let push : a -> mut (vec a) -> () / state, alloc, fail oom :=
  | item out -> match vec.push item out with
    | ok _ -> ()
    | err _ -> fail (oom ())

let open : mut lexer -> () / state, alloc, fail oom :=
  | s -> push (vec.len s.rows) s.opens

let statement : mut lexer -> action / state, alloc, fail oom, fail string, diverge :=
  | s -> match s.kind with
    | 123 -> (advance s; open s; block)
    | 257 -> binding s false
    | 258 -> (advance s; binding s true)
    | 259 -> (condition s; branch)
    | 261 -> (condition s; loop)
    | 262 -> (
      advance s;
      expect s 46;
      match spelling s with
        | "log" -> advance s
        | _ -> fail (syntax_error s);
      expect s 40;
      parse s true;
      expect s 41;
      expect s 59;
      print
    )
    | _ -> fail (syntax_error s)

let binding :
  mut lexer -> bool -> action / state, alloc, fail oom, fail string, diverge :=
  | s fresh -> (
    let name := identifier s;
    expect s 61;
    parse s true;
    expect s 59;
    match fresh with
      | true -> declare name
      | false -> assign name
  )

let condition : mut lexer -> () / state, alloc, fail oom, fail string, diverge :=
  | s -> (
    advance s;
    expect s 40;
    parse s true;
    expect s 41;
    expect s 123;
    open s
  )

// Emit operands immediately. Keep each operator until its right operand
// ends. A left parenthesis holds back the operators below it.
let parse : mut lexer -> bool -> () / state, alloc, fail oom, fail string, diverge :=
  | s need -> match (need, s.kind) with
    | (true, 40) -> (push 40 s.ops; advance s; parse s true)
    | (true, 256) -> (
      let n := integer (str.bytes (spelling s)) 0 0;
      push (number n) s.terms;
      advance s;
      parse s false
    )
    | (true, 257) -> (
      let name := identifier s;
      push (variable name) s.terms;
      parse s false
    )
    | (true, _) -> fail (syntax_error s)
    | (false, op) when 0 < precedence op -> (
      drain s (precedence op);
      push op s.ops;
      advance s;
      parse s true
    )
    | _ -> (
      drain s 1;
      match vec.pop s.ops with
        | none -> ()
        | some _ -> (expect s 41; parse s false)
    )

let expect : mut lexer -> u32 -> () / state, fail string :=
  | s tag -> match s.kind with
    | t when t = tag -> advance s
    | _ -> fail (syntax_error s)

let syntax_error : ref lexer -> string :=
  | s -> "Syntax error at byte ${s.start}"

let spelling : ref lexer -> str :=
  | s -> part (string.view s.code) s.start s.at

let identifier : mut lexer -> string / state, fail string :=
  | s -> (
    let name := "${spelling s}";
    expect s 257;
    name
  )

let precedence : u32 -> u32 :=
  | 60 -> 1
  | 43 -> 2
  | 45 -> 2
  | 42 -> 3
  | _ -> 0

let integer : bytes -> u32 -> u32 -> u32 :=
  | data i n when i < slice.len data -> integer data (i + 1) (10 * n + u32 data[i] - 48)
  | _ _ n -> n

let drain : mut lexer -> u32 -> () / state, alloc, fail oom, diverge :=
  | s rank -> match vec.pop s.ops with
    | none -> ()
    | some op when precedence op < rank -> push op s.ops
    | some op -> (push (binary op) s.terms; drain s rank)

let cell := (key : string, value : option u32)

let machine := (locals : vec cell, values : vec u32, steps : u32, lines : u32)

// Every declaration of the current block gets a cell before the first
// statement runs. Skip the contents of nested blocks using their end rows.
let reserve :
  ref lexer -> mut machine -> u32 -> () / state, alloc, fail oom, diverge :=
  | s m i when i < vec.len s.rows -> (
    let after := s.rows[i].after;
    match ref s.rows[i].act with
      | close _ -> ()
      | declare name -> (
        let key := "${string.view name}";
        push (cell (key := key, value := none)) m.locals;
        reserve s m after
      )
      | _ -> reserve s m after
  )
  | _ _ _ -> ()

let run :
  ref lexer -> mut machine -> u32 ->
    () / state, log, alloc, fail oom, fail string, diverge :=
  | s m i when i < vec.len s.rows -> (
    let next := execute s m i s.rows[i];
    run s m next
  )
  | _ _ _ -> ()

let execute :
  ref lexer -> mut machine -> u32 -> ref row ->
    u32 / state, log, alloc, fail oom, fail string, diverge :=
  | s m i item -> match ref item.act with
    | close start -> (
      leave m;
      resume s (u32 start) (i + 1)
    )
    | otherwise -> enter s m (i + 1)
    | act -> (
      step m;
      match act with
        | declare name -> bind s m item (string.view name) true
        | assign name -> bind s m item (string.view name) false
        | print -> (
          let value := evaluate s m item;
          emit m value;
          item.after
        )
        | block -> enter s m (i + 1)
        | _ -> match evaluate s m item with
          | 0 -> item.after
          | _ -> enter s m (i + 1)
    )

// Each loop test counts, even when the body is empty.
let step : mut machine -> () / state, fail string :=
  | m -> match m.steps with
    | 0 -> fail "Step limit"
    | _ -> (m.steps := m.steps - 1; ())

let enter :
  ref lexer -> mut machine -> u32 -> u32 / state, alloc, fail oom, diverge :=
  | s m i -> (
    push (cell (key := "", value := none)) m.locals;
    reserve s m i;
    i
  )

// An empty key marks the block boundary. No identifier can be empty.
let leave : mut machine -> () / state, diverge :=
  | m -> match vec.pop m.locals with
    | none -> ()
    | some local -> match string.view local.key with
      | "" -> ()
      | _ -> leave m

let resume : ref lexer -> u32 -> u32 -> u32 :=
  | s start next when start < vec.len s.rows -> (
    match ref s.rows[start].act with
      | loop -> start
      | branch -> skip_else s next
      | _ -> next
  )
  | _ _ next -> next

let skip_else : ref lexer -> u32 -> u32 :=
  | s i when i < vec.len s.rows -> (
    match ref s.rows[i].act with
      | otherwise -> s.rows[i].after
      | _ -> i
  )
  | _ i -> i

let bind :
  ref lexer -> mut machine -> ref row -> str -> bool ->
    u32 / state, alloc, fail oom, fail string, diverge :=
  | s m item name fresh -> (
    let index := lookup m name (vec.len m.locals);
    check_target m index fresh;
    let value := evaluate s m item;
    store m index value;
    item.after
  )

let lookup : ref machine -> str -> u32 -> u32 / fail string :=
  | m name n when 0 < n ∧ n ≤ vec.len m.locals -> (
    match text.equal (string.view m.locals[n - 1].key) name with
      | true -> n - 1
      | false -> lookup m name (n - 1)
  )
  | _ _ _ -> fail "Unknown name"

let check_target : ref machine -> u32 -> bool -> () / fail string :=
  | m index fresh when index < vec.len m.locals -> (
    match (fresh, m.locals[index].value) with
      | (true, some _) -> fail "Duplicate declaration"
      | (false, none) -> fail "Uninitialized name"
      | _ -> ()
  )
  | _ _ _ -> fail "Unknown name"

let store : mut machine -> u32 -> u32 -> () / state, fail string :=
  | m index value when index < vec.len m.locals -> (
    m.locals[index].value := some value;
    ()
  )
  | _ _ _ -> fail "Unknown name"

let emit : mut machine -> u32 -> () / state, log, fail string :=
  | m value -> match m.lines with
    | 0 -> fail "Output limit"
    | _ -> (
      m.lines := m.lines - 1;
      println "${value}"
    )

let evaluate :
  ref lexer -> mut machine -> ref row ->
    u32 / state, alloc, fail oom, fail string, diverge :=
  | s m item -> compute s m item.first item.stop

let compute :
  ref lexer -> mut machine -> u32 -> u32 ->
    u32 / state, alloc, fail oom, fail string, diverge :=
  | s m i stop when i < stop ∧ i < vec.len s.terms -> (
    let value := match ref s.terms[i] with
      | number n -> u32 n
      | variable name -> read m (string.view name)
      | binary op -> (
        let b := take m;
        let a := take m;
        apply (u32 op) a b
      );
    push value m.values;
    compute s m (i + 1) stop
  )
  | _ m _ _ -> take m

let read : ref machine -> str -> u32 / fail string :=
  | m key -> (
    let index := lookup m key (vec.len m.locals);
    value_at m index
  )

let value_at : ref machine -> u32 -> u32 / fail string :=
  | m i when i < vec.len m.locals -> (
    match m.locals[i].value with
      | none -> fail "Uninitialized name"
      | some n -> n
  )
  | _ _ -> fail "Unknown name"

let take : mut machine -> u32 / state, fail string :=
  | m -> match vec.pop m.values with
    | none -> fail "Missing operand"
    | some n -> n

let apply : u32 -> u32 -> u32 -> u32 :=
  | 43 a b -> a + b
  | 45 a b -> a - b
  | 42 a b -> a * b
  | _ a b when a < b -> 1
  | _ _ _ -> 0

```

:::play ex-js
Open in Playground
:::

## Run it {#run}

Run the example as it stands. The multiline string named `input` contains
this JavaScript. To try another program, edit the lines inside its quotes.

```text
let rate = 3;
let total = 0;
let day = 1;
while (day < 5) {
  let cost = 2 + day * rate;
  if (day < 3) {
    total = total + cost;
  } else {
    let rate = 2;
    total = total + cost * rate;
  }
  console.log(total);
  day = day + 1;
}
console.log(rate);
```

```text
5
13
35
63
3
```

The last line shows the outer rate. On day three, `cost` is already `2 + 3 * 3`, or 11, when the program
enters the `else` block. The local rate doubles that charge. Adding 22 to
yesterday's 13 gives 35.

## Read one token at a time {#tokens}

`advance` skips spaces, tabs and line breaks. It takes the longest run of
digits for a decimal integer. A name starts with an ASCII letter or underscore
and may also contain digits after the first character. `keyword` checks the
whole name, so `let` starts a declaration and `letter` is one identifier.

The lexer keeps one token ready. For `day < 5`, `advance` finds a name,
the byte 60 for `<` and an integer in turn. The parser calls `spelling`
to read the slice between `start` and `at` before advancing.

## Turn expressions into postfix terms {#grammar}

Here is the grammar. Braces in quotes belong to the input. A trailing star
means zero or more repetitions, and a question mark makes a part optional.

```text
program   = statement*
block     = "{" statement* "}"
statement = "let" name "=" expr ";"
          | name "=" expr ";"
          | "console" "." "log" "(" expr ")" ";"
          | "if" "(" expr ")" block ("else" block)?
          | "while" "(" expr ")" block
          | block
expr      = sum ("<" sum)*
sum       = product (("+" | "-") product)*
product   = atom ("*" atom)*
atom      = integer | name | "(" expr ")"
```

Trace `2 + day * rate`. The parser writes each operand to `terms` as it
arrives and holds operators on `ops`. Since `*` outranks `+`, it stays on
top. At the semicolon, `drain` emits the operators in reverse order. The
result is `2 day rate * +`. To evaluate it, `compute` multiplies the last two
values on the stack and adds the result to 2.

An incoming operator first drains operators of equal or higher precedence.
That makes subtraction group to the left. Try `console.log(20 - 5 - 2);`
to get 13. An opening parenthesis keeps earlier operators on the stack
until the matching parenthesis closes.

The parser reads both arms of an `if` before execution. Try
`if (0) { console.log(2 + ); }` to see a syntax error even in a skipped arm.
The reported byte offset starts at zero.

## Follow a binding {#scope}

Each declaration gets a cell when `reserve` scans its block. The scan
jumps over nested blocks using the `after` field of each opening row.
At runtime, `enter` pushes a marker and reserves cells for the new block.
`lookup` searches backwards. Assignment to `total` reaches the same outer
cell on every iteration. When `leave` pops the cells through the marker,
the inner `rate` disappears from view.

A cell starts with `none`. Executing its declaration stores `some value`.
Try `let x = 7; { console.log(x); let x = 9; }`. The inner cell already
hides the outer one, but it still holds `none`. You get `Uninitialized name`.

A closing row points back to its opening row. For a loop, `resume` returns
that index so the next test reads the updated `day`. A false test jumps
directly to the row after the closing brace.

## Change the bill {#experiment}

In `input`, change only `let rate = 2;` to `rate = 2;`. Predict the
first line that changes and the rate after the loop.

:::answer Check your answer
The fourth line changes to `55` and the last to `2`. Day three still adds
22 because its cost was computed before the assignment. The assignment now
updates the outer rate. Day four starts with `2 + 4 * 2`, so it adds 20 to 35.
:::

## Know the limits {#limits}

This subset uses unsigned 32-bit integers. Decimal input and arithmetic wrap
modulo 2^32. The comparison `<` yields 1 or 0, and only zero is false.
The reserved names are `let`, `if`, `else`, `while` and `console`.
You can call only the built-in `console.log`, with one argument. There are
no strings, objects, function definitions, comments or automatic semicolons.

An unknown name stops execution. A duplicate declaration fails when the
second declaration runs. The engine accepts up to 2048 input bytes and
192 tokens. A run can take up to 512 statement steps and print up to
100 values. Each loop test costs a step, even with an empty body.

## Sources {#sources}

:::sources
[Lyren · Arithmetic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/14-data.md#arithmetic)
:::
