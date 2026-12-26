# 証明付きコンパイラ

小さな算術式の言語をスタックマシンの命令列に変換します．引き算の左右が同じ値になるときに，左右を入れ替えて検査を通せるか試してみましょう．

:::hint x が 2 のときに答えが一致すれば十分？
`x 2 -` も `2 x -` も答えは 0 です．記号のままスタックに積んで，どちらを先に取り出したか覚えておくとどうでしょうか．
:::

```lyren
// Each line gives x, a prefix expression and optionally | followed by bytecode.
let tree := (
  | atom u32
  | branch (u32, tree, tree)
)

let parse_result := (
  | malformed
  | parsed (tree, u32)
)

let verdict := (
  | rejected bytes
  | rebuilt (tree, u32)
)

let main :=
  | () -> sessions (alloc 63) 6

let sessions :=
  | (buf : bytes) (remaining : u32) : u32 -> match remaining with
    | 0 -> 0
    | _ -> (
      let (n, done) := collect buf 0;
      let _ := match n with
        | 0 -> 0
        | _ when size buf < n -> line (bytes "line too long")
        | _ -> session buf n;
      match done with
        | true -> 0
        | false -> match n with
          | 0 -> sessions buf remaining
          | _ -> sessions buf (remaining - 1)
    )

// Consume the entire line even on overflow. One extra count records the error.
let collect :=
  | (buf : bytes) (n : u32) : (u32, bool) -> (
    let b := read 0;
    match b with
      | 4294967295 -> (n, true)
      | 10 -> (n, false)
      | 13 -> collect buf n
      | 9 -> collect buf n
      | 32 -> collect buf n
      | _ when n < size buf -> (
        let _ := put (buf, n, b);
        collect buf (n + 1)
      )
      | _ -> collect buf (size buf + 1)
  )

let line :=
  | (s : bytes) : u32 -> (
    let _ := print s;
    write 10
  )

let print :=
  | (s : bytes) : u32 -> show s 0 (size s)

let show :=
  | (s : bytes) (i end : u32) : u32 -> match i < end with
    | false -> 0
    | true -> (
      let _ := write (get (s, i));
      show s (i + 1) end
    )

let session :=
  | (src : bytes) (n : u32) : u32 -> match digit (get (src, 0)) with
    | false -> line (bytes "expected digit for x")
    | true -> (
      let x := get (src, 0) - 48;
      let stop := separator src 1 n;
      match parse src 1 stop with
        | malformed -> line (bytes "bad expression")
        | parsed (e, next) -> match next = stop with
          | false -> line (bytes "trailing source")
          | true -> (
            let code := alloc (stop - 1);
            let end := compile e code 0;
            let _ := print (bytes "emit ");
            let _ := show code 0 end;
            let _ := write 32;
            let _ := check e x code 0 end;
            match stop = n with
              | true -> 0
              | false -> (
                let _ := print (bytes "test ");
                check e x src (stop + 1) n
              )
          )
    )

let digit :=
  | (b : u32) : bool -> (b - 48) < 10

let separator :=
  | (src : bytes) (i n : u32) : u32 -> match i = n with
    | true -> n
    | false -> match get (src, i) with
      | 124 -> i
      | _ -> separator src (i + 1) n

// Return the first unread position along with each subtree.
let parse :=
  | (src : bytes) (i end : u32) : parse_result -> match i < end with
    | false -> malformed
    | true -> (
      let b := get (src, i);
      match operand b with
        | true -> parsed (atom b, i + 1)
        | false -> match operator b with
          | false -> malformed
          | true -> match parse src (i + 1) end with
            | malformed -> malformed
            | parsed (left, mid) -> match parse src mid end with
              | malformed -> malformed
              | parsed (right, next) -> parsed (branch (b, left, right), next)
    )

let operand :=
  | (b : u32) : bool -> match b with
    | 120 -> true
    | _ -> digit b

let operator :=
  | (b : u32) : bool -> match b with
    | 43 -> true
    | 45 -> true
    | 42 -> true
    | _ -> false

// One byte per node. Return the next free slot.
let compile :=
  | (e : tree) (code : bytes) (i : u32) : u32 -> match e with
    | atom b -> (
      let _ := put (code, i, b);
      i + 1
    )
    | branch (op, left, right) -> (
      let mid := compile left code i;
      let last := compile right code mid;
      let _ := put (code, last, op);
      last + 1
    )

let check :=
  | (e : tree) (x : u32) (code : bytes) (start end : u32) : u32 ->
    match replay code start end [] 0 0 with
      | rejected reason -> (
        let _ := print (bytes "reject ");
        line reason
      )
      | rebuilt (root, peak) -> match same e root with
        | false -> line (bytes "reject different tree")
        | true -> (
          let mem := alloc (4 * peak);
          let result := execute code start end x mem 0;
          match result = evaluate e x with
            | false -> line (bytes "machine mismatch")
            | true -> (
              let _ := print (bytes "ok peak=");
              let _ := decimal peak;
              let _ := print (bytes " value=");
              let _ := decimal result;
              write 10
            )
        )

// Run bytecode symbolically, without consulting the source or the value of x.
let replay :=
  | (code : bytes) (pc end : u32) (stack : [tree])
    (depth peak : u32) : verdict -> match pc = end with
    | true -> (match stack with
      | [] -> rejected (bytes "empty")
      | [root, ..rest] -> match rest with
        | [] -> rebuilt (root, peak)
        | [_, .._] -> rejected (bytes "extra values"))
    | false -> (
      let b := get (code, pc);
      match operand b with
        | true -> (
          let high := match peak < depth + 1 with
            | true -> depth + 1
            | false -> peak;
          replay code (pc + 1) end [atom b, ..stack] (depth + 1) high
        )
        | false -> match operator b with
          | false -> rejected (bytes "bad opcode")
          | true -> match stack with
            | [] -> rejected (bytes "underflow")
            | [right, ..below] -> match below with
              | [] -> rejected (bytes "underflow")
              | [left, ..tail] -> (
                let node := branch (b, left, right);
                replay code (pc + 1) end [node, ..tail] (depth - 1) peak
              )
    )

let same :=
  | (a b : tree) : bool -> match a with
    | atom x -> (match b with
      | atom y -> x = y
      | branch _ -> false)
    | branch (op, l, r) -> match b with
      | atom _ -> false
      | branch (other, u, v) -> match op = other with
        | false -> false
        | true -> match same l u with
          | false -> false
          | true -> same r v

// Only checked code reaches this machine. sp counts bytes, not words.
let execute :=
  | (code : bytes) (pc end x : u32) (mem : bytes) (sp : u32) : u32 ->
    match pc = end with
      | true -> get4 (mem, 0)
      | false -> (
        let b := get (code, pc);
        match operand b with
          | true -> (
            let _ := put4 (mem, sp, value b x);
            execute code (pc + 1) end x mem (sp + 4)
          )
          | false -> (
            let right := get4 (mem, sp - 4);
            let left := get4 (mem, sp - 8);
            let _ := put4 (mem, sp - 8, combine b left right);
            execute code (pc + 1) end x mem (sp - 4)
          )
      )

let value :=
  | (b x : u32) : u32 -> match b with
    | 120 -> x
    | _ -> b - 48

let combine :=
  | (op left right : u32) : u32 -> match op with
    | 43 -> left + right
    | 45 -> left - right
    | _ -> left * right

let evaluate :=
  | (e : tree) (x : u32) : u32 -> match e with
    | atom b -> value b x
    | branch (op, l, r) -> combine op (evaluate l x) (evaluate r x)

let decimal :=
  | (n : u32) : u32 -> (
    let _ := match n / 10 with
      | 0 -> 0
      | _ -> decimal (n / 10);
    write (48 + n % 10)
  )

```

:::play ex-compiler
Playground で開く
:::

## 実行する {#run}

各行の先頭に `x` の値を 1 桁で書き，続けて前置記法で式を 1 つ書きます．数字 1 文字か `x` が葉です．`+`，`-`，`*` はそれぞれ式を 2 つ取ります．同じ式に対する命令列を自分で試したいときは，式の後に `|` を置いて命令列を書きます．

```text
4 - * + x 2 3 5
2 - x 2 | 2 x -
7 + 1 * x 3 | 1 x 3 * +
0 - 0 1 | 0 -
3 + x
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
```

`emit` はコンパイラが出力した命令列を示します．`test` は `|` の後の命令列を別に検査した結果です．入力の 4 行目では符号なしの引き算が 2^32 を法として折り返します．自分で書いた命令列の方は値が 1 個しかないところで引こうとします．最後の式には右の子が足りません．

## 先に積んだ値を追う {#stack}

3 行目の `+ 1 * x 3` を `parse` は `1 + (x * 3)` と読みます．子を 1 つ読むたびに最初の未読位置を返すので，呼び出し元は次の子の開始位置がわかります．一番外の呼び出しで式をちょうど読み切る必要があります．

葉に出会うと，`compile` はその値を積む命令を 1 個書き出します．枝では左の子，右の子，演算子の順に書き出します．マシンが先に取り出すのは右の値です．スタックの先頭を左に書くと，命令を 1 個実行するごとにこう変わります．

```text
1   [1]
x   [7, 1]
3   [3, 7, 1]
*   [21, 1]
+   [22]
```

掛け算の間も先に積んだ `1` が残っています．すべての部分式が空のスタックから始まると仮定してしまうと，この掛け算に証明を適用できません．

## コンパイラの正しさを証明する {#proof}

任意の 32 ビット符号なし整数を `x` の値に固定します．有限の式木の評価値を `V(e)` と書きます．葉の値は数字の表す値か `x` の値で，枝では指定された演算を 2^32 を法として行います．上で定めた命令列を `C(e)`，列の連結を `++`，スタック `S` に値を積んだ結果を `v :: S` と書きます．命令は順に実行し，空のスタックから値を取り出そうとすると失敗します．

まず `C` とバッファの関係を確かめます．位置 `i` から十分な空きがあれば，`compile` はそこにちょうど `C(e)` を書いて最初の空き位置を返します．葉なら 1 バイト書いて `i + 1` を返します．枝では帰納法の仮定から，左の子の呼び出しが右の子の書き始めの位置を返し，右の子の呼び出しが演算子を書く位置を返します．演算子を書いてもう 1 つ進めば完了です．節点ごとに 1 バイト使うので，必要な容量は読み取った前置記法の式の長さと一致します．

**主張．** 任意の式木 `e` と任意の初期スタック `S` に対し，`C(e)` の実行は成功し，ちょうど `V(e) :: S` が残ります．最大の深さは `length(S) + H(e)` です．ここで `H(leaf) = 1`，`H(op(l,r)) = max(H(l), 1 + H(r))` と定めます．

**葉の場合．** 唯一の命令が葉の値を積みます．取り出しはなく，元の値はすべて残り，深さは 1 増えます．

**枝の場合．** 左右それぞれの子について，どの初期スタックでも両方の主張が成り立つと仮定します．命令列は `C(l) ++ C(r) ++ [op]` です．順に実行すると，左の子の帰納法の仮定から，最初の部分の実行後には `V(l) :: S` が残ります．このスタックに右の子の帰納法の仮定を適用すると，次の部分の実行後には `V(r) :: V(l) :: S` が残ります．値が 2 個そろっているので，最後の命令は両方を取り出して `V(l) op V(r)` を積めます．これは定義から `V(e)` に等しく，その下には `S` がそのまま残ります．

元の深さからの増分の最大値は左の部分で `H(l)`，右の部分で `1 + H(r)` です．最後の命令で深さは 1 減るので，この 2 つの大きい方が正確な最大増分です．左右の子はいずれも元の木より小さい有限木なので，これで構造帰納法による証明が完了します．`S = []` とすれば結果は 1 個だけです．

## 変換結果を検査する {#check}

`replay` は木を積む空のスタックから始めます．値を積む命令では葉を作ります．演算子では先頭の木を右の子，次の木を左の子にします．未知の命令，値の不足，終了時の深さが 1 以外の場合は拒否します．`same` は各節点の記号と左右の子を順序も含めて元の式木と照合します．

この検査で何が保証できるでしょうか．命令列を先頭からどこまで正常に読んだ時点でも，スタックの木を**底から順に**コンパイルして連結すると，ちょうど読み終えた部分になります．最初は両方とも空です．葉を積むと 1 バイトの命令列が末尾に加わります．演算子を読むと末尾の `C(l) ++ C(r)` が `C(op(l,r))` に置き換わるので，増えるのは今読んだ演算子だけです．これで読んだ命令数に関する帰納法により不変条件が示せました．最後に元の木だけが残れば，命令列全体は `C(e)` に等しく，どの `x` に対しても先ほどの定理が使えます．

木を積む場合も数を積む場合も深さの変化は同じです．`replay` が測った最大の深さに対して，`check` は 1 段あたり 4 バイトを確保します．検査を通った命令列だけが `execute` に渡ります．最後に `evaluate` と比較するのは今回の入力 1 件で，算術演算の関数も共通です．ここでの帰納法は紙上の証明です．S0 が実行時に検査するのは個々の変換結果です．構文解析器や検査器，ネイティブ実装を証明カーネルで検証したわけではありません．

## 別の木を試す {#try}

`7 + 1 * x 3 | x 3 * 1 +` を試します．自分で書いた命令列を実行できたとしたら，値と最大の深さはいくつでしょうか．検査を通るでしょうか．

:::answer 答えを確認する
値は 22 で，最大の深さは 2 です．掛け算を終えてから `1` を積むためです．足し算の左右の子が入れ替わったので，検査結果は `test reject different tree` です．この最適化を認めるには，加法の交換法則を使って入れ替えを正当化する規則が必要です．
:::

## 参照資料 {#sources}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
