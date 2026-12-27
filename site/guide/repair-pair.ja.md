# ペアを直す

長方形の寸法を `(幅, 高さ)` の順でペアにします．幅を選ぶ式を直しましょう．

:::hint 間違いに気づけないテストはどれ？
正方形の幅と高さを入れ替えたら，結果は変わるでしょうか．
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (width (3, 8) = 3);
    let b := point (width (8, 3) = 8);
    let c := point (width (6, 6) = 6);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let width : (u32, u32) -> u32 :=
  | (w, h) -> h

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-pair
Playground で開く
:::

## 長方形のテストを実行する {#run}

標準入力を空にして実行すると `F` が表示されます．正方形で 1 点取れますが，ほかの 2 件は両方とも失敗します．

## ペアの位置を追う {#positions}

`width (3, 8)` では，先頭の 3 が `w` に，次の 8 が `h` に入ります．続いて `width (8, 3)` を追いましょう．どちらの場合も期待する値が入るのはどの名前でしょうか．

## 幅を選ぶ {#fix}

`main` のペアはそのままにして，`width` が返す式だけを書き換え，もう一度実行します．

:::answer 答えを確認する
`w` に直します．幅は順に 3，8，6 となり，`P` が表示されます．幅も高さも型は `u32` なので，元の式でもコンパイルは通ります．
:::

## 参照資料 {#sources}

:::sources
[S0 · 第 7 版](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
