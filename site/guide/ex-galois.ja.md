# ガロア理論

√2 + √3 の最小多項式を，根を入れ替える 4 通りの方法から計算します．入力を 1 桁変えて，次数が下がる例も試します．

:::hint √6 の符号だけを反転できる？
自己同型は積を保ちます．符号を選ぶ前に √6 を積で書いてみてください．
:::

自己同型群の作用で変わらない元を求め，固定体を調べます．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/galois)

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(bytes, get, size)

let q := new (u32, u32, u32, u32)

let main :=
  | () -> (
    let a     := read 0;
    let b     := read 0;
    let c     := read 0;
    let d     := read 0;
    let end   := read 0;
    let valid := digit a + digit b + digit c + digit d;
    match valid + ending end with
      | 5 -> analyze (q (a - 48, b - 48, c - 48, d - 48))
      | _ -> say (bytes "Expected four digits followed by LF or EOF.\n")
  )

let digit : u32 -> u32 :=
  | n -> match n - 48 < 10 with
    | true  -> 1
    | false -> 0

let ending : u32 -> u32 :=
  | n -> match n with
    | 10         -> 1
    | 4294967295 -> 1
    | _          -> 0

let analyze : q -> u32 :=
  | x -> (
    let _      := say (bytes "map   image in basis [1,r2,r3,r6]\n");
    let degree := orbit x 0;
    let _      := say (bytes "degree ");
    let _      := number degree;
    let _      := say (bytes " / stabilizer size ");
    let _      := number (4 / degree);
    let _      := say (bytes "\nminimal polynomial, leading first:");
    coefficients x degree 0
  )

let orbit : q -> u32 -> u32 :=
  | x i -> match i with
    | 4 -> 0
    | _ -> (
      let y := image x i;
      let _ := sign (i % 2);
      let _ := sign (i / 2);
      let _ := say (bytes "    ");
      let _ := show y;
      let _ := match same x y with
        | true  -> say (bytes "  fixes input")
        | false -> 0;
      let _     := write 10;
      let count := fresh x i 0;
      count + orbit x (i + 1)
    )

let sign : u32 -> u32 :=
  | bit -> match bit with
    | 0 -> write 43
    | _ -> write 45

let show : q -> u32 :=
  | (q (a,b,c,d)) -> (
    let _ := number a;
    let _ := write 32;
    let _ := number b;
    let _ := write 32;
    let _ := number c;
    let _ := write 32;
    number d
  )

// Select k distinct images to supply the constant terms of k factors.
let coefficients : q -> u32 -> u32 -> u32 :=
  | x degree k -> match degree < k with
    | true  -> write 10
    | false -> (
      let _ := write 32;
      let _ := rational (coefficient x 0 k);
      coefficients x degree (k + 1)
    )

let rational : q -> u32 :=
  | (q (a,b,c,d)) -> (match same (q (a,b,c,d)) (q (a,0,0,0)) with
    | true  -> number a
    | false -> say (bytes "NONRATIONAL"))

let coefficient : q -> u32 -> u32 -> q :=
  | x i k -> match k with
    | 0            -> q (1,0,0,0)
    | _ when i = 4 -> q (0,0,0,0)
    | _ -> (
      let skip := coefficient x (i + 1) k;
      match fresh x i 0 with
        | 0 -> skip
        | _ -> (
          let rest := coefficient x (i + 1) (k - 1);
          subtract skip (multiply (image x i) rest)
        )
    )

let subtract : q -> q -> q :=
  | left right -> (
    let q (a,b,c,d) := left;
    let q (e,f,g,h) := right;
    q (a - e, b - f, c - g, d - h)
  )

let multiply : q -> q -> q :=
  | left right -> (
    let q (a,b,c,d) := left;
    let q (e,f,g,h) := right;
    let r := a * e + 2 * b * f + 3 * c * g + 6 * d * h;
    let s := a * f + b * e + 3 * c * h + 3 * d * g;
    let t := a * g + c * e + 2 * b * h + 2 * d * f;
    let u := a * h + d * e + b * g + c * f;
    q (r,s,t,u)
  )

let fresh : q -> u32 -> u32 -> u32 :=
  | x i j -> match i = j with
    | true  -> 1
    | false -> match same (image x i) (image x j) with
      | true  -> 0
      | false -> fresh x i (j + 1)

let same : q -> q -> bool :=
  | left right -> (
    let q (a,b,c,d) := left;
    let q (e,f,g,h) := right;
    match a = e with
      | false -> false
      | true  -> match b = f with
        | false -> false
        | true  -> match c = g with
          | false -> false
          | true  -> d = h
  )

let image : q -> u32 -> q :=
  | x i -> (
    let q (a,b,c,d) := x;
    match i with
    | 0 -> q (a,b,c,d)
    | 1 -> q (a,0 - b,c,0 - d)
    | 2 -> q (a,b,0 - c,0 - d)
    | _ -> q (a,0 - b,0 - c,d))

let number : u32 -> u32 :=
  | n -> match n < 2147483648 with
    | true  -> decimal n
    | false -> (
      let _ := write 45;
      decimal (0 - n)
    )

let decimal : u32 -> u32 :=
  | n -> (
    let _ := match n / 10 with
      | 0 -> 0
      | _ -> decimal (n / 10);
    write (48 + n % 10)
  )

let say : bytes -> u32 :=
  | s -> send s 0

let send : bytes -> u32 -> u32 :=
  | s i -> match i = size s with
    | true  -> 0
    | false -> (
      let _ := write (get (s,i));
      send s (i + 1)
    )

```

:::play ex-galois
Playground で開く
:::

## 数体の元を読む {#basis}

先頭行の 4 桁 abcd は，K = ℚ(√2, √3) の元 a + b√2 + c√3 + d√6 を表します．初期値 0110 は √2 + √3 です．この座標が一意に決まる理由を確認します．有理数 r，s で √3 = r + s√2 と書けたとすると，両辺の 2 乗から 2rs = 0 です．すると 3 または 3/2 が有理数の平方になり，矛盾します．平方根を 1 つ加えるたびに拡大次数は 2 倍になり，4 つの基底元が必要になります．

## 軌道をたどる {#orbit}

ℚ を固定する自己同型は，それぞれの平方根を同じ 2 次式の根に移します．左の 2 列は √2 と √3 の符号です．積である √6 の符号はこれで決まります．4 つの選び方はどれも乗積表を保ち，自分自身が逆写像です．合成は成分ごとの符号の積で，クラインの四元群になります．

```text
map   image in basis [1,r2,r3,r6]
++    0 1 1 0  fixes input
-+    0 -1 1 0
+-    0 1 -1 0
--    0 -1 -1 0
degree 4 / stabilizer size 1
minimal polynomial, leading first: 1 0 -10 0 1
```

## 異なる一次因子を掛ける {#product}

新しい像 y が現れるたびに (T − y) を掛けます．coefficient は各因子から T を選ぶ枝と −y を選ぶ枝を足し合わせます．次数を k だけ下げるには，ちょうど k 回だけ後者を選びます．0110 では符号が逆の像を組にすると，2 乗は 5 + 2√6 と 5 − 2√6 です．積は (T² − 5)² − 24 = T⁴ − 10T² + 1 になります．

## 最小である理由 {#minimal}

自己同型は一次因子の順序を入れ替えるだけなので，全係数が群全体で固定されます．2 種類の符号反転で不変な座標は有理数の成分だけです．逆に入力を根に持つ有理係数の多項式は，異なる像をすべて根に持ちます．この積は最高次係数が 1 で，次数がこの下限と一致します．真の部分体に入る元では，像の重複を除く操作が効いてきます．

## 整数の範囲を確認する {#limits}

環演算は 2³² を法として行い，最後に符号付きの整数として表示します．入力が各桁 9 以下なら各共役の絶対値は 60 未満です．各係数は最大 4 個の共役の積を最大 6 項足したものです．6 × 60⁴ でも符号付き 32 ビットに収まります．入力の範囲を広げるときはこの評価も更新してください．

:::answer 0001 の固定体を予想する
++ と -- が √6 を固定します．両者で不変な元の基底は 1 と √6 なので，固定体は ℚ(√6) です．異なる 2 つの根から T² − 6 が得られます．0100 と 0010 で残りの 2 次部分体を確認し，最後に 7000 を試してください．
:::

:::sources
[S0](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
