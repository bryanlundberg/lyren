# 英字を分類する

標準入力の最初の 1 行を ASCII で読み，大文字を `U`，小文字を `L`，それ以外の文字を `.` に置き換えます．

:::hint アンダースコアはどこに入る？
`_` のバイト値は 95 です．大文字の最後の `Z`（90）と小文字の最初の `a`（97）に挟まれています．
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> scan (read 0)

let scan :=
  | (b : u32) : u32 -> match b with
    | 4294967295 -> write 10
    | 10         -> write 10
    | _ -> (
      let _ := write (label b);
      scan (read 0)
    )

let label :=
  | (b : u32) : u32 -> match b with
    | _ when b < 65  -> 46
    | _ when b < 91  -> 85
    | _ when b < 97  -> 46
    | _ when b < 123 -> 76
    | _              -> 46

```

:::play ex-letter
Playground で開く
:::

## 実行する {#section-1}

標準入力を `Az9_B` にして実行すると，`UL..U` が表示され，続いて改行されます．2 つの点は `9` と `_` の位置にあります．

## ガードを上から順にたどる {#section-2}

`A` では `b < 65` が偽，`b < 91` が真になります．このため，`U` を表す 85 を返すのは 65 から 90 までの範囲です．次のガードで大文字と小文字の間にある記号を拾うので，記号が `L` に変わることはありません．

## 範囲の端を試す {#section-3}

入力を `@AZ[az{` に変えて，出力を予想しましょう．次に `b < 91` を `b < 90` に変えると，どの英字が点に変わるでしょうか．

:::answer 答えを確認する
元の出力は `.UU.LL.` と改行です．上限を下げると，`Z` が次の `b < 97` に当てはまるので，出力は `.U..LL.` と改行になります．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
