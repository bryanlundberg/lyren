# Galois theory

Compute the minimal polynomial of √2 + √3 by following the four ways to move its roots. Then change a single digit and watch the degree drop.

:::hint Can you flip just the sign of √6?
An automorphism preserves multiplication. Write √6 as a product before choosing signs.
:::

Compute which field elements stay fixed under a group of automorphisms.
[Open the project](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/galois)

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
    (match true with
      | _ when a = e -> match b = f with
        | false -> false
        | true  -> match c = g with
          | true  -> d = h
          | false -> false
      | _            -> false)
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
Open in Playground
:::

## Read a field element {#basis}

Enter four decimal digits abcd on the first line. They denote a + b√2 + c√3 + d√6 in K = ℚ(√2, √3). The supplied 0110 has no rational or √6 component. The four coordinates are unique. If √3 were r + s√2 with rational r,s, squaring would give 2rs = 0 and hence require either 3 or 3/2 to be a rational square. Neither is. Adjoining each root therefore doubles the degree.

## Follow the orbit {#orbit}

An automorphism fixing ℚ must send each square root to a root of the same quadratic. The two signs determine the third by multiplication. Each choice preserves the multiplication table and is its own inverse. Composition multiplies signs componentwise, giving the Klein four-group. The two columns on the left record those signs.

```text
map   image in basis [1,r2,r3,r6]
++    0 1 1 0  fixes input
-+    0 -1 1 0
+-    0 1 -1 0
--    0 -1 -1 0
degree 4 / stabilizer size 1
minimal polynomial, leading first: 1 0 -10 0 1
```

## Multiply the distinct factors {#product}

For each new image y multiply by (T − y). The coefficient function chooses either T or −y at every step. To lower the power by k, choose exactly k negative terms. For 0110, pair opposite images first. Their squares are 5 + 2√6 and 5 − 2√6, giving (T² − 5)² − 24 = T⁴ − 10T² + 1.

## Why the answer is minimal {#minimal}

Every group element permutes these factors. A coefficient fixed by both sign flips has only its rational coordinate. Conversely any rational polynomial vanishing at the input must vanish at every distinct image. Our monic product has exactly that degree. Skipping repeated images matters for elements in proper subfields.

## Check the arithmetic range {#limits}

The ring operations run modulo 2³² and the printer interprets the result as signed. Each conjugate has absolute value below 60. A coefficient has at most six products of at most four conjugates. Even 6 × 60⁴ fits in a signed 32-bit integer. A general number field would need its own bounds.

:::answer Predict the fixed field for 0001
Both ++ and -- fix √6. Their common fixed field is ℚ(√6), with basis 1 and √6. The two distinct roots give T² − 6. Compare 0100 and 0010 to find the other two quadratic subfields, then try 7000.
:::

:::sources
[S0](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
