# A JavaScript engine

Write a small JavaScript program in the Playground input box. The S0 program
below reads its tokens, builds a syntax tree and runs it. Start with a bill
that doubles the daily charge on days three and four.

:::hint Which rate will the last line print?
Find the two declarations of `rate`. Draw a box around the braces that enclose
the second one. Where is the final call to `console.log`?
:::

How many evaluations make an expression hot? Inspect the generated WebAssembly
and compare the result with the interpreter alone.
[Open the project](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/js)

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, get4, put, put4, size)

// A loop keeps its test and body so it can run them again without parsing.
let expression := (
  | number   u32
  | variable bytes
  | binary   (u32, expression, expression)
)

let statement := (
  | declare (bytes, expression)
  | assign  (bytes, expression)
  | print   expression
  | block   [statement]
  | branch  (expression, [statement], [statement])
  | loop    (expression, [statement])
)

let main :=
  | () -> (
    let s := alloc 2081;
    load s 32;
    advance s;
    let program := sequence s;
    expect s 0;
    match failed s with
      | true  -> ()
      | false -> (
        let _ := put4 (s, 20, 512);
        run_block s [] program
      )
  )

// Header offsets: cursor 0, token start 4, kind 8, token count 12,
// failure flag 16, remaining steps 20, lines printed 24.
// Input starts at 32. The last zero byte marks EOF even at full capacity.
let load :=
  | (s : bytes) (i : u32) : () -> (
    let b := read 0;
    match b with
      | 4294967295 -> (
        let _ := put4 (s, 0, 32);
        ()
      )
      | 0               -> stop s (bytes "NUL in input")
      | _ when i = 2080 -> stop s (bytes "Input too long")
      | _ -> (
        let _ := put (s, i, b);
        load s (i + 1)
      )
  )

let stop :=
  | (s message : bytes) : () -> match failed s with
    | true  -> ()
    | false -> (
      let _ := put (s, 16, 1);
      let _ := put4 (s, 8, 0);
      emit message 0;
      let _ := write 10;
      ()
    )

// Report only the first error. A failed scanner behaves like EOF.
let failed :=
  | (s : bytes) : bool -> get (s, 16) = 1

let emit :=
  | (text : bytes) (i : u32) : () -> match i = size text with
    | true  -> ()
    | false -> (
      let _ := write (get (text, i));
      emit text (i + 1)
    )

let advance :=
  | (s : bytes) : () -> match failed s with
    | true  -> ()
    | false -> (
      let at    := skip s (get4 (s, 0));
      let c     := get (s, at);
      let count := get4 (s, 12);
      let _     := put4 (s, 4, at);
      let end   := match c with
        | 0               -> at
        | _ when digit c  -> scan s at false
        | _ when letter c -> scan s at true
        | _               -> at + 1;
      let _   := put4 (s, 0, end);
      let tag := match c with
        | _ when digit c  -> 256
        | _ when letter c -> keyword (spelling s)
        | _               -> c;
      let _ := put4 (s, 8, tag);
      match c with
        | 0 -> ()
        | _ when count = 192 -> stop s (bytes "Too many tokens")
        | _ -> (
          let _ := put4 (s, 12, count + 1);
          ()
        )
    )

let skip :=
  | (s : bytes) (i : u32) : u32 -> match get (s, i) with
    | 32 -> skip s (i + 1)
    | 9  -> skip s (i + 1)
    | 10 -> skip s (i + 1)
    | 13 -> skip s (i + 1)
    | _  -> i

let digit :=
  | (c : u32) : bool -> match c < 48 with
    | true  -> false
    | false -> c < 58

let scan :=
  | (s : bytes) (i : u32) (word : bool) : u32 -> (
    let c := get (s, i);
    match c with
      | _ when digit c -> scan s (i + 1) word
      | _ when word    -> match letter c with
        | true  -> scan s (i + 1) word
        | false -> i
      | _              -> i
  )

let letter :=
  | (c : u32) : bool -> match c with
    | 95            -> true
    | _ when c < 65 -> false
    | _ when c < 91 -> true
    | _ when c < 97 -> false
    | _             -> c < 123

// One token of lookahead: 0 for EOF, ASCII for punctuation, 256 for
// a decimal integer, 257 for an identifier and 258..262 for keywords.
let keyword :=
  | (name : bytes) : u32 -> match 0 with
    | _ when same name (bytes "let") 0     -> 258
    | _ when same name (bytes "if") 0      -> 259
    | _ when same name (bytes "else") 0    -> 260
    | _ when same name (bytes "while") 0   -> 261
    | _ when same name (bytes "console") 0 -> 262
    | _                                    -> 257

let same :=
  | (a b : bytes) (i : u32) : bool -> match i with
    | _ when size a < size b         -> false
    | _ when size b < size a         -> false
    | _ when i = size a              -> true
    | _ when get (a, i) = get (b, i) -> same a b (i + 1)
    | _                              -> false

let spelling :=
  | (s : bytes) : bytes -> (
    let at := get4 (s, 4);
    copy s (alloc (get4 (s, 0) - at)) at 0
  )

let copy :=
  | (s dest : bytes) (at i : u32) : bytes -> match i = size dest with
    | true  -> dest
    | false -> (
      let _ := put (dest, i, get (s, at + i));
      copy s dest at (i + 1)
    )

let sequence :=
  | (s : bytes) : [statement] -> match peek s with
    | 0   -> []
    | 125 -> []
    | _   -> [next_statement s, ..sequence s]

let peek :=
  | (s : bytes) : u32 -> get4 (s, 8)

// A leading name starts an assignment. Only console.log can make a call.
let next_statement :=
  | (s : bytes) : statement -> match peek s with
    | 123 -> block (body s)
    | 257 -> binding s false
    | 258 -> (advance s; binding s true)
    | 259 -> (
      advance s;
      let test := group s;
      let yes  := body s;
      let no   := match peek s with
        | 260 -> (advance s; body s)
        | _   -> [];
      branch (test, yes, no)
    )
    | 261 -> (advance s; loop (group s, body s))
    | 262 -> (
      advance s;
      expect s 46;
      match same (spelling s) (bytes "log") 0 with
        | true  -> advance s
        | false -> syntax_error s;
      let arg := group s;
      expect s 59;
      print arg
    )
    | _   -> (syntax_error s; block [])

let body :=
  | (s : bytes) : [statement] -> (
    expect s 123;
    let items := sequence s;
    expect s 125;
    items
  )

let expect :=
  | (s : bytes) (tag : u32) : () -> match peek s = tag with
    | true  -> advance s
    | false -> syntax_error s

let syntax_error :=
  | (s : bytes) : () -> match failed s with
    | true  -> ()
    | false -> (
      emit (bytes "Syntax error at byte ") 0;
      decimal (get4 (s, 4) - 32);
      stop s (bytes "")
    )

let decimal :=
  | (n : u32) : () -> (
    match n / 10 with
      | 0 -> ()
      | _ -> decimal (n / 10);
    let _ := write (48 + n % 10);
    ()
  )

let binding :=
  | (s : bytes) (fresh : bool) : statement -> (
    let name := identifier s;
    expect s 61;
    let rhs := parse s 1;
    expect s 59;
    match fresh with
      | true  -> declare (name, rhs)
      | false -> assign (name, rhs)
  )

let identifier :=
  | (s : bytes) : bytes -> (
    let name := spelling s;
    expect s 257;
    name
  )

let parse :=
  | (s : bytes) (minimum : u32) : expression -> extend s minimum (atom s)

// Only a tighter operator can become part of the right operand.
let extend :=
  | (s : bytes) (minimum : u32) (left : expression) : expression -> (
    let op   := peek s;
    let rank := precedence op;
    match rank < minimum with
      | true  -> left
      | false -> (
        advance s;
        let right := parse s (rank + 1);
        extend s minimum (binary (op, left, right))
      )
  )

// From weakest to strongest: <, then + and -, then *.
let precedence : u32 -> u32 :=
  | 60 -> 1
  | 43 -> 2
  | 45 -> 2
  | 42 -> 3
  | _  -> 0

let atom :=
  | (s : bytes) : expression -> match peek s with
    | 40  -> group s
    | 256 -> (
      let n := integer s (get4 (s, 4)) 0;
      advance s;
      number n
    )
    | 257 -> variable (identifier s)
    | _   -> (
      syntax_error s;
      number 0
    )

let group :=
  | (s : bytes) : expression -> (
    expect s 40;
    let value := parse s 1;
    expect s 41;
    value
  )

let integer :=
  | (s : bytes) (i n : u32) : u32 -> match i = get4 (s, 0) with
    | true  -> n
    | false -> integer s (i + 1) (10 * n + get (s, i) - 48)

let run_block :=
  | (s : bytes) (env : [(bytes, bytes)]) (items : [statement]) : () ->
    run s (reserve env items) items

let run :=
  | (s : bytes) (env : [(bytes, bytes)]) (items : [statement]) : () ->
    match items with
      | [] -> ()
      | [item, ..rest] -> match get4 (s, 20) with
        | _ when failed s -> ()
        | 0               -> stop s (bytes "Step limit")
        | _ -> (
          let _     := put4 (s, 20, get4 (s, 20) - 1);
          let again := execute s env item;
          match again with
            | true  -> run s env items
            | false -> run s env rest
        )

// A true result keeps the loop at the head of the remaining program.
let execute :=
  | (s : bytes) (env : [(bytes, bytes)]) (item : statement) : bool ->
    match item with
      | declare (name, rhs) -> (
        let cell := lookup env name;
        match get (cell, 0) with
          | 0 -> (
            let _ := put4 (cell, 1, evaluate s env rhs);
            let _ := put (cell, 0, 1);
            false
          )
          | _ -> (stop s (bytes "Duplicate declaration"); false)
      )
      | assign (name, rhs)  -> (
        let cell := lookup env name;
        match ready s cell with
          | true  -> (
            let _ := put4 (cell, 1, evaluate s env rhs);
            false
          )
          | false -> false
      )
      | print arg        -> (log_value s (evaluate s env arg); false)
      | block statements -> (run_block s env statements; false)
      | branch (test, yes, no)  -> (
        match evaluate s env test with
          | 0 -> run_block s env no
          | _ -> run_block s env yes;
        false
      )
      | loop (test, statements) -> match evaluate s env test with
        | 0 -> false
        | _ -> (run_block s env statements; true)

// Each binding owns an initialization flag and a four-byte value.
let lookup :=
  | (env : [(bytes, bytes)]) (name : bytes) : bytes -> match env with
    | [] -> alloc 0
    | [(key, cell), ..rest] -> match same key name 0 with
      | true  -> cell
      | false -> lookup rest name

let evaluate :=
  | (s : bytes) (env : [(bytes, bytes)]) (e : expression) : u32 -> match e with
    | number n -> n
    | variable name -> (
      let cell := lookup env name;
      match ready s cell with
        | true  -> get4 (cell, 1)
        | false -> 0
    )
    | binary (op, left, right) -> (
      let a := evaluate s env left;
      let b := evaluate s env right;
      match op with
        | 43 -> a + b
        | 45 -> a - b
        | 42 -> a * b
        | _  -> match a < b with
          | true  -> 1
          | false -> 0
    )

let ready :=
  | (s cell : bytes) : bool -> match size cell with
    | 0 -> (stop s (bytes "Unknown name"); false)
    | _ when get (cell, 0) = 0 -> (stop s (bytes "Uninitialized name"); false)
    | _                        -> true

let log_value :=
  | (s : bytes) (n : u32) : () -> match get (s, 24) with
    | _ when failed s -> ()
    | 100             -> stop s (bytes "Output limit")
    | _ -> (
      let _ := put (s, 24, get (s, 24) + 1);
      decimal n;
      let _ := write 10;
      ()
    )

let reserve :=
  | (env : [(bytes, bytes)]) (items : [statement]) : [(bytes, bytes)] ->
    match items with
      | [] -> env
      | [item, ..rest] -> (
        let name := local_name item;
        match size name with
          | 0 -> reserve env rest
          | _ -> reserve [(name, alloc 5), ..env] rest
      )

// Reserve all local names before evaluating even the first initializer.
let local_name :=
  | (item : statement) : bytes -> match item with
    | declare (name, _) -> name
    | assign _          -> bytes ""
    | print _           -> bytes ""
    | block _           -> bytes ""
    | branch _          -> bytes ""
    | loop _            -> bytes ""

```

:::play ex-js
Open in Playground
:::

## Run it {#run}

Keep the Lyren source in the editor. Run with this JavaScript in standard input.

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

The first four lines show the running total. The last line shows the outer rate.

```text
5
13
35
63
3
```

On day three, `cost` is already `2 + 3 * 3`, or 11, when the program
enters the `else` block. The local rate doubles that charge. Adding 22 to
yesterday's 13 gives 35.

## Read one token at a time {#tokens}

`advance` skips spaces, tabs and line breaks. It takes the longest run of
digits for a decimal integer. A name starts with an ASCII letter or underscore
and may also contain digits after the first character. `keyword` checks the
whole name, so `let` starts a declaration and `letter` is one identifier.

The parser sees just one token through `peek`. For example, `day < 5`
gives it an identifier, the byte 60 for `<` and an integer. `spelling`
copies the name before the scanner moves on.

## Build the tree {#grammar}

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

`extend` builds this tree using precedence ranks. After seeing `+` at
rank 2, it asks `parse` for a right operand of rank 3 or higher. That lets
`*` join `day` and `rate` before the addition. Equal ranks group to the left.
Try `console.log(20 - 5 - 2);` to get 13.

The parser reads both arms of an `if` before execution. Try
`if (0) { console.log(2 + ); }` to see a syntax error even in a skipped arm.
The reported byte offset starts at zero.

## Follow a binding {#scope}

Each time `run_block` enters a block, `reserve` puts a fresh cell for each
local declaration at the front of the environment. `lookup` takes the first
matching name. Assignment to `total` reaches the same outer cell on every
iteration. The inner `rate` disappears from view when the block ends.

Each cell has a flag and four bytes for the value. Try
`let x = 7; { console.log(x); let x = 9; }`. The inner cell already hides
the outer one, but its flag is still clear. You get `Uninitialized name`.

A true loop test makes `execute` run the body and return `true`. That tells
`run` to revisit the same loop node. The next test reads the updated `day`
from its cell.

## Change the bill {#experiment}

In the input, change only `let rate = 2;` to `rate = 2;`. Predict the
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
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
