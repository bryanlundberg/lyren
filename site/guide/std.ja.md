# std を使う

`Hé` を 6 桁の 16 進数で表し，元の文字列に戻してみます．次に，同じモジュール名を使って圧縮データを読み出す S0 の例を追います．

## 呼び出し元の方言を確かめる {#dialect}

[read.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/read.lyr) と [packed.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/examples/packed.lyr) を開いてください．どちらにも `let env.std.encoding.hex` とあります．`hex.encode` の引数を調べるには，どのファイルを読めばよいでしょうか．

手がかりは呼び出し元の置き場所です．[tests/next の設定](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/.config.lyr) は方言に `full` を指定しています．[full の hex](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/encoding/hex.lyr) では英字の大小を選んでからバイト列を渡します．一方，`lyren/std/examples` の例は S0 で書かれています．[S0 の hex](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/encoding/hex.lyr) に渡すのはバイト列だけで，英字は小文字で出力されます．

まずはファイルを元の場所で実行しましょう．方言を明示しないと，[ドライバー](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md) はファイルのあるディレクトリから親へと設定を探します．S0 の例をそのままワークスペースの外にコピーすると，移動先では `full` として扱われることがあります．

## 文字列を往復させる {#run}

[ツールチェーンをビルド](/ja/learn/boot/)したら，リポジトリのルートで Bash を使います．最初の行で，ビルド時に記録されたドライバーのパスを読み込みます．

```text
lyr=$(cat .work/boot-path)
"$lyr" exec tests/next/encoding/hex/read.lyr
```

先頭の 4 行を[実行記録](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/transcript.txt)と比べてみましょう．評価器でもネイティブ実行でも同じ 4 行が出力されます．

```text
48c3a9
Hé
[48c3a] ends within a byte at offset 5
[48 c3 a9] has no hexadecimal digit at offset 2
```

記録にはこの後に `value ()` と終了状態の 0 が続きます．末尾の 2 行はプログラム自身が出したメッセージです．どちらの失敗も処理できたので，プログラムは正常に終了しました．

## 1 バイトずつ出力を追う {#bytes}

`full` の例から，処理の入り口を抜き出します．ここで呼ぶ `read` の定義は次の節で見ていきます．

```lyren
let env.core.effect.(log)
let env.core.text.(str)
let env.std.encoding.hex

let main :=
  | () -> (
    log (hex.encode hex.lower (str.bytes "Hé"));
    log (read "48C3a9");
    log (read "48c3a");
    log (read "48 c3 a9")
  )
```

最初の呼び出しを内側から読みます．`str.bytes` で文字列の UTF-8 バイト列を借ります．16 進数で書くと `H` は `48`，`é` は `c3 a9` です．1 バイトにつき 2 桁を使います．ここでは区切りが分かるように空白を入れましたが，出力では 6 桁が続きます．

`hex.lower` を `hex.upper` に変えたときの出力を予想してください．最初の行は `48C3A9` になります．次の行の `read` にはもともと大文字と小文字が混ざった入力を渡しています．どちらの書き方でも元の文字列に戻ります．

## 失敗をメッセージに変える {#failure}

```lyren
let env.core.effect.(attempt)
let env.core.mem.(alloc)
let env.core.result.(err, ok)
let env.core.text.(str, string)
let env.std.encoding.hex

let read : str -> string / alloc :=
  | digits ->
    let text := with attempt hex.problem
      hex.text digits
    match text with
      | ok found -> found
      | err why  -> "[${digits}] ${hex.message why}"
```

`hex.text` の型には `alloc` と `fail problem` が並んでいます．`with attempt hex.problem` で失敗を受け止めると，`match` で `ok` と `err` に分けて扱えます．両方の分岐で文字列を返すので，`read` の型に残るエフェクトは `alloc` だけです．

入力の先頭を 0 として数えます．`48c3a` の最後の `a` は位置 4 にあり，対になる桁が位置 5 に必要です．`48 c3 a9` では次の桁が来るはずの位置 2 に空白があります．[テスト](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/cases.lyr)には `0x66` も登場します．先頭の 0 は読めますが，位置 1 の `x` で止まります．

## 型の取り違えを再現する {#check}

同じシェルで，わざと型を間違えた [text.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/text.lyr) を検査します．

```text
"$lyr" check tests/next/encoding/hex/text.lyr
```

診断は N30，終了状態は 1 です．この例では引数 `text : str` をそのまま `hex.encode hex.lower` に渡しています．式を `hex.encode hex.lower (str.bytes text)` とすれば，必要なバイト列を渡せます．実行前の検査で見つかる間違いなので，文字列の中身をいくら変えても診断は消えません．

## S0 で圧縮された応答を読む {#binary}

もう一つの例は応答のデータを自分で持っています．標準入力には `/dev/null` を指定し，すぐに入力の終わりが届くようにします．

```text
"$lyr" exec lyren/std/examples/packed.lyr < /dev/null
```

[S0 の例](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/examples/packed.lyr)では，16 進数を記した 2 つの文字列を `copy.concat` でつなぎます．次の束縛で圧縮されたバイト列を取り出します．

```lyren
let env.std.encoding.hex

let packed := match hex.decode digits with
  | hex.means data -> data
  | hex.wrong _    -> ""
```

先頭の 10 バイトと残りをそれぞれ HTTP のチャンクにして，組み立てた応答を読みます．圧縮を解くと初めて `Tea is served from two to four. Tea is served.` という文が現れます．[実行記録](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/examples/transcript.txt)の `packed.lyr` の行と見比べてください．

この例は入力が決まっているので，失敗したら空のバイト列で代用しています．利用者から入力を受け取るなら，`hex.wrong at` の位置を残しましょう．[S0 のテスト](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/encoding/spec.lyr)を見ると，空文字列を正しく読み取った場合にも 0 バイトの結果が得られます．

## 練習問題　途中まで読めたバイト列 {#exercise}

`full` に戻ります．ベクターにはすでに 1 バイト `0a` が入っています．もう 1 バイト入る余裕があるところへ，`hex.into` で `0b0` を追記します．失敗の位置はいくつでしょうか．その後で `hex.encode hex.lower (vec.view xs)` を呼ぶと何が得られますか．

## 解答　読み終えた組を数える {#solution}

最初の 2 桁で `0b` が加わります．最後の 0 と対になる桁が必要なのは，今回の入力の位置 3 です．ベクターには 2 バイトが残り，出力は `0a0b` になります．入力を直して先頭から同じベクターに追記すると，空きがあれば `0b` が重複します．

[cases.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/encoding/hex/cases.lyr) の `vecs` を読むか，`"$lyr" exec tests/next/encoding/hex/cases.lyr` で確かめてください．[読み取りの仕様](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/encoding.md)には失敗後に残る変更が書かれています．全体を読めたときだけ結果を使いたい場合は，新しいベクターに読み込んで成功時にだけ採用します．

次の [CSV と表の整形](/ja/learn/std-data/) では S0 で行全体を扱います．ほかの `full` のモジュールは[標準ライブラリ案内](/ja/learn/library/)から探せます．
