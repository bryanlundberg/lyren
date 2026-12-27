# 関数と場合分け

`true` なら `+`，`false` なら `-` を出力します．入力に応じて関数の処理をどう書き分けるか見てみましょう．

:::hint 最初に出るのはどの記号？
最初の呼び出しは `signal true`．`true` に一致する行を探して，返ってくる 43 がどの記号を表すか調べてみよう．
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let _ := write (signal true);
                 // ^?
    let _ := write (signal false);
    write 10
  )

let signal : bool -> u32 :=
  | true  -> 43
  | false -> 45

```

:::play functions
Playground で開く
:::

## 実行する {#section-1}

標準入力は空のまま「実行」を押してください．`+-` が表示され，続いて改行されます．

## パターンから関数を読む {#section-2}

`signal` の定義で `|` から始まる各行を「節」と呼びます．`signal true` は最初の節に一致し，`+` を表す 43 を返します．`signal false` は次の節に一致し，`-` を表す 45 を返します．

節の上の行が型です．`bool -> u32` は，`bool` を受け取って `u32` を返す関数を表します．型はここに一度書けばよく，節には入力と照らし合わせるパターン `true` と `false` だけを書きます．関数を定義するときも，`main` の中で値に名前を付けるときも `:=` を使います．

## 書き換えて試す {#section-3}

`signal` に 2 回とも `false` を渡して実行してみましょう．次に Playground で最初の呼び出しを `signal 1` に変えて「Check」を押します．`1` は真偽値として使えるでしょうか．

:::answer 答えを確認する
2 回とも `false` なら `--` が出力されます．S0 では数値リテラル `1` の型は `u32` です．`bool` には暗黙に変換されません．`signal (1 = 1)` と書くと，比較の結果である `true` を渡せます．
:::

## 呼び出しを一つずつ消す {#substitute}

`write (signal true)` の丸括弧の中だけを `43` に置き換えます．もう一度実行し，最初の文字を比べてください．同じように `signal false` を `45` に置き換えると，前の章と同じ形になります．

今度は二つの呼び出しを元に戻し，`signal` の `true` の節だけを `65` に変えます．出力が `A-` に変わったら，文字の選択と出力先を別々に変更できたことになります．

## 入れ子の呼び出しを内側から読む {#call-types}

`signal` を元の定義に戻し，最初の `write` の呼び出しを `write (signal (43 < 45))` に変えます．二つの数はどちらも `u32` です．比較すると `true` になり，[一致した節](#section-2)が 43 を返し，外側の `write` が `+` を出力します．数を逆にすると `45 < 43` は `false` なので，最初の文字が `-` に変わります．

`write (43 < 45)` と短くすると，どこで型が合わなくなるでしょうか．比較はできます．問題はその結果の渡し先です．`write` が受け取るのは `u32` で，手元にあるのは `bool` です．`signal` を間に戻すと，判定結果から出力するバイトを選べます．

## 節を入れ替えるか，戻り値を入れ替えるか {#clause-order}

二つの呼び出しを元に戻し，`false` の節を行ごと `true` の上に移します．実行する前に，最初の呼び出しを受け持つ行を指してみましょう．今度は 2 行目です．`true` に一致するパターンは一つしかないので，出力は `+-` のままです．

今度は矢印の右側の数だけを入れ替えます．最初の呼び出しはやはり `true` の節を選びますが，その行は 45 を返します．次は `false` の節が 43 を返すので，出力は `-+` です．同じ引数で 2 回試しただけでは，片方の節の変化しか確かめられません．

## 余分なプラス記号の出どころを探す {#extra-mark}

元の例で `true` の節の `43` だけを `write 43` に変えます．実行する前に戻り値の型を確かめましょう．[出力したときの戻り値](/ja/learn/hello/#two-writes)も `u32` なので，型は宣言どおりです．何が表示されるでしょうか．

内側の `write` が `+` を出力して 43 を返します．`main` で待っていた `write` が 43 を受け取り，もう一度 `+` を出力します．`false` の節は何も出力せず 45 を返すので，改行の前に並ぶのは `++-` です．重複を直すには節の右辺を `43` に戻します．外側の `write` を二つとも消すと，マイナス記号まで消えてしまいます．

## 練習問題　同じ値を 2 回使う {#predict}

最初の `write` の前に `let mark := signal false;` を挿入します．二つの出力をそれぞれ `let _ := write mark;` にすると，関数の呼び出しは何回で，出力は何文字でしょうか．

`mark` を束縛するときに一度だけ `signal` を評価します．その値を 2 回使うので，改行の前に `--` が並びます．

## 実習　本文と長さに同じ見出しを付ける {#functions-preview}

受信箱の一覧を作ります．手元に本文が届いている項目もあれば，長さだけが先に届く項目もあります．一覧には空なら `zero`，データがあれば `some bytes` と表示します．本文が届いた途端に見出しが変わってしまうと，利用者は新しい内容が来たと勘違いしそうです．二つの入力から同じ見出しを作る方法を考えましょう．

[clauses.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/clauses.lyr) を Playground に貼り，標準入力は空にします．`main` の二つの `print` は，それぞれ見出しの先頭を表す位置 0 から書き始めます．[テストの期待値](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr)は 1 行目が `zero`，2 行目が `some bytes` です．改行は `describe` が返す各見出しの末尾に入っています．

## 型で節を絞り，長さで文言を決める {#functions-domain}

`describe "lyren"` の引数はバイト列を表す `bytes` です．コンパイラはこの型から `(text : bytes)` の節を選べます．ここで `text` は本文全体です．`size text` が返す 5 は `u32` なので，次の `describe` は数を受け取る二つの節を使います．5 は 0 に一致せず，残りを引き受ける `_` で `some bytes` に決まります．

同じ名前をもう一度呼んでも，本文の長さを何度も測ることはありません．数の節はどちらも直接見出しを返します．2 番目の呼び出しを `print (describe 5) 0` に変えると，長さだけが届いた場合を試せます．出力の 2 行目を比べてください．

## 1 バイトだけを特別扱いする {#functions-singular}

一覧で短い本文を見つけやすくするため，数の 0 の節と `_` の節の間に `| (1 : u32) : bytes -> "one byte\n"` を足します．二つの引数を `"X"` と `1` にすると，どちらの行にも `one byte` が出ます．文言の変更は一か所で済みました．

この設計では，長さが等しい本文は全部同じ扱いです．たとえば空白一つの本文も `"X"` と同じ表示になります．空白だけの本文を空と見なすには，内容を調べられる段階で判定する必要があります．長さだけの一覧ではその区別を保留する手もあります．

## 練習問題　数字のゼロを受信する {#functions-zero-text}

追加した節を残し，`describe` に順に `"0"` と `0` を渡します．各行の見出しは何でしょうか．さらに数の `_` の節を消すと，この 2 件だけなら検査を通るでしょうか．

答えは `one byte` と `zero` です．引用符の中の数字は 1 バイトの本文です．数の 0 は長さそのものです．`_` を消すと [E53](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/clauses/README.md#diagnostics-and-negative-replay) になります．たとえば長さ 2 の行き先がありません．検査ではその型で受け取れる値をすべて扱う必要があります．

[次の章](/ja/learn/guards/)では入力から値を選びます．

## 参照資料 {#section-4}

:::sources
[S0 · Source](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
