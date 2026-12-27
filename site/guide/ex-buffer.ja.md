# バッファを反転する

最初の 1 行から最大 16 バイトを読み，同じバッファの中で順序を反転します．1 文字が 1 バイトに収まる ASCII で試しましょう．

:::hint 動かない文字はどれ？
5 文字の単語で最初と最後を交換し，次に 2 文字目と 4 文字目を交換します．どの文字が残るでしょうか．
:::

```lyren
let env.core.bool.(false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, put, size)

let main :=
  | () -> (
    let buf := alloc 16;
    let n   := fill buf 0;
    let _   := reverse buf 0 n;
    let _   := show buf 0 n;
    write 10
  )

let fill : bytes -> u32 -> u32 :=
  | buf i -> match i < size buf with
    | false -> i
    | true  -> (
      let b := read 0;
      match b with
        | 4294967295 -> i
        | 10         -> i
        | _ -> (
          let _ := put (buf, (i, b));
          fill buf (i + 1)
        )
    )

let reverse : bytes -> u32 -> u32 -> u32 :=
  | buf lo hi -> match lo + 1 < hi with
    | false -> 0
    | true  -> (
      let last  := hi - 1;
      let saved := get (buf, lo);
      let _     := put (buf, (lo, get (buf, last)));
      let _     := put (buf, (last, saved));
      reverse buf (lo + 1) last
    )

let show : bytes -> u32 -> u32 -> u32 :=
  | buf i n -> match i < n with
    | false -> 0
    | true  -> (
      let _ := write (get (buf, i));
      show buf (i + 1) n
    )

```

:::play ex-buffer
Playground で開く
:::

## 実行する {#section-1}

標準入力が `straw` なら，出力は `warts` と改行です．中央の `r` は動きません．入力が空なら改行だけが出ます．

## 両端から内側へ進む {#section-2}

`fill` が返す 5 は，最後のバイトの一つ先を指す `hi` の初期値です．`lo` の値を取っておいてから，そこに `hi - 1` の値を書き込みます．次の呼び出しでは交換済みの両端を除きます．残りが 2 バイト未満になれば，あとは `show` で同じバッファを先頭から順に表示できます．

## バッファをいっぱいにする {#section-3}

`abcdefghijklmnopq` を入力しましょう．先頭に出るのは `q` と `p` のどちらでしょうか．

:::answer 答えを確認する
出力は `ponmlkjihgfedcba` と改行です．添字 15 に入るのは `p` です．添字が 16 になると容量の上限に達するため，`fill` は `q` を読む前に終了します．
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
