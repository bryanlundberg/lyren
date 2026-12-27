# 英字を巡回させる

ASCII の小文字をアルファベット順に 3 文字ずつ進めます．`z` の次は `a` に戻ります．

:::hint Zz は両方とも変わる？
`% 26` を含む式にたどり着くのは，バイト値が 97 から 122 までの文字だけです．
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> rotate 3

let rotate : u32 -> u32 :=
  | shift -> (
    let b := read 0;
    match b with
      | 4294967295 -> 0
      | _ -> (
        let _ := write (turn b shift);
        rotate shift
      )
  )

let turn : u32 -> u32 -> u32 :=
  | b shift -> match b with
    | _ when b < 97  -> b
    | _ when b < 123 -> 97 + ((b - 97 + shift) % 26)
    | _              -> b

```

:::play ex-rotate
Playground で開く
:::

## 実行する {#section-1}

標準入力に `xyz! Zoo` と改行を入れると，`abc! Zrr` と改行が出力されます．記号，空白，大文字はそのままです．

## 末尾で先頭に戻る {#section-2}

`x` のバイト値から 97 を引くと，先頭を 0 とした位置は 23 です．3 を足すと 26 になり，26 で割った余りは 0 です．ここに 97 を足すと `a` に戻ります．

## 元の文字に戻す {#section-3}

出力をそのまま標準入力に入れ，`rotate 3` を `rotate 23` に変えます．先頭の 3 文字を予想してみましょう．

:::answer 答えを確認する
出力は `xyz! Zoo` と改行です．2 回で合計 26 文字進むので，アルファベットをちょうど一周します．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
