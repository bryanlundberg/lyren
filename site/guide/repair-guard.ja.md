# 境界を直す

トレーにはカップが 8 個まで載ります．全部載るときは 1，載りきらないときは 0 を返すように `fits` を直しましょう．

:::hint ちょうど満杯になるのは何個？
真ん中のテストを手で追ってみます．8 は 8 より小さいでしょうか．
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (fits 7 = 1);
    let b := point (fits 8 = 1);
    let c := point (fits 9 = 0);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let fits :=
  | (n : u32) : u32 -> match n with
    | _ when n < 8 -> 1
    | _            -> 0

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-guard
Playground で開く
:::

## 上限の前後を試す {#run}

標準入力を空にして実行すると `F` が表示されます．7 個なら載り，9 個なら載りきらないので，この 2 件ではすでに 1 点ずつ取れています．

## 満杯のときの処理を追う {#limit}

`when` の後の条件が偽になると，最後の節が 0 を返します．8 個のときの処理を追いましょう．本来は何個からこの節に進むべきでしょうか．

## 最後の 1 個も載せる {#fix}

条件式だけを書き換え，3 件のテストをそのまま実行します．

:::answer 答えを確認する
`n < 9` に直します．7 と 8 は条件を満たし，9 は最後の節に進みます．合計 3 点になり，`P` が表示されます．
:::

## 参照資料 {#sources}

:::sources
[S0 · 第 7 版](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
