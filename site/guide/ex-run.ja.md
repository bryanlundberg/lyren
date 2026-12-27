# 連続する値を数える

最初の 1 行で，同じバイト値が続く部分をひとまとまりとして，まとまりの数を求めます．

:::hint なぜ 256 から始める？
入力の各バイトは 0 から 255 までの値を取ります．最初のバイトが `prev` の初期値と一致することはあるでしょうか．
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := decimal (runs 256 0);
    write 10
  )

let runs : u32 -> u32 -> u32 :=
  | prev n -> (
    let b := read 0;
    match b with
      | 4294967295      -> n
      | 10              -> n
      | _ when b = prev -> runs b n
      | _               -> runs b (n + 1)
  )

let decimal : u32 -> u32 :=
  | n -> (
    let _ := match n / 10 with
      | 0 -> 0
      | _ -> decimal (n / 10);
    write (48 + (n % 10))
  )

```

:::play ex-run
Playground で開く
:::

## 実行する {#section-1}

標準入力を `aaabbacca` にすると，`5` と改行が出力されます．左から `aaa`，`bb`，`a`，`cc`，`a` の 5 組に分かれます．

## 直前の値と比べる {#section-2}

最初の `a` は 256 と異なるので，ここで 1 組目です．続く 2 文字は `prev` と一致します．最初の `b` で 2 組目に入り，次からはこの `b` と比べます．改行が来たら比較の前に数を返します．

## まとまりをつなげる {#section-3}

`aaabbbaaa` で試しましょう．次に中央の 3 文字を `aaa` に変えると，まとまりはいくつ減るでしょうか．

:::answer 答えを確認する
最初の出力は `3` と改行です．中央を変えると両側の境目が消え，9 文字がひと続きになります．出力は `1` と改行です．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
