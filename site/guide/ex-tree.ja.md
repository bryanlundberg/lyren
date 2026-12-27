# 木をたどる

二分木を作り，左から順に葉に入っているバイトを出力します．

:::hint 最初の葉はどこ？
`root` の左の子も分岐です．そこからさらに左へ進むと，最初のバイトが見つかります．
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(write)

let tree := (
  | leaf u32
  | fork (tree, tree)
)

let main :=
  | () -> (
    let left := fork (leaf 65, leaf 66);
    let root := fork (left, leaf 67);
    let _    := walk root;
    write 10
  )

let walk :=
  | (t : tree) : u32 -> match t with
    | leaf b -> write b
    | fork (a, b) -> (
      let _ := walk a;
      walk b
    )

```

:::play ex-tree
Playground で開く
:::

## 実行する {#section-1}

標準入力は空のままにします．3 枚の葉の値は 65，66，67 で，出力は `ABC` と改行です．

## 枝を一つずつたどる {#section-2}

分岐では `walk a` が終わってから `walk b` に進みます．根から見ると，左側の `A` と `B` を両方出力してから右側の `C` に進むことになります．`let _` で戻り値を捨てても，出力は残ります．

## 右の子から先にたどる {#section-3}

分岐での呼び出しを `let _ := walk b;`，`walk a` の順に変えます．順序が変わるのは根だけでしょうか．

:::answer 答えを確認する
出力は `CBA` と改行です．根では最初に `C` を訪れます．内側の分岐でも同じ処理をするので，`B` が `A` より先に出ます．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
