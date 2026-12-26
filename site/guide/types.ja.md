# 依存型と証明

依存型を使うと，値に応じて型を変えられます．ここでは，ある数が条件を満たすことやベクトルの長さが計算どおりになることを型で表し，専用の型検査器で確かめます．

## 数とその証明を組にする {#section-1}

```lyren
let own_double : (n : nat, 2 * n = n) := (0, refl)
 // ^?
```

組の最初の要素は自然数 `n` です．2 番目の要素には，選んだ `n` に応じた証明が必要です．`n` が 0 なら，証明するのは `2 * 0 = 0` です．両辺を計算するとどちらも 0 になるので，等しさの反射律 `refl` で証明できます．

`(1, refl)` ならどうでしょうか．`1` は確かに自然数ですが，今度は `2 = 1` を証明しなければなりません．`refl` では証明できないので，組全体が型エラーになります．S0 の比較式 `2 = 1` は真偽値 `false` を返しますが，ここでの `2 = 1` は証明すべき命題を表しています．

## 結果の型に長さを書く {#section-2}

```lyren
let pair : vec u32 2 := cons (7, cons (8, nil))
let one  : vec u32 1 := cons (9, nil)
let six  : vec u32 6 := doubled pair one
 // ^?
```

`numbers.lyr` で定義した `doubled` は，2 つのベクトルを引数の順で連結したものと，順序を入れ替えて連結したものをつなぎます．この例では要素が `7, 8, 9, 9, 7, 8` の順に並びます．長さは `2 * (n + m)` で，入力の長さが 2 と 1 なら 6 です．`six` の型を `vec u32 5` と書くと，実際の長さと一致せず型エラーになります．

## 実行せずに確かめる {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" check --dependent lyren/compiler/examples/dependent/logic.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/numbers.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/reject/logic.lyr
```

ツールチェーンをビルドしたら，リポジトリのルートで実行してください．最初の 2 つのコマンドは何も表示せずに正常終了します．最後のコマンドでは，`n` に 1 を選んだ証明が型エラーになります．`--dependent` で使う依存型検査器は，`full` モードの型検査器やブラウザの S0 コンパイラとは別のツールです．

## 型の中の式を計算する {#reduce}

`doubled pair one` では片方の連結の長さが `2 + 1`，反対向きが `1 + 2` です．二つを合わせると 6 になります．順序を逆にしても長さは 6 ですが，先頭に来る要素は 7 から 9 に変わります．

次に `doubled pair pair` の結果型を予想してみましょう．`2 * (2 + 2)` を計算すると `vec u32 8` です．長さの証明だけでは要素の順番までは保証されないことも確認できます．

## 数を選ぶのは誰か {#witness}

[最初の組](#section-1)と，[logic.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/logic.lyr) の `below` を比べましょう．`own_double` では組を作る人が数を選び，その数について証明を添えます．条件を満たす数が一つ見つかれば組は完成します．1 を選ぶと失敗するのは，この選択が証明の内容を決めるからです．

`below` では呼び出す人が `n` を選びます．どの自然数を渡されても `n < n + 1` が成り立つと約束する関数です．0 なら `0 < 1`，4 なら `4 < 5` を証明することになります．この二つは具体例です．関数を定義する時点では `n` がいくつか分からないまま証明する必要があります．

`2 * n = n` についても同じ約束ができるでしょうか．呼び出す人が 1 を渡すと，`2 = 1` の証明が必要になります．[検査に通らない例](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/reject/logic.lyr)がそのまま反例になります．

## 要素が一つ足りない場所を探す {#count-cons}

[ベクトルの例](#section-2)の `pair` を内側から読みます．空のベクトル `nil` の長さは 0 です．内側の `cons` が先頭に 8 を置いて長さは 1，外側の `cons` がさらに先頭に 7 を置いて長さは 2 になります．要素の値 7 や 8 は長さの計算には登場しません．

外側の `cons` を取り除いて `cons (8, nil)` だけを残したとします．最初に長さが合わなくなるのは，長さ 2 と宣言した `pair` です．`six` の型だけを変えても直りません．入力を短くするのが目的なら，`pair` の長さも 1 に直します．これで入力はどちらも長さ 1 なので，`doubled` の結果は `8, 9, 9, 8` の順に並ぶ 4 要素です．

## 入力を決める前に長さを確かめる {#symbolic-length}

[doubled の定義](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/numbers.lyr)を開きます．`xs` の長さを `m`，`ys` の長さを `n` とします．`append` は二つの長さを足すので，外側の呼び出しで得る長さは `(m + n) + (n + m)` です．文字を数えると `m` も `n` も 2 回ずつ現れ，`2 * (n + m)` と一致します．検査器は長さが未知の段階で[和と積を同じ形に整理](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/numbers.md#normal-form)できます．

誤って `2 * m + n` と書いた場合を考えます．二つ目のベクトルが空だと，どちらの式も `2 * m` になり，間違いが隠れます．[元の入力](#reduce)で `m` に 2，`n` に 1 を入れると，誤った式では 5 です．二つの連結結果にそれぞれ現れる 9 を，片方でしか数えていません．

## 参照資料 {#section-4}

:::sources
[Logic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/logic.lyr) ·
[Numbers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/numbers.lyr) ·
[Dependent checker](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/README.md)
:::
