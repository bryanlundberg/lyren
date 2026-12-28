# 証明の付いた数

偶数だけを受け取りたい関数があるとします．関数の中で偶数かどうかを調べるなら，奇数だったときの処理も書かなければなりません．代わりに，偶数であることの証明を数と一緒に渡してもらうこともできます．証明は実行前に検査器が確かめるので，失敗したときの処理は要りません．

## プログラム全体 {#program}

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)
let env.core.universe.(type)

// A number, its half, and a proof that the two belong together.
let even : type 0 := (n : nat, (half : nat, n = 2 * half))

let six : even := (6, (3, refl))

// Twice a number is even. The function gives the proof along with the result.
let double : nat -> even :=
  | n -> (2 * n, (n, refl))

// One proof for every number.
let twice_is_sum : ∀ (n : nat) -> 2 * n = n + n :=
  | n -> refl
```

`number.lyr` という名前で保存して，検査します．

```sh
lyr check --dependent number.lyr
```

何も表示されなければ，すべての行が受理されています．

## 型を左から読む {#type}

`even` 型の値は 3 つの部分からできています．最初が数 `n`，次がその半分の `half`，最後が `n = 2 * half` の証明です．3 番目の型には，手前にある 2 つの値が出てきます．このように値によって決まる型を**依存型**と呼びます．

`six` では，検査器が 3 番目の型に 6 と 3 を当てはめて `6 = 2 * 3` を作ります．右辺を計算すると `6 = 6` です．`refl` は「ある値はそれ自身と等しい」ことの証明なので，ここにぴったり合います．

## 奇数を入れてみる {#odd}

`six` を次の行に置き換えて，`seven.lyr` という名前で保存します．

```lyren
let seven : even := (7, (3, refl))
```

```text
seven.lyr:8:29  error[E37] Argument type mismatch. Expected (7 = 6), found (7 = 7).
  | let seven : even := (7, (3, refl))
  |                             ^
  = help: Check the argument against the domain after substituting earlier inputs.
```

証明したかったのは `7 = 2 * 3` です．検査器は右辺を計算してから `7 = 6` と表示しています．一方，`refl` がここで証明できるのは `7 = 7` で，これは別の主張です．半分を 4 にすると，今度は `7 = 8` と表示されます．どの数を選んでもうまくいかないので，7 で始まる `even` 型の値は作れません．

## 証明も関数に作らせる {#double}

`double` は，どんな数を渡しても偶数を返します．半分にあたる数は入力そのものなので，3 番目の部分で証明するのは `2 * n = 2 * n` です．`n` がいくつかわからなくても両辺は同じ式ですから，`refl` で足ります．

`double` を呼んだ側は，数と一緒に証明を受け取ります．改めて偶数かどうかを調べる必要はありません．`twice_is_sum` も同じように，すべての数について成り立つことを約束しています．検査器は，値のわからない数の和や積も決まった順序に並べ直すので，`2 * n` と `n + n` は同じ式になります．`0 + 1 + … + n` の公式のような主張は並べ直すだけでは証明できず，帰納法を使います．

## 奇数の型を書く {#exercise}

奇数を表す型はどう書けばよいでしょうか．また，どんな `n` からも奇数を作る関数はどうなるでしょうか．

:::answer 答えを確認する
変わるのは，3 番目の部分の主張だけです．

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)
let env.core.universe.(type)

let odd : type 0 := (n : nat, (half : nat, n = 2 * half + 1))

let seven : odd := (7, (3, refl))

let next : nat -> odd :=
  | n -> (2 * n + 1, (n, refl))
```
:::

## 参照資料 {#sources}

:::sources
[number.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/site/guide/examples/proofs/number.lyr) ·
[依存型の検査器](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/README.md) ·
[数の比べ方](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/numbers.md)
:::
