# リストを数える

`count` がリストの要素数を返すように直しましょう．値が 0 の要素もひとつと数えます．

:::hint 7 だけが入ったリストの長さは？
`[7]` と `[0]` を比べます．中の値を変えると長さも変わるでしょうか．
:::

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(write)

let main :=
  | () -> (
    let a := point (count [] = 0);
    let b := point (count [7] = 1);
    let c := point (count [0, 0, 3] = 3);
    match a + b + c with
      | 3 -> write 80
      | _ -> write 70
  )

let count :=
  | ([] : [u32]) : u32 -> 0
  | [x, ..rest]        -> x + count rest

let point :=
  | (true  : bool) : u32 -> 1
  | (false : bool) : u32 -> 0

```

:::play repair-list
Playground で開く
:::

## 長さのテストを実行する {#run}

標準入力を空にして実行すると `F` が表示されます．空リストのテストは通ります．`[0, 0, 3]` も値の合計と長さが偶然一致するので通ります．

## 先頭の要素を取り出す {#head}

パターン `[x, ..rest]` は先頭から要素をひとつ取り出します．`[7]` なら残りは空です．その長さに `x` を足すと 7 になってしまいます．

## 要素をひとつずつ数える {#fix}

空リストの処理と `rest` に対する呼び出しは残します．第 2 節の足し算を書き換えて再実行しましょう．

:::answer 答えを確認する
`1 + count rest` に直します．先頭の要素をひとつ取り出すたびに 1 を足すので，長さは順に 0，1，3 となり，`P` が表示されます．
:::

## 参照資料 {#sources}

:::sources
[S0 · 第 7 版](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
