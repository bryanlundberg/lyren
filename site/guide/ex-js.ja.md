# JavaScript エンジン

Playground の入力欄に短い JavaScript のプログラムを書いてみましょう．
下の S0 プログラムが入力をトークンに分け，構文木を組み立てて実行します．
まずは 3 日目と 4 日目の料金を 2 倍にして，合計を求めます．

:::hint 最後に表示されるのはどちらの値？
`rate` の宣言を 2 か所探し，2 つ目の宣言を囲む波括弧の範囲を確認しましょう．
最後の `console.log` はその範囲に入っていますか？
:::

同じ式を何度も評価すると，いつから JIT が働くでしょうか．生成された WebAssembly を調べ，インタプリタだけで走らせたときと結果を比較します．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/js)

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
Playground で開く
:::

## 実行する {#run}

エディタの Lyren のコードはそのままにして，標準入力に次の JavaScript を入れて実行します．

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

最初の 4 行は各日までの累計です．最後の行には外側の `rate` の値が出ます．

```text
5
13
35
63
3
```

3 日目に `else` ブロックに入る時点で，`cost` はすでに `2 + 3 * 3` で 11 です．
ブロック内の `rate` でこの料金を 2 倍にします．前日までの 13 に 22 を足すと 35 です．

## トークンを 1 つずつ読む {#tokens}

`advance` は空白，タブ，改行を飛ばし，連続する数字をまとめて 10 進整数として読みます．
名前の先頭には ASCII の英字かアンダースコアを使います．2 文字目からは数字も使えます．
`keyword` は名前全体を調べるので，`let` は宣言の始まり，`letter` は 1 つの識別子です．

構文解析器は `peek` でトークンを 1 つだけ先読みします．例えば `day < 5` なら，
識別子，`<` を表すバイト値 60，整数の順に読みます．次に進む前に `spelling` が名前をコピーします．

## 構文木を組み立てる {#grammar}

次の文法で，引用符で囲んだ波括弧は入力に書く文字です．
末尾の星印は 0 回以上の繰り返しを，疑問符は省略できる部分を表します．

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

`extend` は演算子の優先順位を使って木を組み立てます．
優先順位 2 の `+` を読むと，右辺の解析を `parse` に任せ，優先順位の下限を 3 にします．
これで足し算の前に `*` が `day` と `rate` を結びます．同じ順位なら左からまとめます．
`console.log(20 - 5 - 2);` を試すと 13 が出ます．

実行前に `if` の両方の分岐を解析します．`if (0) { console.log(2 + ); }` を試しましょう．
実行しない分岐でも構文エラーが出ます．エラー位置は先頭を 0 としてバイト単位で数えます．

## 変数の束縛を追う {#scope}

`run_block` がブロックに入るたびに，`reserve` がそのブロックの宣言ごとに新しいセルを環境の先頭に追加します．
`lookup` は最初に名前が一致したセルを選びます．
`total` への代入は毎回同じ外側のセルに届きます．内側の `rate` はブロックを抜けると見えなくなります．

セルには初期化を記録するフラグと，値を入れる 4 バイトがあります．
`let x = 7; { console.log(x); let x = 9; }` を試しましょう．
内側のセルがすでに外側のセルを隠していますが，まだフラグが立っていないので `Uninitialized name` と出ます．

ループの条件が真なら，`execute` は本体を実行して `true` を返します．
これを受けて `run` は同じループの節点に戻ります．次の条件判定ではセルから更新後の `day` を読みます．

## 料金の計算を変える {#experiment}

入力の `let rate = 2;` だけを `rate = 2;` に変えてください．
最初に出力が変わる行と，ループ終了後の `rate` を予想してみましょう．

:::answer 答えを確認する
4 行目が `55` に，最後の行が `2` に変わります．3 日目は代入の前に料金を計算したので，加算額は 22 のままです．
今度は代入で外側の `rate` が変わります．4 日目は `2 + 4 * 2` から始まるので，35 に 20 を足します．
:::

## 対応範囲を知る {#limits}

数値は符号なし 32 ビット整数です．10 進数を読むときも，足し算，引き算，掛け算をするときも，
結果の下位 32 ビットだけを残します．`<` は 1 か 0 を返し，条件では 0 だけが偽です．
予約語は `let`，`if`，`else`，`while`，`console` です．
呼び出せるのは引数を 1 つ取る組み込みの `console.log` だけです．
文字列，オブジェクト，関数定義，コメント，セミコロンの自動挿入は扱いません．

未宣言の名前を使うと実行が止まります．同じブロックでの重複宣言は 2 つ目の宣言を実行したときにエラーになります．
入力は 2048 バイトかつ 192 トークンまでです．文の実行は 512 ステップ，値の出力は 100 回が上限で，
上限を超えようとすると停止します．本体が空でもループの条件判定には毎回 1 ステップを使います．

## 参照資料 {#sources}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
