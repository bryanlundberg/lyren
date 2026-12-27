# 隣り合う値を交換する

最初の 1 行を 2 バイトずつ読み，組ごとに順序を入れ替えて出力します．

:::hint 1 バイト余ったら？
2 回目の読み取りで改行か入力の終わりに出会ったときに，`a` を出力する 2 か所を探しましょう．
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := pairs ();
    write 10
  )

let pairs : () -> u32 :=
  | () -> (
    let a := read 0;
    match a with
      | 4294967295 -> 0
      | 10         -> 0
      | _ -> (
        let b := read 0;
        match b with
          | 4294967295 -> write a
          | 10         -> write a
          | _ -> (
            let _ := write b;
            let _ := write a;
            pairs ()
          )
      )
  )

```

:::play ex-pair
Playground で開く
:::

## 実行する {#section-1}

標準入力が `ABCDE` なら，出力は `BADCE` と改行です．`AB` と `CD` はそれぞれ順序が逆になり，最後の `E` は元の位置に残ります．

## 2 回の読み取りを追う {#section-2}

最初のバイトを `a` に取っておきます．次のバイトと組を作れたときだけ，`b`，`a` の順に出力して次の組に進みます．2 回目で改行を読んだら，取っておいた `a` を 1 回出力し，`main` で改行します．

## 最後のバイトにも相手を作る {#section-3}

末尾に改行を付けずに `ABCDEF` を試しましょう．次に元の出力 `BADCE` を入力してみてください．

:::answer 答えを確認する
新しい組 `EF` が `FE` に変わり，`BADCFE` になります．`BADCE` では `BA` と `DC` をそれぞれもう一度入れ替えるので，`ABCDE` に戻ります．どちらも最後に改行されます．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
