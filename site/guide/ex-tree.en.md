# Walk a tree

Build a binary tree and print the byte at each leaf from left to right.

:::hint Which leaf comes first?
The left child of `root` is another fork. Follow its left child to find the first byte.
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
Open in Playground
:::

## Run it {#section-1}

Leave standard input empty. The output is `ABC` followed by a newline. The three leaves hold 65, 66 and 67.

## Finish one branch at a time {#section-2}

At a fork, `walk a` finishes before `walk b` begins. At the root this means printing both `A` and `B` before visiting `C`. The binding `let _` discards the return value while keeping the output.

## Visit the right child first {#section-3}

Change the two calls in the fork arm to `let _ := walk b;` followed by `walk a`. Does only the root change order?

:::answer Check your answer
You get `CBA` and a newline. The root visits `C` first. The same arm runs again at the inner fork, so `B` comes before `A` there too.
:::

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
