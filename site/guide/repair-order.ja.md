# 節の順序を直す

最大 8 冊の本を，4 冊ずつ入る箱に詰めます．注文が 0 冊なら箱は不要です．ひとつの `match` 式の中で節の順序を直しましょう．

:::hint 0 に一致する節はどれ？
上から順に調べ，最初に一致したところで止めます．0 と書かれた節まで進むでしょうか．
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (boxes 0 = 0);
    let b := point (boxes 4 = 1);
    let c := point (boxes 5 = 2);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let boxes :=
  | (n : u32) : u32 -> match n with
    | _ when n < 5 -> 1
    | 0            -> 0
    | _            -> 2

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-order
Playground で開く
:::

## 3 件の注文を試す {#run}

標準入力を空にして実行すると `F` が表示されます．4 冊なら 1 箱，5 冊なら 2 箱です．残る注文を手で追いましょう．

## 条件の重なりを見つける {#overlap}

0 も `n < 5` を満たします．後ろに 0 専用の節があっても，最初の節ですぐに 1 が返ります．

## 例外を先に扱う {#fix}

`boxes` の節をひとつ，パターンと戻り値を組にしたまま移動して再実行します．

:::answer 答えを確認する
`match n with | 0 -> 0 | _ when n < 5 -> 1 | _ -> 2` に直します．0 冊の注文は最初の節で処理されます．残りは変わらず 1 箱と 2 箱なので，`P` が表示されます．
:::

## 参照資料 {#sources}

:::sources
[S0 · 第 7 版](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
