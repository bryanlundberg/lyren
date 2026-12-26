# Coda の中間表現

5 から 1 までの数を順に足すループを追います．Coda では，ループを 1 周するたびに，次の周回へどの値を渡すのかがコードに表れます．

## モジュールを外側から読む {#module}

Coda は，コンパイラが検証器やインタプリタ，コード生成器に渡せる中間表現（IR）です．手で書くこともできます．次の例は，Coda の JSON 形式である [Wire v1](https://github.com/ubugeeei-prod/lyren/blob/main/coda/graph/README.md) で書いた [sum.json](https://github.com/ubugeeei-prod/lyren/blob/main/coda/examples/sum.json) の全文です．

```text
{"version":1,"exports":["sum"],"functions":[
  {"name":"sum","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["const","i32",0]],"end":["jump",[1,0,1]]},
    {"args":["i32","i32"],"body":[],"end":["switch",2,[[0,2]],[3]]},
    {"args":[],"body":[],"end":["return",3]},
    {"args":[],"body":[["add",3,2],["const","i32",-1],["add",2,5]],"end":["jump",[1,6,4]]}
  ]}
]}
```

まず `exports` を見ると，外から呼び出せる関数の名前が `sum` だと分かります．`results` にある戻り値は 32 ビットの整数 1 つです．関数の引数は，先頭のブロック 0 の `args` にあります．こちらも 32 ビットの整数 1 つです．各ブロックは `body` の命令を順に実行し，最後に `end` を実行します．`body` が空でも `end` は実行します．

## 値に番号を振る {#values}

ブロックの入力と命令の結果に，先頭から 0，1 と番号を振ってみましょう．同じ関数の中ではブロックが変わっても続きから数えます．ブロック 0 では，値 0 が関数の引数，値 1 が定数のゼロです．引数に 5 を渡すと，値 0 の中身は 5，値 1 の中身は 0 になります．

遷移先を表す `[1,0,1]` を 2 つに分けて読みます．先頭の 1 は行き先のブロック番号です．続く 0 と 1 は渡す値の番号です．ブロック 1 はこの 2 つを自身の入力である値 2 と値 3 として受け取ります．順に，これから足す数と，ここまでの合計です．

次の `["switch",2,[[0,2]],[3]]` には 3 種類の数字が出てきます．まず値 2 の中身を調べます．それが定数の 0 と等しければブロック 2 へ，それ以外ならブロック 3 へ進みます．どちらのブロックにも引数は渡しません．

## ループの先頭に戻る {#loop}

これから足す数は 5 なので，ブロック 3 に進みます．最初の加算で，合計に 5 を足した結果の 5 が値 4 になります．値 5 は定数の -1 です．最後の加算で 5 に -1 を足すと，値 6 は 4 になります．`[1,6,4]` は，次に足す数と新しい合計をこの順でブロック 1 に渡します．

最初の 1 周では，次に足す数も合計を格納する値の番号も，たまたま 4 です．番号と中身を混同しないように，ブロック 1 に着くたびに入力の中身を 2 つずつ書き出します．

```text
(5, 0) -> (4, 5) -> (3, 9) -> (2, 12) -> (1, 14) -> (0, 15)
```

最後の分岐でブロック 2 に進みます．`["return",3]` が読むのは，直前にブロック 1 が受け取った合計です．ブロック 2 に至る経路は必ずブロック 1 を通るので，ここから値 3 を参照できます．この関係を，ブロック 1 がブロック 2 を支配するといいます．

## ループを検証して実行する {#run}

Linux x86-64 でツールチェーンをブートストラップしたら，リポジトリのルートで Bash から実行します．Apple シリコン搭載の Mac でリンクする手順も [Coda の導入ガイド](https://github.com/ubugeeei-prod/lyren/blob/main/coda/README.md)にあります．

```text
lyr=$(cat .work/boot-path)
"$lyr" build //coda/graph:verify --profile release
"$lyr" build //coda/graph:evaluate --profile release
P=.work/release/coda+graph
"$P/verify" < coda/examples/sum.json
{ echo '29 sum 5'; cat coda/examples/sum.json; } | "$P/evaluate"
```

検証に成功すると `verify` は何も表示しません．`evaluate` は最初の行から実行ステップの上限を表す燃料，公開関数名，引数を読み，続いてモジュールを読みます．結果は `return 15` です．29 だけを 28 に変えると `inconclusive fuel` になります．

命令とブロックの終端をそれぞれ 1 ステップと数えます．入口の定数とジャンプで 2 ステップです．ループ 1 周につき分岐，命令 3 つ，戻るジャンプで 5 ステップかかります．これを 5 周して，最後の分岐とリターンにあと 2 ステップ必要です．28 ステップ目で合計はすでに 15 ですが，まだ値を返せません．燃料が切れた時点では実行結果は未確定です．

## 参照できない値を見つける {#visibility}

最後の足し算の結果を直接返そうと，`["return",3]` を `["return",4]` に変えたとします．引数が 0 の場合を紙の上で追ってみましょう．ブロック 0 から 1 を経てすぐ 2 に着くので，ブロック 3 で値 4 を計算する機会がありません．

[検証器のテスト](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/cases.txt)の `loop_value` がこの変更を試しています．診断は `G1@sum.2.0` です．値 4 の定義は参照箇所より後ろにあり，定義するブロックも参照箇所を支配していません．末尾の `2.0` はブロック 2 の命令 0，つまり本体が空のブロックの終端を指します．ブロック 1 の入力を経由すれば，初回から合計を参照できます．

整形しただけで `P4` が出たら，フィールドの順序を確かめます．Wire v1 では `args`，`body`，`end` の順に並べます．JSON のキーを自動で並べ替えると，読み込みに失敗することがあります．

## 課題　2 つの入力を入れ替える {#swap}

[moves.json](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/modules/moves.json) の `swap` は，残りの回数と，1 と 2 の組を持ってループに入ります．値 4 と値 5 がこの組で，値 7 は回数を 1 減らした結果です．次のジャンプを読んで，1 周後と 2 周後に返す組を予想してください．

```text
["jump",[1,7,5,4]]
```

[ループの実行](#run)で用意したツールで両方の予想を確かめます．

```text
M=tests/compiler/coda/graph/modules/moves.json
{ echo '100 swap 1'; cat "$M"; } | "$P/evaluate"
{ echo '100 swap 2'; cat "$M"; } | "$P/evaluate"
```

## 解答　先に両方の値を読む {#solution}

[実行規則](https://github.com/ubugeeei-prod/lyren/blob/main/coda/.x/spec/semantics.md)では，行き先の入力に値を割り当てる前に，渡す引数をすべて読み取ります．最初に戻るときは元の 2 と 1 を取り出し，次に戻るときはもう一度順序を逆にします．[インタプリタのテスト](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/coda/graph/runs.txt)の期待値は順に `return 2 1` と `return 1 2` です．

紙の上で両方とも 2 になったら，値 4 を読む前に上書きしています．コンパイラがレジスタ間で値を移すときにも，同じ誤りに注意が必要です．次の [Coda の最適化](/ja/learn/coda-passes/)では，引数を渡す分岐の向きが変わる例を追います．
