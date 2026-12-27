# バイト値を直す

0 から 9 までの数を，対応する数字の ASCII コードに変換します．`digit` の式をひとつ直しましょう．

:::hint 数字の並びはどこから始まる？
`n` に 0 を入れると，足し算の結果にどの部分が残るでしょうか．
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (digit 0 = 48);
    let b := point (digit 5 = 53);
    let c := point (digit 9 = 57);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let digit :=
  | (n : u32) : u32 -> 49 + n

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-byte
Playground で開く
:::

## 3 件のテストを実行する {#run}

標準入力は空のまま「実行」を押します．比較の結果が真になるたびに 1 点が入ります．3 点なら `P`（80），それ以外なら `F`（70）が表示されます．最初は `F` です．

## 数字の先頭の値を求める {#offset}

数字の `5` のバイト値は 53 です．53 から 5 を引いて，数字の並びの先頭の値を求めましょう．`9` のバイト値 57 から 9 を引いても同じ値になるでしょうか．

## 変換式を直す {#fix}

`main` のテストはそのままにして，`digit` の矢印の右側を書き換え，もう一度実行します．

:::answer 答えを確認する
`48 + n` に直します．結果は順に 48，53，57 となり，`P` が表示されます．元の式ではどの数字もバイト値が 1 ずつ大きくなっていました．
:::

## 参照資料 {#sources}

:::sources
[S0 · 第 7 版](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
