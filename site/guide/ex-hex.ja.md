# 十六進数で出力する

入力を 1 バイトずつ読み，それぞれを 2 桁の十六進数で表示します．改行も目で確かめられます．

:::hint 改行にも 2 桁必要？
改行（LF）の値は 10 です．16 で割った商と余りのどちらかが 0 でも，両方を出力します．
:::

```lyren
let env.core.bool.(false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := emit (read 0);
    write 10
  )

let emit :=
  | (b : u32) : u32 -> match b with
    | 4294967295 -> 0
    | _ -> (
      let _ := write (digit (b / 16));
      let _ := write (digit (b % 16));
      emit (read 0)
    )

let digit :=
  | (n : u32) : u32 -> match n < 10 with
    | true  -> 48 + n
    | false -> 65 + (n - 10)

```

:::play ex-hex
Playground で開く
:::

## 実行する {#section-1}

標準入力の `Ok` の後ろに改行を残して実行します．`4F6B0A` が表示され，続いて 1 回改行されます．末尾の `0A` は入力の改行を表します．出力の行を終えるのは `main` の `write 10` です．

## 1 バイトを 2 桁に分ける {#section-2}

`O` のバイト値 79 を 16 で割ると，商は 4，余りは 15 です．最初の `digit` は `0` の文字コードに 4 を足します．次の `digit` は `A` から `15 - 10` だけ進んで `F` に着きます．

## 小文字に変えてみる {#section-3}

`65` を `a` の文字コード `97` に変えて，同じ入力で実行しましょう．次に入力の最後の改行だけを消してみてください．

:::answer 答えを確認する
入力に改行があると `4f6b0a`，消すと `4f6b` が表示されます．どちらも最後に改行されます．起点を変えた効果が出るのは，桁の値が 10 から 15 のときだけです．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
