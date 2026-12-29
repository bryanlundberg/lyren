# 関数と場合分け

真偽値に応じて記号を選びます．関数が文字列を返し，呼び出し側がどこで改行するかを決めます．

:::hint 最初に出るのはどの記号？
`signal true` から，`true` に一致する節をたどってみましょう．どちらの呼び出しが改行を加えますか．
:::

```lyren
let env.core.(
  bool.(bool, false, true),
  io.(print, println),
  text.(string),
)

let main :=
  | () -> (
    print (signal true);
        // ^?
    println (signal false)
  )

let signal : bool -> string :=
  | true  -> "+"
  | false -> "-"

```

:::play functions
Playground で開く
:::

## 実行する {#section-1}

`+-` が表示され，続いて改行されます．[最初の例](/ja/learn/hello/)と同じく，`full` dialect で動きます．

## パターンから関数を読む {#section-2}

`bool -> string` は，関数 `signal` が真偽値を受け取って文字列を返すことを表します．`|` で始まる各行を節と呼びます．矢印の左にあるパターンを読むと，どの引数でその節が選ばれるかが分かります．

`signal true` が `"+"` を返し，外側の `print` がその文字列を出力します．次に `signal false` が `"-"` を返し，`println` がそれを出力して改行します．

## 書き換えて試す {#section-3}

2 回とも `false` を渡してみましょう．次に，最初の引数を `1` に変えて Playground で「Check」を押します．数値を真偽値として使えるでしょうか．

:::answer 答え合わせ
2 回とも `false` なら `--` が出力されます．`signal` の引数には `bool` が必要なので，`signal 1` では N30 が出ます．`true` に戻して先に進みましょう．
:::

## 呼び出しを一つずつ置き換える {#substitute}

`print (signal true)` を `print "+"` に変えて，最初の文字を比べます．次に `println (signal false)` を `println "-"` に変えます．`signal` の呼び出しが二つとも消えても，出力は変わりません．

両方の呼び出しを戻し，最初の節の結果だけを `"A"` に変えると，出力は `A-` になります．2 文字目はどの行で決まるでしょうか．

## 内側の呼び出しから読む {#call-types}

`print (signal (43 < 45))` を試しましょう．比較の結果が `true` なので，一致する節が `"+"` を返し，外側の呼び出しがそれを出力します．数値を逆にすると，最初の文字は `-` になります．

`print (43 < 45)` に縮めると型エラーになります．比較の結果は真偽値で，`print` が受け取るのは文字列です．`signal` を戻すと，真偽値に対応する文字列が得られます．

## 節の順序と結果 {#clause-order}

元の例で `false` の節を丸ごと `true` の節の上に移します．最初の呼び出しは今度は 2 行目に一致します．`true` に一致するパターンは一つなので，出力は `+-` のままです．

次に，矢印の右の文字列だけを交換します．最初の呼び出しは `true` に一致して `"-"` を返し，次の呼び出しは `false` に一致して `"+"` を返します．出力は `-+` です．

## 余分なプラス記号を探す {#extra-mark}

元の例で `main` の最初の呼び出しの前に `print "+";` を挿入すると，`++-` と出ます．引数を変えても一つの入力に一つの記号を出したいとき，どこを直せばよいでしょうか．

固定の記号を出す行を取り除き，`signal` を使う二つの呼び出しを残します．両方の引数を `false` にして試しましょう．固定のプラスが残っていれば `+--` と出ます．

## 練習問題　結果を 2 回使う {#predict}

`main` の括弧の中を `let mark := signal false; print mark; println mark` に変えます．`signal` は何回呼ばれますか．記号はいくつ表示されますか．

`mark` に値を束縛するとき，一度だけ `signal` を評価します．二つの出力がその結果を読むので，改行の前に `--` が並びます．

## 実習　本文と長さに同じラベルを付ける {#functions-preview}

受信箱の一覧を作ります．手元に本文が届いている項目もあれば，長さだけが先に届く項目もあります．一覧には空なら `zero`，データがあれば `some bytes` と表示します．本文が届いた途端にラベルが変わってしまうと，利用者は内容が変わったと誤解するかもしれません．二つの入力から同じラベルを作る方法を考えましょう．

S0 の例 [clauses.lyr](/ja/playground/?example=clauses) を Playground で開き，標準入力は空にします．`main` の二つの `print` は，それぞれラベルの先頭を表す位置 0 から書き始めます．[テストの期待値](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr)は 1 行目が `zero`，2 行目が `some bytes` です．改行は `describe` が返す各ラベルの末尾に入っています．

## 型で節を絞り，長さで文言を決める {#functions-domain}

`describe "lyren"` の引数はバイト列を表す `bytes` です．コンパイラはこの型から `(text : bytes)` の節を選べます．ここで `text` は本文全体です．`size text` が返す 5 は `u32` なので，次の `describe` は数を受け取る二つの節を使います．5 は 0 に一致せず，残りを引き受ける `_` で `some bytes` に決まります．

同じ名前をもう一度呼んでも，本文の長さを何度も測ることはありません．数の節はどちらも直接ラベルを返します．2 番目の呼び出しを `print (describe 5) 0` に変えると，長さだけが届いた場合を試せます．出力の 2 行目を比べてください．

## 1 バイトだけを特別扱いする {#functions-singular}

一覧で短い本文を見つけやすくするため，数の 0 の節と `_` の節の間に `| (1 : u32) : bytes -> "one byte\n"` を足します．二つの引数を `"X"` と `1` にすると，どちらの行にも `one byte` が出ます．文言の変更は一か所で済みました．

この設計では，長さが等しい本文は全部同じ扱いです．たとえば空白一つの本文も `"X"` と同じ表示になります．空白だけの本文を空と見なすには，内容を調べられる段階で判定する必要があります．長さしか分からない一覧では，その判定を保留する手もあります．

## 練習問題　数字のゼロを受信する {#functions-zero-text}

追加した節を残し，`describe` に順に `"0"` と `0` を渡します．各行のラベルは何でしょうか．さらに数の `_` の節を消すと，この 2 件だけなら検査を通るでしょうか．

答えは `one byte` と `zero` です．引用符の中の数字は 1 バイトの本文です．数の 0 は長さそのものです．`_` を消すと [E53](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/clauses/README.md#diagnostics-and-negative-replay) になります．たとえば長さ 2 に一致する節がありません．検査ではその型で受け取れる値をすべて扱う必要があります．

[次の章](/ja/learn/guards/)では ガードを順に調べて，先頭のバイトに対応する記号を選びます．

## 参照資料 {#section-4}

:::sources
[Lyren · Output](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/30-execution.md#output) ·
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
