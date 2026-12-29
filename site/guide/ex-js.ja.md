# JavaScript エンジン

フル方言の Lyren で小さな JavaScript プログラムを動かします．
まずは 3 日目と 4 日目の料金を 2 倍にして，合計を求めます．
インタプリタはプログラムを文ごとに表に書き込み，その表をたどって実行します．

:::hint 最後に表示されるのはどちらの値？
`rate` の宣言を 2 か所探し，2 つ目の宣言を囲む波括弧の範囲を確認しましょう．
最後の `console.log` はその範囲に入っていますか？
:::

同じ式を何度も評価すると，いつから JIT が働くでしょうか．生成された WebAssembly を調べ，インタプリタだけで走らせたときと結果を比較します．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/js)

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

// Only a loop closes with a backward jump.
let row := (act : action, first : u32, stop : u32, after : u32)

let plan := (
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
  | () -> match with (attempt string) (interpret ()) with
    | err message -> println message
    | ok _ -> ()

let interpret : () -> () / state, alloc, fail oom, fail string, diverge, log :=
  | () -> (
    validate (str.bytes input) 0;
    let room := arena 4294967295;
    let source := plan (
      start := 0, at := 0, kind := 0, count := 0,
      rows := vec.empty_in room (),
      terms := vec.empty_in room (),
      opens := vec.empty_in room (),
      ops := vec.empty_in room (),
    );
    let s := mut source;
    advance s;
    sequence s;
    let initial := vm (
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

let advance : mut plan -> () / state, fail string :=
  | s -> (
    let (start, end, tag) := token s.at;
    s.start := start;
    s.at := end;
    s.kind := tag;
    match tag with
      | 0 -> ()
      | _ when s.count = 192 -> fail "Too many tokens"
      | _ -> (s.count := s.count + 1; ())
  )

let token : u32 -> (u32, u32, u32) :=
  | at -> (
    let data := str.bytes input;
    let i := skip data at;
    match slice.get i data with
      | none -> (i, i, 0)
      | some b -> match u32 b with
        | c when digit c -> (i, scan data (i + 1) false, 256)
        | c when letter c -> (
          let end := scan data (i + 1) true;
          (i, end, keyword (part i end))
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
  | c -> 48 ≤ c ∧ c ≤ 57

let scan : bytes -> u32 -> bool -> u32 :=
  | data i word when i < slice.len data -> (
    let c := u32 data[i];
    match digit c ∨ (word ∧ letter c) with
      | true -> scan data (i + 1) word
      | false -> i
  )
  | _ i _ -> i

let letter : u32 -> bool :=
  | 95 -> true
  | c -> (65 ≤ c ∧ c ≤ 90) ∨ (97 ≤ c ∧ c ≤ 122)

let part : u32 -> u32 -> str :=
  | start end -> match str.slice start end input with
    | ok value -> value
    | err _ -> ""

let keyword : str -> u32 :=
  | "let" -> 258
  | "if" -> 259
  | "else" -> 260
  | "while" -> 261
  | "console" -> 262
  | _ -> 257

let sequence : mut plan -> () / state, alloc, fail oom, fail string, diverge :=
  | s -> match s.kind with
    | 0 when vec.len s.opens = 0 -> ()
    | 0 -> fail (syntax s)
    | 125 -> (finish s; sequence s)
    | _ -> (
      let first := vec.len s.terms;
      let act := statement s;
      add_row s act first;
      sequence s
    )

let finish : mut plan -> () / state, alloc, fail oom, fail string :=
  | s -> match vec.pop s.opens with
    | none -> fail (syntax s)
    | some i when i < vec.len s.rows -> (
      let next := vec.len s.rows + 1;
      let (target, arm) := match ref s.rows[i].act with
        | loop -> (i, false)
        | branch -> (next, true)
        | _ -> (next, false);
      s.rows[i].after := next;
      advance s;
      let first := vec.len s.terms;
      add_row s (close target) first;
      match (arm, s.kind) with
        | (true, 260) -> (
          advance s;
          expect s 123;
          push (vec.len s.rows) s.opens;
          add_row s otherwise first
        )
        | _ -> ()
    )
    | _ -> fail (syntax s)

let add_row : mut plan -> action -> u32 -> () / state, alloc, fail oom :=
  | s act first -> (
    let stop := vec.len s.terms;
    let after := vec.len s.rows + 1;
    push (row (act := act, first := first, stop := stop, after := after)) s.rows
  )

let push : a -> mut (vec a) -> () / state, alloc, fail oom :=
  | r out -> match vec.push r out with
    | ok _ -> ()
    | err _ -> fail (oom ())

let statement : mut plan -> action / state, alloc, fail oom, fail string, diverge :=
  | s -> match s.kind with
    | 123 -> (advance s; push (vec.len s.rows) s.opens; block)
    | 257 -> binding s false
    | 258 -> (advance s; binding s true)
    | 259 -> (condition s; branch)
    | 261 -> (condition s; loop)
    | 262 -> (
      advance s;
      expect s 46;
      match spelling s with
        | "log" -> advance s
        | _ -> fail (syntax s);
      expect s 40;
      parse s true;
      expect s 41;
      expect s 59;
      print
    )
    | _ -> fail (syntax s)

let binding :
  mut plan -> bool -> action / state, alloc, fail oom, fail string, diverge :=
  | s fresh -> (
    let name := identifier s;
    expect s 61;
    parse s true;
    expect s 59;
    match fresh with
      | true -> declare name
      | false -> assign name
  )

let condition : mut plan -> () / state, alloc, fail oom, fail string, diverge :=
  | s -> (
    advance s;
    expect s 40;
    parse s true;
    expect s 41;
    expect s 123;
    push (vec.len s.rows) s.opens
  )

let parse : mut plan -> bool -> () / state, alloc, fail oom, fail string, diverge :=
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
    | (true, _) -> fail (syntax s)
    | (false, op) when 0 < rank op -> (
      drain s (rank op);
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

let expect : mut plan -> u32 -> () / state, fail string :=
  | s tag -> match s.kind with
    | t when t = tag -> advance s
    | _ -> fail (syntax s)

let syntax : ref plan -> string :=
  | s -> "Syntax error at byte ${s.start}"

let spelling : ref plan -> str :=
  | s -> part s.start s.at

let identifier : mut plan -> string / state, fail string :=
  | s -> (
    let name := "${spelling s}";
    expect s 257;
    name
  )

let rank : u32 -> u32 :=
  | 60 -> 1
  | 43 -> 2
  | 45 -> 2
  | 42 -> 3
  | _ -> 0

let integer : bytes -> u32 -> u32 -> u32 :=
  | data i n when i < slice.len data -> integer data (i + 1) (10 * n + u32 data[i] - 48)
  | _ _ n -> n

let drain : mut plan -> u32 -> () / state, alloc, fail oom, diverge :=
  | s limit -> match vec.pop s.ops with
    | none -> ()
    | some op when rank op < limit -> push op s.ops
    | some op -> (push (binary op) s.terms; drain s limit)

let cell := (key : string, value : option u32)

let vm := (locals : vec cell, values : vec u32, steps : u32, lines : u32)

// Reserve all names in this scope before its first statement runs.
let reserve :
  ref plan -> mut vm -> u32 -> () / state, alloc, fail oom, diverge :=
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
  ref plan -> mut vm -> u32 ->
    () / state, log, alloc, fail oom, fail string, diverge :=
  | s m i when i < vec.len s.rows -> (
    let next := execute s m i s.rows[i];
    run s m next
  )
  | _ _ _ -> ()

let execute :
  ref plan -> mut vm -> u32 -> ref row ->
    u32 / state, log, alloc, fail oom, fail string, diverge :=
  | s m i r -> match ref r.act with
    | close target -> (leave m; resume s (u32 target))
    | otherwise -> enter s m (i + 1)
    | act -> (
      step m;
      match act with
        | declare name -> bind s m r (string.view name) true
        | assign name -> bind s m r (string.view name) false
        | print -> (
          let value := compute s m r r.first 0;
          emit m value;
          r.after
        )
        | block -> enter s m (i + 1)
        | _ -> match compute s m r r.first 0 with
          | 0 -> r.after
          | _ -> enter s m (i + 1)
    )

let step : mut vm -> () / state, fail string :=
  | m -> match m.steps with
    | 0 -> fail "Step limit"
    | _ -> (m.steps := m.steps - 1; ())

let enter :
  ref plan -> mut vm -> u32 -> u32 / state, alloc, fail oom, diverge :=
  | s m i -> (
    push (cell (key := "", value := none)) m.locals;
    reserve s m i;
    i
  )

// Empty keys mark block boundaries.
let leave : mut vm -> () / state, diverge :=
  | m -> match vec.pop m.locals with
    | none -> ()
    | some local -> match string.view local.key with
      | "" -> ()
      | _ -> leave m

let resume : ref plan -> u32 -> u32 :=
  | s i when i < vec.len s.rows -> (
    match ref s.rows[i].act with
      | otherwise -> s.rows[i].after
      | _ -> i
  )
  | _ i -> i

let bind :
  ref plan -> mut vm -> ref row -> str -> bool ->
    u32 / state, alloc, fail oom, fail string, diverge :=
  | s m r name fresh -> (
    let (i, old) := lookup m name (vec.len m.locals);
    match (fresh, old) with
      | (true, some _) -> fail "Duplicate declaration"
      | (false, none) -> fail "Uninitialized name"
      | _ -> ();
    let value := compute s m r r.first 0;
    match i with
      | n when n < vec.len m.locals -> (m.locals[n].value := some value; ())
      | _ -> fail "Unknown name";
    r.after
  )

let lookup : ref vm -> str -> u32 -> (u32, option u32) / fail string :=
  | m name n when 0 < n ∧ n ≤ vec.len m.locals -> (
    match text.equal (string.view m.locals[n - 1].key) name with
      | true -> (n - 1, m.locals[n - 1].value)
      | false -> lookup m name (n - 1)
  )
  | _ _ _ -> fail "Unknown name"

let emit : mut vm -> u32 -> () / state, log, fail string :=
  | m value -> match m.lines with
    | 0 -> fail "Output limit"
    | _ -> (
      m.lines := m.lines - 1;
      println "${value}"
    )

let compute :
  ref plan -> mut vm -> ref row -> u32 -> u32 ->
    u32 / state, alloc, fail oom, fail string, diverge :=
  | s m r i top when i < r.stop ∧ i < vec.len s.terms -> (
    match ref s.terms[i] with
      | binary _ -> ()
      | _ when r.first < i -> push top m.values
      | _ -> ();
    let value := match ref s.terms[i] with
      | binary op -> apply (u32 op) (take m) top
      | number n -> u32 n
      | variable name -> read m (string.view name);
    compute s m r (i + 1) value
  )
  | _ _ r i top when i = r.stop -> top
  | _ _ _ _ _ -> fail "Missing operand"

let read : ref vm -> str -> u32 / fail string :=
  | m key -> match lookup m key (vec.len m.locals) with
    | (_, none) -> fail "Uninitialized name"
    | (_, some n) -> n

let take : mut vm -> u32 / state, fail string :=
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
Playground で開く
:::

## 実行する {#run}

まずはそのまま実行しましょう．複数行の文字列 `input` に次の JavaScript が入っています．
別のプログラムを試すときは，引用符の間を書き換えます．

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

字句解析器はトークンを 1 つ先読みします．例えば `day < 5` なら，`advance` は
識別子，`<` を表すバイト値 60，整数の順に読みます．次に進む前に，構文解析器は
`spelling` を呼び，`start` から `at` の直前までの文字列を取り出します．

## 式を後置記法に変える {#grammar}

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

`2 + day * rate` を追いましょう．構文解析器は値や変数を読むたびに `terms` に書き，
演算子を `ops` に積みます．`*` は `+` より優先順位が高いので，その上に残ります．
セミコロンで `drain` が上から順に演算子を取り出すと，`2 day rate * +` になります．
`compute` の動きを `values` と `top` の 2 列で追いましょう．
最初の値を `top` に置き，次の値を読むたびに，それまでの `top` を `values` に積みます．
`*` の直前には，スタックに 2 と `day` があり，`top` は `rate` です．
`*` は左辺の `day` を取り出し，積を `top` に置きます．
次に `+` が 2 を取り出し，`top` に残った和が式の値になります．
次の式を読むときにはスタックはまた空です．

新しい演算子を積む前に，それ以上の優先順位の演算子を取り出します．
そのため引き算は左から計算します．`console.log(20 - 5 - 2);` を試すと 13 が出ます．
開き括弧より下の演算子は，対応する閉じ括弧を読むまでスタックに残ります．

実行前に `if` の両方の分岐を解析します．`if (0) { console.log(2 + ); }` を試しましょう．
実行しない分岐でも構文エラーが出ます．エラー位置は先頭を 0 としてバイト単位で数えます．

## 変数の束縛を追う {#scope}

`reserve` はブロックを調べ，宣言ごとにセルを用意します．
入れ子のブロックは開始行の `after` を使って飛ばします．実行時にブロックに入ると，
`enter` が目印を積み，そのブロックのセルを用意します．`lookup` は後ろから名前を探します．
`total` への代入は毎回同じ外側のセルに届きます．
`leave` が目印までセルを取り除くと，内側の `rate` は見えなくなります．

セルの初期値は `none` です．宣言を実行すると `some value` が入ります．
`let x = 7; { console.log(x); let x = 9; }` を試しましょう．
内側のセルがすでに外側のセルを隠していますが，値はまだ `none` なので
`Uninitialized name` と出ます．

ループの閉じ波括弧からは条件判定に戻り，更新後の `day` を読みます．
ほかのブロックでは次の行に進み，そこが `else` なら `resume` がその節を飛ばします．
条件が偽なら閉じ波括弧の直後に直接飛ぶので，`else` があれば実行されます．

## 料金の計算を変える {#experiment}

`input` の `let rate = 2;` だけを `rate = 2;` に変えてください．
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
[Lyren · Arithmetic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/14-data.md#arithmetic)
:::
