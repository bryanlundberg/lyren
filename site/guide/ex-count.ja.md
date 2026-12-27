# 行数を数える

改行（LF）で終わる行を数えます．空行も 1 行に数えます．

:::hint 色の名前の間に注目
`red` の後には改行が 2 つ続きます．ここで 10 に一致する処理は何回実行されるでしょうか．
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(read, write)

let main :=
  | () -> (
    let _ := decimal (lines 0);
    write 10
  )

let lines :=
  | (n : u32) : u32 -> match read 0 with
    | 4294967295 -> n
    | 10         -> lines (n + 1)
    | _          -> lines n

let decimal :=
  | (n : u32) : u32 -> (
    let _ := match n / 10 with
      | 0 -> 0
      | _ -> decimal (n / 10);
    write (48 + (n % 10))
  )

```

:::play ex-count
Playground で開く
:::

## 実行する {#section-1}

標準入力は `red`，空行，`blue` の 3 行です．最後の改行も残して実行すると，`3` が表示され，続いて改行されます．

## 行数を次の呼び出しに渡す {#section-2}

LF を読むたびに次の呼び出しに `n + 1` を渡し，ほかのバイトなら `n` をそのまま渡します．入力の終わりを表す `4294967295` が来たら行数を返します．例えば 12 行なら，`decimal` は 10 で割った商の 1 を先に，余りの 2 を後に出力します．

## 最後の改行を消す {#section-3}

`blue` の後の改行だけを消して実行しましょう．次に入力をすべて消すと，結果はどう変わるでしょうか．

:::answer 答えを確認する
最初の出力は `2` と改行です．`red` の後の改行が 2 つとも残っています．入力を空にすると最初の読み取りで終わりに達するので，出力は `0` と改行です．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
