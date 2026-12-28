# Coda の最適化

Coda の最適化パスを 2 つ取り上げます．1 つ目はゼロとの比較を消して分岐に任せるパスです．書き換えの前後で，分岐の両側の結果が変わらないことを確かめます．

## 元の分岐を読む {#branch}

最適化パスはモジュールを調べ，その一部を書き換えます．まず [turned.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/turned.json) の `is_zero` を読みます．分岐に並ぶ数字の読み方は [Coda の中間表現](/ja/learn/coda/)のループで確認できます．次が入口のブロックです．

```text
{"args":["i32"],"body":[["const","i32",0],["eq",0,1]],"end":["switch",2,[[0,1,0]],[2]]}
```

引数を x と呼びます．値 1 は定数のゼロで，値 2 は x がゼロと等しいかを調べた結果です．x が 9 なら比較の結果は 0 です．条件 `[0,1,0]` に一致するのでブロック 1 に x を渡し，そこで 2 倍して 18 を返します．x が 0 なら比較の結果は 1 です．どの条件にも一致しないときの行き先はブロック 2 で，7 を返します．

ここで見間違えやすいのが，分岐条件の先頭の 0 です．ゼロと照らし合わせるのは `eq` の結果です．つまり，この条件に一致するのは比較が偽のときです．

## 比較を分岐に任せる {#fold}

`fold` は，この判定を[短く書ける形](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/shorter.md)だと見抜きます．分岐の行き先を入れ替えれば，`switch` で直接 x を調べられます．比較の結果を使う命令がなくなるので，次の `dead` で比較と定数のゼロを両方とも消せます．[turned_less.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/turned_less.json) で書き換え後の入口を探してみましょう．

```text
{"args":["i32"],"body":[],"end":["switch",0,[[0,2]],[1,0]]}
```

今度はゼロなら直接ブロック 2 へ進みます．それ以外は `[1,0]` を通り，元と同じくブロック 1 に x を渡します．もし `switch` が調べる値だけを変えて行き先を入れ替え忘れると，入力 9 で 7，入力 0 で 0 を返してしまいます．この誤った書き換えでも，行き先ごとに引数の個数と型は合っています．

## 変更の記録とモジュールを取り出す {#report}

Linux x86-64 でツールチェーンをブートストラップしたら，リポジトリのルートで Bash から実行します．Apple シリコン搭載の Mac では [ツールの準備手順](https://github.com/ubugeeei-prod/lyren/blob/main/coda/README.md)も参照してください．パスの順序は [passes.txt](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/passes.txt) の `turned` と `turned_counted` に合わせます．

```text
lyr=$(cat .work/boot-path)
"$lyr" build //coda/graph:optimize --profile release
"$lyr" build //coda/graph:evaluate --profile release
P=.work/release/coda+graph
M=tests/compiler/coda/graph/modules
{ echo 'report fold dead fold dead'; cat "$M/turned.json"; } | "$P/optimize"
{ echo 'write fold dead fold dead'; cat "$M/turned.json"; } | "$P/optimize"
```

`report` の出力から `fold is_zero 1` と `dead is_zero 2` を探します．分岐が 1 つ変わり，値が 2 つ消えました．最終行の `cells 457 407` は，処理の前後でモジュール全体が占める領域を 2 バイト単位のセルで数えたものです．これでグラフの大きさの変化が分かります．実行速度を知るには別途計測が必要です．

`write` で始めるとモジュールが出力されます．[最適化器](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/optimize_main.lyr)は書き換えた関数を検証し，検証に失敗した場合は元の関数を残します．予想した変更が見当たらなければ，まず記録に `refused` が出ていないか確かめましょう．

## 分岐の両側で比べる {#compare}

同じシェルで，元のモジュールと `write` の出力を順にインタプリタに渡します．どちらも JSON の前に実行条件を 1 行置きます．ここで `report` を使うと，モジュールを読むはずの場所に変更の一覧が届いてしまいます．

```text
{ echo '200 is_zero 9'; cat "$M/turned.json"; } | "$P/evaluate"
{
  echo '200 is_zero 9'
  { echo 'write fold dead fold dead'; cat "$M/turned.json"; } | "$P/optimize"
} | "$P/evaluate"
```

どちらも `return 18` になります．両方の 9 を 0 に変えると，[runs.txt](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/runs.txt) にあるとおり `return 7` です．この 2 例で行き先の取り違えを検出できます．すべての入力で成り立つ理由を考えるには，入力をゼロとそれ以外に分けます．どちらの組でも，書き換えの前後で同じブロックに同じ引数が届きます．

## 比較の結果を使う別の箇所を探す {#uses}

同じ 2 ファイルで `one_if_zero` を見比べます．書き換え後の終端は `["switch",0,[[0,2,2]],[1]]` です．`[0,2,2]` の最初の 2 は行き先のブロック番号，次の 2 はそこに渡す比較結果の番号です．ブロック 2 は受け取った値をそのまま返します．x がゼロなら呼び出し側が受け取るのは 1 です．

行き先を選ぶのに比較結果はもう要りませんが，戻り値を作るために使っています．記録に `fold one_if_zero 1` があっても，対応する `dead` の行がないのはこのためです．同じパスをもう一度実行しても，この使い道は残ります．

## メモリに書いた 1 バイトを追う {#loads}

[loads.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/loads.json) と [loads_after.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/loads_after.json) を開きます．`forward_byte` は指定されたアドレスに 65 を書き込み，そこから 2 回読みます．途中の `write` は出力に 1 バイトを送り，メモリの内容は変えません．そこで [loads パス](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/loads.lyr)は，どちらの読み込みにも 65 を再利用できます．アドレス 0 なら `A` を出力して 130 を返します．

次は `trunc_byte` です．`store8` に渡す値は 300 ですが，メモリに残るのは下位 1 バイトです．最初に読み出す値は 300 から 256 を引いた 44 です．300 をそのまま 2 回使うと答えが 600 になってしまいます．そこで最初の読み込みを残し，その結果を `["add",2,2]` で 2 回使って 88 を得ます．

```text
{ echo 'report loads'; cat "$M/loads.json"; } | "$P/optimize"
```

`loads forward_byte 2` と `loads trunc_byte 1` を探してみましょう．このパスは 1 つのブロックの中で，アドレスとアクセス幅が一致する操作を追います．そのブロックからしか入れないブロックには，記録した情報を引き継ぎます．関数を呼び出すとメモリの内容が変わり得るので，それまでに記録した情報を破棄します．

## 課題　結果を使わない読み込みを消せるか {#exercise}

同じモジュールには 1 ページ分，つまり 65,536 バイトのメモリがあります．`unused_oob` は引数のアドレスから 4 バイト読み，定数の 7 を返します．`dead` でこの読み込みを消しても安全でしょうか．アドレス 0 と 65536 で試し，さらに 4 バイトを読み切れる最後の開始位置を求めてください．

```text
{"args":["i32"],"body":[["load32",0],["const","i32",7]],"end":["return",2]}
```

## 解答　トラップする経路を残す {#solution}

アドレス 0 なら `return 7` です．65536 では最初の 1 バイトからページの外に出るので `trap` になります．読み込みを消すと，この呼び出しまで 7 を返してしまいます．[メモリ操作のテスト](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/actions.txt)で両方の結果を確認できます．

最後に使える開始位置は 65532 です．そこから 65535 までの 4 バイトを読みます．開始位置を 1 バイトでも後ろにずらすと，4 バイト目がページの外に出ます．[実行規則](https://github.com/ubugeeei-prod/lyren/blob/main/coda/.x/spec/semantics.md)によれば，結果をどこからも参照しない命令でも実行を止めることがあります．命令を消せるかどうかは，結果を使う箇所の数だけでは決まりません．
