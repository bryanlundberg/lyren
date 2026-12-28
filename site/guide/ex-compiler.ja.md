# 証明付きコンパイラ

小さな算術式の言語をスタックマシンの命令列に変換します．引き算の左右が同じ値になるときに，左右を入れ替えて検査を通せるか試してみましょう．

:::hint x が 2 のときに答えが一致すれば十分？
`x 2 -` も `2 x -` も答えは 0 です．記号のままスタックに積んで，どちらを先に取り出したか覚えておくとどうでしょうか．
:::

式をスタック命令に変換し，計算結果が保たれることの証明を読みます．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/compiler)

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, get4, put, put4, size)

// Give x, an optional ! to schedule, a prefix tree and optional | bytecode.
let tree := (
  | atom   u32
  | branch (u32, tree, tree)
)

let parse_result := (
  | malformed
  | parsed (tree, u32)
)

let verdict := (
  | rejected bytes
  | rebuilt  (tree, u32)
)

let main :=
  | () -> sessions (alloc 63) 6

let sessions : bytes -> u32 -> u32 :=
  | buf remaining -> match remaining with
    | 0 -> 0
    | _ -> (
      let (n, done) := collect buf 0;
      let _ := match n with
        | 0 -> 0
        | _ when size buf < n -> line (bytes "line too long")
        | _                   -> session buf n;
      match done with
        | true  -> 0
        | false -> match n with
          | 0 -> sessions buf remaining
          | _ -> sessions buf (remaining - 1)
    )

// Consume the entire line even on overflow. One extra count records the error.
let collect : bytes -> u32 -> (u32, bool) :=
  | buf n -> (
    let b := read 0;
    match b with
      | 4294967295 -> (n, true)
      | 10         -> (n, false)
      | 13         -> collect buf n
      | 9          -> collect buf n
      | 32         -> collect buf n
      | _ when n < size buf -> (
        let _ := put (buf, n, b);
        collect buf (n + 1)
      )
      | _                   -> collect buf (size buf + 1)
  )

let line : bytes -> u32 :=
  | s -> (
    let _ := print s;
    write 10
  )

let print : bytes -> u32 :=
  | s -> show s 0 (size s)

let show : bytes -> u32 -> u32 -> u32 :=
  | s i end -> match i < end with
    | false -> 0
    | true  -> (
      let _ := write (get (s, i));
      show s (i + 1) end
    )

let session : bytes -> u32 -> u32 :=
  | src n -> match digit (get (src, 0)) with
    | false -> line (bytes "expected digit for x")
    | true  -> (
      let x    := get (src, 0) - 48;
      let stop := separator src 1 n;
      let opt  := match 1 < stop with
        | true  -> get (src, 1) = 33
        | false -> false;
      let offset := match opt with
        | true  -> 2
        | false -> 1;
      match parse src offset stop with
        | malformed -> line (bytes "bad expression")
        | parsed (e, next) -> match next = stop with
          | false -> line (bytes "trailing source")
          | true  -> (
            let code := alloc (stop - offset);
            let (target, cost) := match opt with
              | true  -> schedule e
              | false -> (e, 0);
            let end := compile target code 0;
            let _   := print (bytes "emit ");
            let _   := show code 0 end;
            let _   := write 32;
            let _   := check e x code 0 end opt cost;
            match stop = n with
              | true  -> 0
              | false -> (
                let _ := print (bytes "test ");
                check e x src (stop + 1) n opt 0
              )
          )
    )

// Choose the cheapest order for every subtree. Keep ties stable.
let schedule : tree -> (tree, u32) :=
  | e -> match e with
    | atom _ -> (e, 1)
    | branch (op, l, r) -> (
      let (a, p) := schedule l;
      let (b, q) := schedule r;
      match op with
        | _ when q < p -> (branch (op, a, b), p)
        | _ when p = q -> (branch (op, a, b), p + 1)
        | 45           -> (branch (op, a, b), q + 1)
        | _            -> (branch (op, b, a), q)
    )

let digit : u32 -> bool :=
  | b -> (b - 48) < 10

let separator : bytes -> u32 -> u32 -> u32 :=
  | src i n -> match i = n with
    | true  -> n
    | false -> match get (src, i) with
      | 124 -> i
      | _   -> separator src (i + 1) n

// Return the first unread position along with each subtree.
let parse : bytes -> u32 -> u32 -> parse_result :=
  | src i end -> match i < end with
    | false -> malformed
    | true  -> (
      let b := get (src, i);
      match operand b with
        | true  -> parsed (atom b, i + 1)
        | false -> match operator b with
          | false -> malformed
          | true  -> match parse src (i + 1) end with
            | malformed -> malformed
            | parsed (left, mid) -> match parse src mid end with
              | malformed            -> malformed
              | parsed (right, next) -> parsed (branch (b, left, right), next)
    )

let operand : u32 -> bool :=
  | b -> match b with
    | 120 -> true
    | _   -> digit b

let operator : u32 -> bool :=
  | b -> match b with
    | 43 -> true
    | 45 -> true
    | 42 -> true
    | _  -> false

// One byte per node. Return the next free slot.
let compile : tree -> bytes -> u32 -> u32 :=
  | e code i -> match e with
    | atom b -> (
      let _ := put (code, i, b);
      i + 1
    )
    | branch (op, left, right) -> (
      let mid  := compile left  code i;
      let last := compile right code mid;
      let _    := put (code, last, op);
      last + 1
    )

let check : tree -> u32 -> bytes -> u32 -> u32 -> bool -> u32 -> u32 :=
  | e x code start end opt cost -> match replay code start end [] 0 0 with
      | rejected reason -> (
        let _ := print (bytes "reject ");
        line reason
      )
      | rebuilt (root, peak) -> match agrees e root opt with
        | false -> line (bytes "reject different tree")
        | true  -> match cost with
          | 0 -> run e x code start end peak
          | _ when cost = peak -> run e x code start end peak
          | _                  -> line (bytes "cost mismatch")

let run : tree -> u32 -> bytes -> u32 -> u32 -> u32 -> u32 :=
  | e x code start end peak -> (
    let mem    := alloc (4 * peak);
    let result := execute code start end x mem 0;
    match result = evaluate e x with
      | false -> line (bytes "machine mismatch")
      | true  -> (
        let _ := print (bytes "ok peak=");
        let _ := decimal peak;
        let _ := print (bytes " value=");
        let _ := decimal result;
        write 10
      )
  )

// Run bytecode symbolically, without consulting the source or the value of x.
let replay : bytes -> u32 -> u32 -> [tree] -> u32 -> u32 -> verdict :=
  | code pc end stack depth peak -> match pc = end with
    | true  -> (match stack with
      | [] -> rejected (bytes "empty")
      | [root, ..rest] -> match rest with
        | []       -> rebuilt (root, peak)
        | [_, .._] -> rejected (bytes "extra values"))
    | false -> (
      let b := get (code, pc);
      match operand b with
        | true  -> (
          let high := match peak < depth + 1 with
            | true  -> depth + 1
            | false -> peak;
          replay code (pc + 1) end [atom b, ..stack] (depth + 1) high
        )
        | false -> match operator b with
          | false -> rejected (bytes "bad opcode")
          | true  -> match stack with
            | [] -> rejected (bytes "underflow")
            | [right, ..below] -> match below with
              | [] -> rejected (bytes "underflow")
              | [left, ..tail] -> (
                let node := branch (b, left, right);
                replay code (pc + 1) end [node, ..tail] (depth - 1) peak
              )
    )

// Replay never calls the scheduler. It checks the original source tree.
let agrees : tree -> tree -> bool -> bool :=
  | a b opt -> match a with
    | atom x -> (match b with
      | atom y   -> x = y
      | branch _ -> false)
    | branch (op, l, r) -> match b with
      | atom _ -> false
      | branch (other, u, v) -> match op = other with
        | false -> false
        | true  -> match ordered l r u v opt with
          | true  -> true
          | false -> match opt with
            | false -> false
            | true  -> match op with
              | 43 -> ordered l r v u opt
              | 42 -> ordered l r v u opt
              | _  -> false

let ordered : tree -> tree -> tree -> tree -> bool -> bool :=
  | l r u v opt -> match agrees l u opt with
    | false -> false
    | true  -> agrees r v opt

// Only checked code reaches this machine. sp counts bytes, not words.
let execute : bytes -> u32 -> u32 -> u32 -> bytes -> u32 -> u32 :=
  | code pc end x mem sp -> match pc = end with
      | true  -> get4 (mem, 0)
      | false -> (
        let b := get (code, pc);
        match operand b with
          | true  -> (
            let _ := put4 (mem, sp, value b x);
            execute code (pc + 1) end x mem (sp + 4)
          )
          | false -> (
            let right := get4 (mem, sp - 4);
            let left  := get4 (mem, sp - 8);
            let _     := put4 (mem, sp - 8, combine b left right);
            execute code (pc + 1) end x mem (sp - 4)
          )
      )

let value : u32 -> u32 -> u32 :=
  | b x -> match b with
    | 120 -> x
    | _   -> b - 48

let combine : u32 -> u32 -> u32 -> u32 :=
  | op left right -> match op with
    | 43 -> left + right
    | 45 -> left - right
    | _  -> left * right

let evaluate : tree -> u32 -> u32 :=
  | e x -> match e with
    | atom b            -> value b x
    | branch (op, l, r) -> combine op (evaluate l x) (evaluate r x)

let decimal : u32 -> u32 :=
  | n -> (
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

`replay` は木を積む空のスタックから始めます．値を積む命令では葉を作ります．演算子では先頭の木を右の子，次の木を左の子にします．未知の命令，値の不足，終了時の深さが 1 以外の場合は拒否します．通常モードの `agrees` は各節点の記号と左右の子を順序も含めて元の式木と照合します．

この検査が命令列全体を保証する理由は，先頭部分の不変条件にあります．命令列を先頭からどこまで正常に読んだ時点でも，スタックの木を**底から順に**コンパイルして連結すると，ちょうど読み終えた部分になります．最初は両方とも空です．葉を積むと 1 バイトの命令列が末尾に加わります．演算子を読むと末尾の `C(l) ++ C(r)` が `C(op(l,r))` に置き換わるので，増えるのは今読んだ演算子だけです．これで読んだ命令数に関する帰納法により不変条件が示せました．最後に元の木だけが残れば，命令列全体は `C(e)` に等しく，どの `x` に対しても先ほどの定理が使えます．

木を積む場合も数を積む場合も深さの変化は同じです．`replay` が測った最大の深さに対して，`run` は 1 段あたり 4 バイトを確保します．検査を通った命令列だけが `execute` に渡ります．最後に `evaluate` と比較するのは今回の入力 1 件で，算術演算の関数も共通です．ここでの帰納法は紙上の証明です．S0 が実行時に検査するのは個々の変換結果です．構文解析器や検査器，ネイティブ実装を証明カーネルで検証したわけではありません．

## 別の木を試す {#try}

`7 + 1 * x 3 | x 3 * 1 +` を試します．自分で書いた命令列を実行できたとしたら，値と最大の深さはいくつでしょうか．検査を通るでしょうか．

:::answer 答えを確認する
値は 22 で，最大の深さは 2 です．掛け算を終えてから `1` を積むためです．足し算の左右の子が入れ替わったので，検査結果は `test reject different tree` です．この最適化を認めるには，加法の交換法則を使って入れ替えを正当化する規則が必要です．
:::

## 深い部分木から先に実行する {#schedule}

入力の 3 行目と 6 行目を比べてください．どちらも x が 7 のときの `1 + (x * 3)` です．先頭の数字の後に `!` を付けると，最大の深さを最小にする順序を選びます．掛け算の間ずっと 1 を保持していた命令列が，`x3*1+` に変わります．同時に使うのは最大 2 ワードです．確保する領域は 12 バイトから 8 バイトに減り，命令数はどちらも 5 個です．

左右の部分木を単独で評価するときの最小の深さを p と q とします．左から実行すると，右の計算中に左の値を 1 つ保存するため，必要な深さは `max(p, 1 + q)` です．右から実行すれば `max(q, 1 + p)` です．p と q が等しければ，どちらから始めても 1 ワード余分に使います．異なる場合，左右を交換できる演算なら，深い方を先に済ませると余分な 1 ワードが要りません．同じ深さの場合と引き算の場合は元の順序を守ります．

各節点を 1 回だけ実行し，片方の子を終えてからもう片方に進むという条件の下で，この順序が最適になる理由を葉からたどります．葉に必要なのは 1 ワードです．どちらの式も p と q に関して単調なので，子の計算で余分に領域を使っても親で得をすることはありません．子の最小値がわかれば，その節点で許される順序をすべて比べるだけで親の最小値が決まります．括弧の付け替えや値の再計算は探索の対象外です．

## 書き換えを独立に検査する {#commute}

検査器は命令列から木を復元し，**最適化前の式**と比べます．同じ足し算や掛け算が根にあれば，`agrees` は左右をそのまま対応させる方法と，交差させる方法を試します．2^32 を法とする加算と乗算には交換法則が成り立つため，子の値がそれぞれ等しければ親の値も等しくなります．この帰納法はすべての x に対して使えます．引き算では左右をそのまま対応させる必要があります．括弧の付け替えだけでは検査を通らない場合があります．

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
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
