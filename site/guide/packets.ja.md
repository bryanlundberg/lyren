# 短い入力を扱う

先頭の 2 バイトを比べ，値が大きい方を返します．入力が 2 バイトに満たない場合も，戻り値の型で表してみましょう．

:::hint 1 バイトしか届かなかったら？
改行を付けずに `A` だけを入力してみよう．2 バイト目がなくて `first_two` が `missing` を返すと，どの記号が出るかな．
:::

```lyren
let result := (
  | complete u32
  | missing
)

let main :=
  | () -> (
    let _ := match first_two () with
                // ^?
      | complete n -> write n
      | missing    -> write 63;
    write 10
  )

let first_two :=
  | () : result -> (
    let a := read 0;
    match a with
      | 4294967295 -> missing
      | _ -> (
        let b := read 0;
        match b with
          | 4294967295 -> missing
          | _          -> complete (larger a b)
      )
  )

let larger :=
  | (a b : u32) : u32 -> match a < b with
    | true  -> b
    | false -> a

```

:::play packets
Playground で開く
:::

## 実行する {#section-1}

標準入力に `AZ` を入れて実行します．`Z` が表示され，続いて改行されます．

## 失敗の可能性を型に表す {#section-2}

`result` 型の値は，数値を持つ `complete` と，入力の不足を表す `missing` の 2 通りです．入力が空なら，`first_two` は 2 バイト目を読まずに `missing` を返します．

`AZ` の各文字に対応する値は 65 と 90 です．`first_two` は大きい方を選んで `complete 90` を返します．`complete` と `missing` のそれぞれで何を出力するかは `main` が決めます．3 バイト目以降は読みません．

## 書き換えて試す {#section-3}

`A` だけを入力した場合と，`A` の後に改行を入れた場合を比べてみましょう．画面に見える文字はどちらも 1 つですが，入力は何バイトでしょうか．

:::answer 答えを確認する
`A` だけなら入力は 1 バイトです．2 回目の読み取りで入力の終わりに達し，`?` が出力されます．改行を入れると 2 バイト目は 10 です．65 と 10 を比べて 65 が選ばれるので，`A` が出力されます．最後に `result` に `empty` を追加し，入力が空の場合と 1 バイトの場合を区別してみましょう．
:::

## 出力から入力を推理する {#cases}

改行なしで `AZ`，`ZA`，`ZZ`，`AZ!` を順に試します．どれも `Z` を返します．最初の 2 バイトの大きい方を選ぶため，順番や後続の `!` は結果に影響しません．

次は `?` と `??` を比べます．最初の入力は `missing`，二つ目は `complete 63` です．ところが画面には同じ `?` が出ます．結果の型が保持していた情報が，表示するときに失われています．

## 何回目の読み取りで入力が尽きたか {#short-read}

入力を空にして，[2 回の読み取り](#section-2)を追います．最初の戻り値は `4294967295` です．外側の `match` が `missing` を選ぶので，`b` に値を束縛する節には入りません．一方，`A` だけなら最初の戻り値は 65 で，内側の `match` で入力の終わりを検出します．どちらも `main` では同じ節に入るため，ここから何回目で入力が尽きたかを知ることはできません．

先ほどの課題を仕上げましょう．`result` に `| empty` を加え，入力の終わりを表す節のうち，外側だけで `empty` を返します．`main` では `missing` の節の前に `| empty -> write 48` を置きます．空なら `0`，`A` だけなら `?`，`AA` なら `A` が出ます．空でも `A` でも `0` が出たら，内側の節を確認してください．

## 入力の終わりを数値として比べると何が起きるか {#sentinel}

内側の `match` を省いて，常に `complete (larger a b)` を返すとします．`AZ` では正しく動きます．ところが `A` だけだと `65 < 4294967295` が成り立つため，`larger` は入力の終わりを表す値を選びます．`write` は [255 を超える値を受け取ると停止します](/ja/learn/reading/#io)．

なぜ比較の段階で型エラーが出ないのでしょうか．どちらの数も `larger` が受け取る `u32` の範囲に収まります．元のコードで 2 回の `match` を通って `complete` に到達したときは，さらに両方とも実際に読み取った 1 バイトの値だとわかります．比較の前に内側の `match` を戻しておきましょう．

## コンマの欠落をどこで検出するか {#frame-end}

[フレームの解析例](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/frames.lyr)では，長さを表す十進数，コロン，本文，コンマの順に読みます．`2:AZ,` の先頭を位置 0 とすると，本文は位置 2 から始まり，コンマは位置 4 に来ます．`payload_at` で数える残り 3 バイトは，本文 2 バイトと区切り 1 バイトにぴったりです．`AZ` を出力し，位置 5 から処理を続けます．

コンマを消すと残りは 2 バイトです．本文の先頭の位置 2 で `frame past the input` と報告されます．今度はコンマを `!` に置き換えます．残りが 3 バイトあるので位置 4 を調べることができ，そこで `no comma` と報告されます．報告された位置の違いから，どちらの検査が先かを読み取れます．

## 仕上げの課題　欠損を見分ける {#project}

`first_two` と `larger` を変えずに，成功したときだけ先頭に `+` を出すようにします．まず `A`，`AZ`，`??` に対して期待する出力を書いてから編集してみましょう．

`complete n` の右辺を `(let _ := write 43; write n)` にします．順に `?`，`+Z`，`+?` が得られれば成功です．最後の改行は両方の節で共通なので `match` の外に残します．

次は[スライスと境界の証明](/ja/learn/native/)で，読み取る前に 2 バイトあることを確かめます．

## 参照資料 {#section-4}

:::sources
[S0 · Patterns](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[Frame parser](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/frames.lyr)
:::
