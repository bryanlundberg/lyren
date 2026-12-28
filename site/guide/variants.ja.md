# 硬貨と財布を表現する

財布に金貨を 1 枚，銀貨を 3 枚入れます．Lyren のフル方言で硬貨の種類に名前を付け，それぞれの金額を 1 か所にまとめて，値段の付け忘れを検査できるようにしましょう．最後には，財布の中身を説明する文と，次の計算に使える数値の両方が手に入ります．

## 3 種類の硬貨に名前を付ける {#coin}

[steps.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/steps.lyr) を開き，最初の宣言を手元の練習用ファイルに写します．まずは硬貨を 1 枚だけ取り出してみましょう．金額を調べてくれる人に渡せる硬貨には，どんな種類があるでしょうか．

```lyren
let coin := (
  | copper
  | silver
  | gold
)
```

丸括弧の中に，直和型の選択肢を並べています．縦棒の後ろにある名前をそれぞれコンストラクタと呼びます．この例では，どの名前もそれだけで `coin` 型の値になります．銀貨を渡すときは `silver` と書けば十分です．銀貨が 3 枚あるという情報は，後で金額を計算するときに使います．

## 硬貨ごとの金額を決める {#worth}

`main` の下にある `worth` の宣言を探してください．各行の矢印の右側を隠して，そこに入る数を考えます．銀貨 1 枚で銅貨 20 枚，金貨 1 枚で銀貨 20 枚と交換できるとします．すべての金額を銅貨に換算しましょう．

```lyren
let env.core.num.(u32)

let worth : coin -> u32 :=
  | copper -> 1
  | silver -> 20
  | gold   -> 400
```

型は左から順に読みます．`coin` を受け取り，符号なし 32 ビット整数の `u32` を返す関数です．`worth gold` と呼ぶと，引数の `gold` に一致する最後の節が選ばれます．銅貨 20 枚分が 20 組あるので答えは 400 です．型の宣言で `gold` が何番目に並んでいるかは金額に影響しません．

## 財布の合計を表示する {#total}

ここまでに写した 2 つの宣言の間に，プログラムの入り口を入れます．字下げした行を上から順に読み，最初の計算の行でいったん止めて，銀貨の分だけ先に計算してみましょう．

```lyren
let env.core.effect.(log)

let main :=
  | () ->
    let total := worth gold + worth silver * 3
    log "a purse of ${total}"
    log (spoken total)
    total
```

`main` の節は `()` を受け取ります．その中の `let` で，右辺を計算した値に `total` という名前を付けます．掛け算が先なので，3 倍するのは銀貨の金額です．銀貨の分が 60 で，金貨の分を足すと 460 になります．金貨と銀貨の金額の和を括弧で囲むと，どちらも 3 枚ずつ数えてしまい，合計は 1260 になります．

最初の `log` は文字列の `${total}` の位置に金額を埋め込んで表示します．次の `log` には `spoken` が返す文字列を渡します．すでに金額を表示しましたが，最後の `total` も残しておきましょう．この行で，呼び出し元に財布の金額を数値として返します．

## 金額に応じて言葉を選ぶ {#spoken}

表示の 2 行目を決める関数を末尾に書き足せば完成です．財布全体の計算に戻る前に，引数として 0，1，20 を順に渡し，どの節が選ばれるかを確かめましょう．

```lyren
let env.core.num.(u32)
let env.core.text.(string)

let spoken : u32 -> string :=
  | 0 -> "nothing"
  | 1 -> "one"
  | _ -> "many"
```

最初の 2 つの節では数値がぴったり一致するかを調べます．残りはすべてワイルドカード `_` が受け取るので，答えは順に `nothing`，`one`，`many` です．銀貨なら 1 枚でも `many` になります．関数に届くのは銅貨に換算した金額です．財布に何枚入れたかという情報はここまで届きません．

## 出力を 3 行とも確かめる {#receipt}

手元のツールチェーンを準備したら，リポジトリのルートで `lyr exec lyren/compiler/examples/next/steps.lyr` を実行します．[実行記録](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L1-L5)と手計算を比べましょう．プログラムが表示するのは `a purse of 460` と `many` の 2 行です．その後に評価器が `main` の戻り値を `value 460` と表示します．

金額が合っていて言葉だけが違うときは，`spoken 460` の呼び出しだけを追います．最初の金額から違うときは，`worth` を呼ぶ 2 か所に戻ります．表示する言葉を変えても，そこまでの計算結果は変わりません．

## 練習　値段の付け忘れを直す {#coverage}

[節が足りない例](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/steps.lyr)でも，硬貨の種類は 3 つあります．`lyr check lyren/compiler/examples/next/reject/steps.lyr` を実行する前に，結果を予想してください．`worth gold` の値は 0 になるでしょうか．

[診断の記録](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L6-L10)を見ると，検査の段階で N30 が出ています．矢印が指すのは `worth` の節の先頭で，どの節にも一致しない値として `gold` が挙がっています．銀貨の節の後に `| gold   -> 400` を戻しましょう．種類を一つずつ名前で書いておくと，後で 4 種類目を追加したときにも，その金額を決め忘れたことに気付けます．

## 練習　硬貨の枚数と金額を区別する {#change}

手元のファイルで `total` の右辺を `worth silver` に変え，次に `worth copper * 20` に変えます．それぞれの出力を 3 行とも予想しましょう．表示を見て，どちらの財布に多くの硬貨が入っているか分かるでしょうか．

どちらも `a purse of 20`，`many`，`value 20` になります．合計にした時点で，`spoken` には 2 つの財布の違いが分からなくなります．枚数を言葉で表すには，枚数も別に数えておきます．最後に `worth copper` だけにしてみてください．今度は言葉が `one` に変わり，戻り値も 1 になります．
