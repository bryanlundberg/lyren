# 木をたどる

二分木を作り，左から順に葉に入っている文字列を出力します．

:::hint 最初の葉はどこ？
`root` の左の子も分岐です．そこからさらに左へ進むと，最初の文字が見つかります．
:::

```lyren
let env.core.(effect.(log), io.(print, println), text.(string))

let tree := (
  | leaf   string
  | branch (tree, tree)
)

let main :=
  | () -> (
    let left := branch (leaf "A", leaf "B");
    let root := branch (left, leaf "C");
    walk root;
    println ""
  )

let walk : tree -> () / log :=
  | leaf text     -> print text
  | branch (a, b) -> (
    walk a;
    walk b
  )

```

:::play ex-tree
Playground で開く
:::

## 実行する {#section-1}

`full` dialect で実行します．3 つの葉には `"A"`，`"B"`，`"C"` が入っています．`print` が一つずつ出力し，最後の `println ""` が `ABC` の後に改行を加えます．

## 枝を一つずつたどる {#section-2}

分岐では `walk a` が終わってから `walk b` に進みます．根から見ると，左側の `A` と `B` を両方出力してから右側の `C` に進むことになります．`walk` の型の `/ log` は呼び出すと出力する場合があることを示します．どちらの節も `()` を返します．

## 右の子から先にたどる {#section-3}

分岐での呼び出しを `walk b;`，`walk a` の順に変えます．順序が変わるのは根だけでしょうか．

:::answer 答えを確認する
出力は `CBA` と改行です．根では最初に `C` を訪れます．内側の分岐でも同じ処理をするので，`B` が `A` より先に出ます．
:::

## 参照資料 {#section-4}

:::sources
[Lyren · Output](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/30-execution.md#output)
:::
