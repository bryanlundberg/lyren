# 証明付きコンパイラ

小さな算術式の言語をスタックマシンの命令列に変換します．引き算の左右が同じ値になるときに，左右を入れ替えて検査を通せるか試してみましょう．

:::hint x が 2 のときに答えが一致すれば十分？
`x 2 -` も `2 x -` も答えは 0 です．記号のままスタックに積んで，どちらを先に取り出したか覚えておくとどうでしょうか．
:::

式をスタック命令に変換し，計算結果が保たれることの証明を読みます．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/compiler)

```lyren
let env.core.(
  array.(slice, vec),
  bool.(bool, false, true),
  effect.(attempt, diverge, fail, log, state),
  failure.(oom),
  io.(print, println),
  mem.(alloc, arena, mut, ref),
  num.(u8, u32),
  option.(none, some),
  result.(err, ok),
  text.(bytes, str, string),
)

let input := """
  4 - * + x 2 3 5
  2 - x 2 | 2 x -
  7 + 1 * x 3 | 1 x 3 * +
  0 - 0 1 | 0 -
  3 + x
  7 ! + 1 * x 3 | x 3 * 1 +
  """

// The tree has a unique prefix spelling. Carry its direct value and the
// code for the chosen traversal together as we finish each subtree.
let plan := (form : string, value : u32, code : string, peak : u32)

let main :=
  | () -> example input

let example : str -> () / state, alloc, fail oom, log, diverge :=
  | text -> sessions (str.bytes text) 0 6

let sessions :
  bytes -> u32 -> u32 -> () / state, alloc, fail oom, log, diverge :=
  | data start left when 0 < left ∧ start < slice.len data -> (
    let room := arena 4294967295;
    let line : vec u8 := mut (vec.empty_in room ());
    let next := collect data start line;
    let n := vec.len line;
    match n with
      | 0 -> sessions data next left
      | _ -> (
        match n with
          | 64 -> println "line too long"
          | _ -> match with (attempt string) (session (vec.view line)) with
            | err message -> println message
            | ok _ -> ();
        sessions data next (left - 1)
      )
  )
  | _ _ _ -> ()

// Keep one extra byte to mark overflow and drain the rest of that line.
let collect : bytes -> u32 -> mut (vec u8) -> u32 / state, alloc, fail oom :=
  | data i line when i < slice.len data -> (
    match data[i] with
      | 10 when vec.len line = 0 -> collect data (i + 1) line
      | 10 -> i + 1
      | 9 -> collect data (i + 1) line
      | 13 -> collect data (i + 1) line
      | 32 -> collect data (i + 1) line
      | b -> (
        match vec.len line with
          | 64 -> ()
          | _ -> push b line;
        collect data (i + 1) line
      )
  )
  | _ i _ -> i

let push : a -> mut (vec a) -> () / state, alloc, fail oom :=
  | item out -> match vec.push item out with
    | ok _ -> ()
    | err _ -> fail (oom ())

let session : bytes -> () / state, alloc, fail oom, fail string, log, diverge :=
  | src when 0 < slice.len src ∧ digit src[0] -> (
    let x := u32 src[0] - 48;
    let opt := match slice.get 1 src with
      | some 33 -> true
      | _ -> false;
    let offset := match opt with
      | true -> 2
      | false -> 1;
    let stop := separator src offset;
    let next := span src offset stop 1;
    match next with
      | _ when next < stop -> fail "trailing source"
      | _ -> (
        let room := arena 4294967295;
        let stack : vec plan := mut (vec.empty_in room ());
        let e := compile src offset next x opt stack;
        print "emit ${string.view e.code} ";
        check e x (str.bytes (string.view e.code)) opt e.peak;
        match stop with
          | _ when stop + 1 ≤ slice.len src -> (
            print "test ";
            check e x src[stop + 1..slice.len src] opt 0
          )
          | _ -> ()
      )
  )

  | _ -> fail "expected digit for x"

let digit : u8 -> bool :=
  | b when 48 ≤ b ∧ b ≤ 57 -> true
  | _ -> false

let separator : bytes -> u32 -> u32 :=
  | src i when i < slice.len src -> (match src[i] with
    | 124 -> i
    | _ -> separator src (i + 1))
  | _ i -> i

// Count unfilled operand slots. Stop as soon as one complete tree ends,
// even when an invalid byte follows it.
let span : bytes -> u32 -> u32 -> u32 -> u32 / fail string :=
  | _ i _ 0 -> i
  | src i stop slots when i < stop ∧ i < slice.len src -> (
    match src[i] with
      | b when operand b -> span src (i + 1) stop (slots - 1)
      | b when operator b -> span src (i + 1) stop (slots + 1)
      | _ -> fail "bad expression"
  )
  | _ _ _ _ -> fail "bad expression"

let operand : u8 -> bool :=
  | 120 -> true
  | b -> digit b

let operator : u8 -> bool :=
  | 43 -> true
  | 45 -> true
  | 42 -> true
  | _ -> false

// Read prefix backwards. The left child now comes off the stack first.
let compile :
  bytes -> u32 -> u32 -> u32 -> bool -> mut (vec plan) ->
    plan / state, alloc, fail oom, fail string :=
  | src start i x opt stack when start < i ∧ i ≤ slice.len src -> (
    let mark := glyph src[i - 1];
    let item := match src[i - 1] with
      | b when operand b -> (
        let label := "${string.view mark}";
        plan (form := label, value := value b x, code := mark, peak := 1)
      )
      | op -> (
        let l := pop stack;
        let r := pop stack;
        schedule op (string.view mark) l r opt
      );
    push item stack;
    compile src start (i - 1) x opt stack
  )
  | _ _ _ _ _ stack -> pop stack

let glyph : u8 -> string / fail string :=
  | b -> (
    let one := [b];
    match str.from_utf8 one[0..1] with
      | ok letter -> "${letter}"
      | err _ -> fail "bad opcode"
  )

// Keep ties stable. Subtraction always preserves the operand order.
let schedule : u8 -> str -> ref plan -> ref plan -> bool -> plan :=
  | op mark l r opt -> (
    let a := string.view l.code;
    let b := string.view r.code;
    let p := l.peak;
    let q := r.peak;
    let (code, peak) := match (opt, op) with
      | (true, 43) when p < q -> ("${b}${a}${mark}", q)
      | (true, 42) when p < q -> ("${b}${a}${mark}", q)
      | _ when q < p -> ("${a}${b}${mark}", p)
      | _ -> ("${a}${b}${mark}", q + 1);
    let form := branch op mark (string.view l.form) (string.view r.form) opt;
    plan (form := form, value := combine op l.value r.value, code := code, peak := peak)
  )

// Normalize the two children by spelling, independently of their costs.
let branch : u8 -> str -> str -> str -> bool -> string :=
  | op mark l r opt -> match (opt, op) with
    | (true, 43) -> sorted mark l r
    | (true, 42) -> sorted mark l r
    | _ -> "${mark}${l}${r}"

let sorted : str -> str -> str -> string :=
  | mark l r -> match compare (str.bytes l) (str.bytes r) 0 with
    | 2 -> "${mark}${r}${l}"
    | _ -> "${mark}${l}${r}"

let compare : bytes -> bytes -> u32 -> u32 :=
  | a b i when i < slice.len a ∧ i < slice.len b -> (
    match a[i] with
      | c when c < b[i] -> 1
      | c when b[i] < c -> 2
      | _ -> compare a b (i + 1)
  )
  | a b _ when slice.len a < slice.len b -> 1
  | a b _ when slice.len b < slice.len a -> 2
  | _ _ _ -> 0

let check :
  ref plan -> u32 -> bytes -> bool -> u32 ->
    () / state, log, alloc, fail oom, fail string, diverge :=
  | e x code opt cost -> (
    let room := arena 4294967295;
    let trees : vec string := mut (vec.empty_in room ());
    match with (attempt string) (replay code 0 opt trees 0) with
      | err reason -> println "reject ${reason}"
      | ok (root, peak) -> (
        let source := str.bytes (string.view e.form);
        let rebuilt := str.bytes (string.view root);
        match compare source rebuilt 0 with
          | 0 -> (match cost with
            | 0 -> run e x code peak
            | _ when cost = peak -> run e x code peak
            | _ -> println "cost mismatch")
          | _ -> println "reject different tree"
      )
  )

// Rebuild a tree and measure the peak without knowing x or the source.
let replay :
  bytes -> u32 -> bool -> mut (vec string) -> u32 ->
    (string, u32) / state, alloc, fail oom, fail string, diverge :=
  | code i opt stack peak when i < slice.len code -> (
    match code[i] with
      | b when operand b -> push (glyph b) stack
      | op when operator op -> (
        let r := pop stack;
        let l := pop stack;
        let mark := glyph op;
        let form := branch op (string.view mark) (string.view l) (string.view r) opt;
        push form stack
      )
      | _ -> fail "bad opcode";
    let depth := vec.len stack;
    match peak with
      | _ when peak < depth -> replay code (i + 1) opt stack depth
      | _ -> replay code (i + 1) opt stack peak
  )
  | _ _ _ stack peak -> match vec.len stack with
    | 0 -> fail "empty"
    | 1 -> (pop stack, peak)
    | _ -> fail "extra values"

let pop : mut (vec a) -> a / state, fail string :=
  | stack -> match vec.pop stack with
    | none -> fail "underflow"
    | some item -> item

let run :
  ref plan -> u32 -> bytes -> u32 ->
    () / state, alloc, fail oom, fail string, log, diverge :=
  | e x code peak -> (
    let room := arena 4294967295;
    let stack : vec u32 := mut (vec.empty_in room ());
    let result := execute code 0 x stack peak;
    match result with
      | _ when result = e.value -> println "ok peak=${peak} value=${result}"
      | _ -> println "machine mismatch"
  )

// Only checked code reaches this machine. Count words, not byte offsets.
let execute :
  bytes -> u32 -> u32 -> mut (vec u32) -> u32 ->
    u32 / state, alloc, fail oom, fail string, diverge :=
  | code i x stack peak when i < slice.len code -> (
    let n := match code[i] with
      | b when operand b -> value b x
      | op -> (
        let r := pop stack;
        let l := pop stack;
        combine op l r
      );
    match vec.len stack with
      | d when d < peak -> push n stack
      | _ -> fail "cost mismatch";
    execute code (i + 1) x stack peak
  )
  | _ _ _ stack _ -> pop stack

let value : u8 -> u32 -> u32 :=
  | 120 x -> x
  | b _ -> u32 b - 48

let combine : u8 -> u32 -> u32 -> u32 :=
  | 43 l r -> l + r
  | 45 l r -> l - r
  | _ l r -> l * r

```

:::play ex-compiler
Playground で開く
:::

## 実行する {#run}

フル方言の Lyren プログラムにある複数行の文字列 `input` を編集します．各行の先頭に `x` の値を 1 桁で書き，続けて前置記法で式を 1 つ書きます．数字 1 文字か `x` が葉です．`+`，`-`，`*` はそれぞれ式を 2 つ取ります．同じ式に対する命令列を自分で試したいときは，式の後に `|` を置いて命令列を書きます．

```text
4 - * + x 2 3 5
2 - x 2 | 2 x -
7 + 1 * x 3 | 1 x 3 * +
0 - 0 1 | 0 -
3 + x
7 ! + 1 * x 3 | x 3 * 1 +
```

空行を飛ばして最大 6 行を読みます．空白，タブ，復帰文字を除き，先頭の数字や区切り記号を含めて 1 行に 63 バイトまで書けます．出力は次のとおりです．

```text
emit x2+3*5- ok peak=2 value=13
emit x2- ok peak=2 value=0
test reject different tree
emit 1x3*+ ok peak=3 value=22
test ok peak=3 value=22
emit 01- ok peak=2 value=4294967295
test reject underflow
bad expression
emit x3*1+ ok peak=2 value=22
test ok peak=2 value=22
```

`emit` はコンパイラが出力した命令列を示します．`test` は `|` の後の命令列を別に検査した結果です．入力の 4 行目では符号なしの引き算が 2^32 を法として折り返します．自分で書いた命令列の方は値が 1 個しかないところで引こうとします．5 行目の式には右の子が足りません．

## 先に積んだ値を追う {#stack}

3 行目の `+ 1 * x 3` を読みましょう．`span` は未入力のオペランドの数を 1 から数えます．演算子は 1 つの場所を埋めて 2 つの場所を作るので，数は 1 増えます．葉は 1 つの場所を埋めます．5 つの記号を順に読むと，残りは 2，1，2，1，0 です．途中で 0 になれば式の後に余分な記号があります．最後まで読んで正なら式が足りません．

次は後ろから読みます．コンパイラは 3 の計画を積み，次に x の計画を積みます．`*` で x を左の子，3 を右の子として取り出します．新しい計画には式 `*x3`，値 21，命令列 `x3*`，最大の深さ 2 が入ります．

葉に出会うと，`compile` はその値を積む命令を 1 個書き出します．枝では左の子，右の子，演算子の順に書き出します．マシンが先に取り出すのは右の値です．スタックの先頭を左に書くと，命令を 1 個実行するごとにこう変わります．

```text
1   [1]
x   [7, 1]
3   [3, 7, 1]
*   [21, 1]
+   [22]
```

掛け算の間も先に積んだ `1` が残っています．すべての部分式が空のスタックから始まると仮定してしまうと，この掛け算に証明を適用できません．

## 命令列を後置記法の式として実行する {#postfix}

[後置記法の計算](/ja/playground/?example=full/postfix) を開き，
`input` の文字列を `"1 7 3 * +\n10 2-\n7 2/"` に変えてください．
`x` をその値で置き換えたので，1 行目では先ほどと同じ `22` が残ります．
2 行目の答えは `8` です．演算子で数の読み取りが終わり，スタックの
一番上の値が右のオペランドになります．最後の行は末尾に改行がなくても
整数の割り算を行い，`3` を表示します．

次に `"1 2 0 / 3 +\n4"` を試してください．ゼロで割ると，取っておいた
`1` を捨て，その行の残りを読み飛ばします．次の行では `4` を表示します．
数と数は空白で区切ります．数が 10 桁に達するとその行はエラーになります．
`u32` で計算するので，`0 1 -` の結果は `4294967295` です．

## コンパイラの正しさを証明する {#proof}

任意の 32 ビット符号なし整数を `x` の値に固定します．有限の式木の評価値を `V(e)` と書きます．葉の値は数字の表す値か `x` の値で，枝では指定された演算を 2^32 を法として行います．上で定めた命令列を `C(e)`，列の連結を `++`，スタック `S` に値を積んだ結果を `v :: S` と書きます．命令は順に実行し，空のスタックから値を取り出そうとすると失敗します．

通常モードの計画の `code` と `C` の関係を確かめます．葉の命令列は 1 バイトです．前置記法の枝を後ろから読むと，右の部分木，左の部分木の順に読み終えます．帰納法の仮定から，スタックの上から順に `C(l)` と `C(r)` を持つ計画が並びます．演算子で両方を取り出し，`C(l) ++ C(r) ++ [op]` を持つ計画を 1 つ積みます．節点ごとに 1 バイト使うので，長さは前置記法の式と一致します．

**主張．** 任意の式木 `e` と任意の初期スタック `S` に対し，`C(e)` の実行は成功し，ちょうど `V(e) :: S` が残ります．最大の深さは `length(S) + H(e)` です．ここで `H(leaf) = 1`，`H(op(l,r)) = max(H(l), 1 + H(r))` と定めます．

**葉の場合．** 唯一の命令が葉の値を積みます．取り出しはなく，元の値はすべて残り，深さは 1 増えます．

**枝の場合．** 左右それぞれの子について，どの初期スタックでも両方の主張が成り立つと仮定します．命令列は `C(l) ++ C(r) ++ [op]` です．順に実行すると，左の子の帰納法の仮定から，最初の部分の実行後には `V(l) :: S` が残ります．このスタックに右の子の帰納法の仮定を適用すると，次の部分の実行後には `V(r) :: V(l) :: S` が残ります．値が 2 個そろっているので，最後の命令は両方を取り出して `V(l) op V(r)` を積めます．これは定義から `V(e)` に等しく，その下には `S` がそのまま残ります．

元の深さからの増分の最大値は左の部分で `H(l)`，右の部分で `1 + H(r)` です．最後の命令で深さは 1 減るので，この 2 つの大きい方が正確な最大増分です．左右の子はいずれも元の木より小さい有限木なので，これで構造帰納法による証明が完了します．`S = []` とすれば結果は 1 個だけです．

## 変換結果を検査する {#check}

`replay` は木を積む空のスタックから始めます．値を積む命令では葉を作ります．演算子では先頭の木を右の子，次の木を左の子にします．未知の命令，値の不足，終了時の深さが 1 以外の場合は拒否します．木は前置記法の文字列で表します．通常モードでは `compare` が元の式との完全な一致を調べます．各記号の子の数が固定なので，文字列から木が一意に決まります．

この検査が命令列全体を保証する理由は，先頭部分の不変条件にあります．命令列を先頭からどこまで正常に読んだ時点でも，スタックの木を**底から順に**コンパイルして連結すると，ちょうど読み終えた部分になります．最初は両方とも空です．葉を積むと 1 バイトの命令列が末尾に加わります．演算子を読むと末尾の `C(l) ++ C(r)` が `C(op(l,r))` に置き換わるので，増えるのは今読んだ演算子だけです．これで読んだ命令数に関する帰納法により不変条件が示せました．最後に元の木だけが残れば，命令列全体は `C(e)` に等しく，どの `x` に対しても先ほどの定理が使えます．

木を積む場合も数を積む場合も深さの変化は同じです．検査を通った命令列だけが `execute` に渡ります．値を積むたびに，深さが `replay` の測った上限を超えないか調べます．計画に記録した値との比較は今回の入力 1 件について行い，算術演算の関数も共通です．ここでの帰納法は紙上の証明です．フル方言のプログラムは個々の変換結果を実行時に検査します．構文解析器や検査器，ネイティブ実装の検証は別の課題です．

## 別の木を試す {#try}

`7 + 1 * x 3 | x 3 * 1 +` を試します．自分で書いた命令列を実行できたとしたら，値と最大の深さはいくつでしょうか．検査を通るでしょうか．

:::answer 答えを確認する
値は 22 で，最大の深さは 2 です．掛け算を終えてから `1` を積むためです．足し算の左右の子が入れ替わったので，検査結果は `test reject different tree` です．この最適化を認めるには，加法の交換法則を使って入れ替えを正当化する規則が必要です．
:::

## 深い部分木から先に実行する {#schedule}

入力の 3 行目と 6 行目を比べてください．どちらも x が 7 のときの `1 + (x * 3)` です．先頭の数字の後に `!` を付けると，最大の深さを最小にする順序を選びます．掛け算の間ずっと 1 を保持していた命令列が，`x3*1+` に変わります．同時に使うワード数の最大値は 3 から 2 に減ります．命令数はどちらも 5 個です．

左右の部分木を単独で評価するときの最小の深さを p と q とします．左から実行すると，右の計算中に左の値を 1 つ保存するため，必要な深さは `max(p, 1 + q)` です．右から実行すれば `max(q, 1 + p)` です．p と q が等しければ，どちらから始めても 1 ワード余分に使います．異なる場合，左右を交換できる演算なら，深い方を先に済ませると余分な 1 ワードが要りません．同じ深さの場合と引き算の場合は元の順序を守ります．

各節点を 1 回だけ実行し，片方の子を終えてからもう片方に進むという条件の下で，この順序が最適になる理由を葉からたどります．葉に必要なのは 1 ワードです．どちらの式も p と q に関して単調なので，子の計算で余分に領域を使っても親で得をすることはありません．子の最小値がわかれば，その節点で許される順序をすべて比べるだけで親の最小値が決まります．括弧の付け替えや値の再計算は探索の対象外です．

## 書き換えを独立に検査する {#commute}

`schedule` の判断を使わずに，左右の交換が正しいと確かめるにはどうすればよいでしょうか．`!` モードでは元の式と命令列から復元した式の両方で，部分木を前置記法の標準形にします．足し算と掛け算では `branch` が子の文字列をバイト順に並べます．引き算では左の子を先に書きます．例えば `1x3*+` と `x3*1+` はどちらも `+*3x1` になります．検査器は深さの予測を使わず，文字列全体を比べます．

木に関する帰納法で確かめましょう．葉なら記号が一致します．枝なら演算子と両方の子の標準形が一致します．左右を交換できるのは足し算と掛け算だけです．どちらも 2^32 を法として交換法則が成り立つため，どの x についても値が保たれます．括弧の付け替えだけでは検査を通らない場合があります．

コンパイラの出力では，予測した深さと命令列から測った深さの一致も検査します．一方，`|` の後に自分で書いた命令列は，領域を多く使っても，許された書き換えなら受理して実測値を表示します．次の 3 行で違いを確かめましょう．

```text
7 ! + 1 * x 3 | 1 x 3 * +
2 ! - x 2 | 2 x -
9 ! + 1 + 2 + 3 x | 1 2 + 3 x + +
```

1 行目の候補は深さ 3 で通ります．コンパイラは深さ 2 で同じ値を得ます．2 行目は両方の答えが 0 でも拒否されます．3 行目の候補は項を 2 つずつにまとめ直しています．結果は同じ 15 ですが，鎖状の木を左右の交換だけで釣り合った木に変えることはできません．

## 定理を Lyren で検査する {#kernel}

[依存型で書いたモデル](https://github.com/ubugeeei-prod/lyren/blob/main/tests/dependent/stack_compiler.lyr) を開いてください．Lyren のドライバが使える環境なら，リポジトリのルートから次のコマンドで検査できます．

```text
lyr check --dependent tests/dependent/stack_compiler.lyr
```

最初に読むのは `run_compiled` です．どんな初期スタック s から始めても，後続命令のない式 e をコンパイルして実行すると，s の上に評価結果がちょうど 1 つ積まれて正常に終わります．値の型も，葉と演算子の解釈も定理の引数です．この作例なら，葉は数字か現在の x を表します．引き算に交換法則を仮定する必要はありません．

枝について証明するために，主張を少し強くします．コンパイラに後続の命令列 k を渡します．`correct` の等式は，プログラム全体を実行した結果が，先に式の値を積んでから k を実行した結果と一致すると述べています．k が値を取り出しすぎて失敗する場合も，両辺が同じ結果になる必要があります．

```text
compile (branch (op, l, r)) k
  = compile l (compile r (apply_op (op, k)))
```

`for_branch` で左の帰納法の仮定を使うときには，右の子，演算子，k が残っています．右の仮定を使うときには，左の値がすでに積まれています．この 2 つの等式は同じ状態を共有するので，`chain` でつなげます．最後に値を 2 つ取り出す計算を簡約すると，元の順序で演算子を適用した結果が得られます．

[却下される例](https://github.com/ubugeeei-prod/lyren/blob/main/tests/dependent/reject/stack_compiler.lyr) では，モデルの末尾に左右を逆にした主張を加えます．[証明のテスト](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/evidence/library.lyr) は，`correct` を使おうとした位置で拒否されるところまで確認します．別の補題 `exchange` を読むと，足りない前提がわかります．交換法則の証明があれば，局所的に左右を入れ替えても，その値を受け取る任意の後続計算の結果は等しくなります．

モデルの命令列とスタックは帰納的なデータです．これらをバイト位置や書き換え可能なメモリと対応付けるには別の証明が必要です．[実行テスト](https://github.com/ubugeeei-prod/lyren/blob/main/site/tests/compiler_project.lyr) では，葉が 3 つの木の 2 種類の括り方，各節点の 3 つの演算子，各葉の x，0，2，そして x の値 0，2，9 を組み合わせます．両モードで計 2,916 件を生成し，個別の 30 件も加えて，実際の命令列，深さ，値を照合します．カーネルが検査したのはモデルの定理です．最適化で必要な深さが最小になることは，前の節で紙上の議論として確かめました．

## 参照資料 {#sources}

:::sources
[Lyren · Arithmetic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/14-data.md#arithmetic)
:::
