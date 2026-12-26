# エフェクトとハンドラ

関数は，計算の途中で必要になった値を呼び出し側に要求できます．Lyren の `full` モードでは，どんな要求を出すかを関数の型に書き，ハンドラでその要求に応えます．

## 関数の型からエフェクトを読み取る {#section-1}

```lyren
let rate : () -> u32 / rate

let total : u32 -> u32 / rate :=
 // ^?
  | net -> net + div (net * rate ()) 100
```

`total` は税抜きの金額を受け取り，税込みの金額を返します．型の末尾にある `/ rate` は，計算の途中で税率を要求する可能性を表します．実際に税率を要求しているのが `rate ()` です．

## ハンドラで応答する {#section-2}

```lyren
let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
 // ^?
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

`with (taxed 10) (total 200)` を評価すると，税率の要求をハンドラの最初の節が受け取ります．`k` は要求を出した後に残っている計算で，「継続」と呼びます．`k 10` で税率として 10 を渡して計算を再開すると，結果は 220 になります．税率を 19 に変えれば 238 です．最後の節は計算結果をそのまま返します．

引数の型には `(rate, e)` があり，戻り値の型には `e` だけが残ります．これは，ハンドラが `rate` を処理し，それ以外のエフェクトを呼び出し側に引き継ぐことを表しています．

## ローカルで型を確かめる {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/effects.lyr
"$lyr" check lyren/compiler/examples/next/reject/effects.lyr
```

2 番目のサンプルでは `total` の型から `/ rate` が抜けているため，エラー N30 が出ます．現在の実装では，継続を保存して後から呼び出すことはできません．ブラウザの S0 はハンドラの構文に対応していません．

## 継続に渡す数を変える {#trace-rate}

価格を 200 に固定し，税率を 0，5，19 と変えます．`rate ()` でいったん計算が止まったところに，それぞれの数を代入してみましょう．残る計算は `200 + div (200 * 5) 100` のような形になります．結果は順に 200，210，238 です．

`k` に渡すのは税率です．合計の 210 を渡した場合，残りの計算でもう一度価格と組み合わされます．何を再開するのか迷ったら，要求の式を一か所だけ空欄にしてみてください．

## 二つの合計金額と main の戻り値を追う {#two-results}

[手元で実行した結果](#section-3)を見ると，合計金額は 220 と 238 なのに，最後の行は `value ()` です．まず一つ目のログの中を追いましょう．`rate ()` への答えは 10 です．掛け算の結果は 2000，税額は 20 なので，ハンドラの最後の節が受け取る値は 220 です．この数がメッセージの中に埋め込まれます．

二つ目の計算も税抜きの 200 から始まります．積は 3800 で，国名の後に 238 が表示されます．`main` が最後に行うのはこのメッセージの出力で，その戻り値が `()` です．試しに `main` の本体を `with (taxed 19) (total 200)` だけにすると，今度は 238 がそのまま戻り値になります．

税率を 5 にしたのに，最初の金額が 620 になったらどうでしょうか．税抜きの 200 を引くと 420 です．税額は税率の数値の 2 倍になるので，[継続](#trace-rate)に渡った数は 210 だと逆算できます．ここで渡す数を 5 に戻せば，残りの計算で税額の 10 が加わります．

## どの関数の型に税率の要求を書くか {#missing-rate}

[エラーになる例](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr)でも，呼び出し側にはすでに `with (taxed 10)` があります．それでも N30 が `total` の型を指すのはなぜでしょうか．

要求を出すところから外側へたどります．掛け算を終えるには `rate ()` の答えが必要です．`total` の中には，この要求に応える箇所がありません．型が `u32 -> u32` だけでは，別の場所から呼ぶ人にハンドラが必要だと伝わりません．そこで `total` の型に `/ rate` を戻します．[ハンドラ](#section-2)を通ったところで初めて，この要求を呼び出し側のエフェクトから外せます．

## 一品だけ税率を変える {#nearest-rate}

税抜き 200 の品を二つ買います．合計を求める式全体を `taxed 10` で囲み，二つ目の `total 200` だけをさらに `with (taxed 19)` で囲みます．二つ目の要求に応えるのはどちらでしょうか．

要求に応えられる[最も内側のハンドラ](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/tests/effects/handlers/requests.lyr)を探します．一品目は 220 です．二品目には内側のハンドラが 19 を返すので，足し合わせる金額は 238，合計は 458 です．二品目の税率を外側にもう一度尋ねることはありません．内側のハンドラを外すと，二度の要求にそれぞれ 10 が返り，合計は 440 になります．型に書いた一つの `rate` で，何度でも税率を要求できます．

## 参照資料 {#section-4}

:::sources
[effects.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/effects.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Handlers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/handlers.md)
:::
