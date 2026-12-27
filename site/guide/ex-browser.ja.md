# ブラウザを作る

港の案内を HTML で読み込み，端末の幅に合わせて表示し，リンクをたどってフェリーのページを開きます．3 ページとも標準入力から読み込むので，Playground でサイト全体を書き換えられます．

:::hint 同じ番号で違うページに移動するのはなぜでしょうか？
各ページの最初のリンクに注目しましょう．ブラウザはページを描くたびにリンクに番号を振り直します．
:::

CSS の宣言がレイアウトを経てピクセルになるまでを追います．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/browser)

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, put, size)

let token := (
  | glyph  u32
  | gap
  | boundary
  | heading
  | anchor u32
  | hidden
)

let main :=
  | () -> (
    let pages := alloc (26 * 512);
    let trail := alloc 64;
    let links := alloc 10;
    let word  := alloc 512;
    let _     := put (trail, 0, 65);
    match load pages with
      | false -> print (bytes "Bad page or line too long.\n")
      | true  -> match get (pages, 0) with
        | 0 -> print (bytes "Missing page A.\n")
        | _ -> display (pages, trail, links, word) 0 0 32
  )

let load : bytes -> bool :=
  | pages -> (
    let id := read 0;
    match id with
      | 4294967295 -> true
      | 10         -> true
      | 13         -> load pages
      | _ -> match valid_id id with
        | false -> false
        | true  -> match read_page pages (address id) 0 with
          | false -> false
          | true  -> load pages
  )

let valid_id : u32 -> bool :=
  | id -> match id with
    | _ when id < 65 -> false
    | _              -> id < 91

let read_page : bytes -> u32 -> u32 -> bool :=
  | pages start n -> (
    let b := read 0;
    match b with
      | 13             -> read_page pages start n
      | 10             -> finish_page pages (start + n)
      | 4294967295     -> finish_page pages (start + n)
      | _ when n = 511 -> false
      | _ when 126 < b -> false
      | _ -> (
        let visible := match b < 32 with
          | true  -> 32
          | false -> b;
        let _ := put (pages, start + n, visible);
        read_page pages start (n + 1)
      )
  )

let finish_page : bytes -> u32 -> bool :=
  | pages at -> (
    let _ := put (pages, at, 0);
    true
  )

// Each page has a slot for 511 bytes and a zero terminator.
let address : u32 -> u32 :=
  | id -> (id - 65) * 512

let print : bytes -> u32 :=
  | s -> paint s 0 (size s) 0 (size s)

let paint : bytes -> u32 -> u32 -> u32 -> u32 -> u32 :=
  | word i n col width -> match i with
    | _ when i = n -> col
    | _ when col = width -> (
      let _ := write 10;
      paint word i n 0 width
    )
    | _ -> (
      let _ := write (get (word, i));
      paint word (i + 1) n (col + 1) width
    )

// The cursor can move back without shortening the forward history.
let display : (bytes, bytes, bytes, bytes) -> u32 -> u32 -> u32 -> u32 :=
  | state cursor last width -> (
    let (pages, trail, links, word) := state;
    let id    := get (trail, cursor);
    let _     := print (bytes "--- ");
    let _     := write id;
    let _     := print (bytes " / ");
    let _     := write (48 + width / 10);
    let _     := write (48 + width % 10);
    let _     := print (bytes " cols ---\n");
    let count := layout pages links word width (address id) 0 0 0;
    command state cursor last width count
  )

// A marker replaces a longer tag, so even one unbroken word fits the slot.
let layout : bytes -> bytes -> bytes -> u32 -> u32 -> u32 -> u32 -> u32 -> u32 :=
  | src links word width at col n count -> match get (src, at) with
      | 0 -> (
        let _ := end_line (place word n col width);
        count
      )
      | _ -> (
        let (item, after) := next_token src at;
        match item with
          | glyph b -> (
            let _ := put (word, n, b);
            layout src links word width after col (n + 1) count
          )
          | hidden  -> layout src links word width after col n count
          | gap     -> (
            let x := place word n col width;
            layout src links word width after x 0 count
          )
          | boundary  -> (
            let _ := end_line (place word n col width);
            layout src links word width after 0 0 count
          )
          | heading   -> (
            let _ := end_line (place word n col width);
            let _ := write 35;
            layout src links word width after 1 0 count
          )
          | anchor id -> match count with
            | 9 -> layout src links word width after col n count
            | _ -> (
              let _ := put (links, count + 1, id);
              let _ := put (word, n, 91);
              let _ := put (word, n + 1, 49 + count);
              let _ := put (word, n + 2, 93);
              layout src links word width after col (n + 3) (count + 1)
            )
      )

let end_line : u32 -> u32 :=
  | col -> match col with
    | 0 -> 0
    | _ -> write 10

// Delay the space until we know whether the next word fits.
let place : bytes -> u32 -> u32 -> u32 -> u32 :=
  | word n col width -> match n with
    | 0              -> col
    | _ when col = 0 -> paint word 0 n 0 width
    | _ when width < col + 1 + n -> (
      let _ := write 10;
      paint word 0 n 0 width
    )
    | _ -> (
      let _ := write 32;
      paint word 0 n (col + 1) width
    )

let next_token : bytes -> u32 -> (token, u32) :=
  | src at -> match get (src, at) with
    | 32 -> (gap, at + 1)
    | 60 -> tag src at
    | 38 -> entity src at
    | _  -> (glyph (get (src, at)), at + 1)

let tag : bytes -> u32 -> (token, u32) :=
  | src at -> match 0 with
    | _ when starts src at (bytes "<h1>") 0       -> (heading,  at + 4)
    | _ when starts src at (bytes "</h1>") 0      -> (boundary, at + 5)
    | _ when starts src at (bytes "<p>") 0        -> (boundary, at + 3)
    | _ when starts src at (bytes "</p>") 0       -> (boundary, at + 4)
    | _ when starts src at (bytes "<br>") 0       -> (boundary, at + 4)
    | _ when starts src at (bytes "<a href=\"") 0 -> link_tag src at
    | _                                           -> skip_tag src at (at + 1)

// Matching stops at the page terminator, even for a partial tag.
let starts : bytes -> u32 -> bytes -> u32 -> bool :=
  | src at key i -> match i with
    | _ when i = size key -> true
    | _ when get (src, at + i) = get (key, i) -> starts src at key (i + 1)
    | _                                       -> false

let link_tag : bytes -> u32 -> (token, u32) :=
  | src at -> (
    let id := get (src, at + 9);
    match valid_id id with
      | false -> skip_tag src at (at + 1)
      | true  -> match starts src (at + 10) (bytes "\">") 0 with
        | true  -> (anchor id, at + 12)
        | false -> skip_tag src at (at + 1)
  )

let skip_tag : bytes -> u32 -> u32 -> (token, u32) :=
  | src at i -> match get (src, i) with
    | 0  -> (glyph 60, at + 1)
    | 62 -> (hidden, i + 1)
    | _  -> skip_tag src at (i + 1)

let entity : bytes -> u32 -> (token, u32) :=
  | src at -> match 0 with
    | _ when starts src at (bytes "&amp;") 0 -> (glyph 38, at + 5)
    | _ when starts src at (bytes "&lt;") 0  -> (glyph 60, at + 4)
    | _ when starts src at (bytes "&gt;") 0  -> (glyph 62, at + 4)
    | _                                      -> (glyph 38, at + 1)

let command : (bytes, bytes, bytes, bytes) -> u32 -> u32 -> u32 -> u32 -> u32 :=
  | state cursor last width count -> (
    let key := read 0;
    match key with
      | 4294967295       -> 0
      | 113              -> 0
      | _ when 126 < key -> command state cursor last width count
      | _ when key < 33  -> command state cursor last width count
      | _ -> (
        let _ := print (bytes "> ");
        let _ := write key;
        let _ := write 10;
        match key with
          | 98  -> match cursor with
            | 0 -> (
              let _ := print (bytes "No earlier page.\n");
              command state cursor last width count
            )
            | _ -> display state (cursor - 1) last width
          | 102 -> match cursor < last with
            | true  -> display state (cursor + 1) last width
            | false -> (
              let _ := print (bytes "No later page.\n");
              command state cursor last width count
            )
          | 119 -> match width with
            | 32 -> display state cursor last 20
            | _  -> display state cursor last 32
          | _   -> follow state cursor last width count (key - 48)
      )
  )

let follow : (bytes, bytes, bytes, bytes) -> u32 -> u32 -> u32 -> u32 -> u32 -> u32 :=
  | state cursor last width count index -> (
    let (pages, trail, links, _) := state;
    match index with
      | _ when index - 1 < count -> (
        let target := get (links, index);
        match get (pages, address target) with
          | 0 -> (
            let _ := print (bytes "Page missing.\n");
            command state cursor last width count
          )
          | _ when cursor + 1 = size trail -> (
            let _ := print (bytes "History full.\n");
            command state cursor last width count
          )
          | _ -> (
            let _ := put (trail, cursor + 1, target);
            display state (cursor + 1) (cursor + 1) width
          )
      )
      | _ -> (
        let _ := print (bytes "Choose 1-9, b, f, w or q.\n");
        command state cursor last width count
      )
  )

```

:::play ex-browser
Playground で開く
:::

## 実行する {#run}

入力例の途中にある空行は残しておきます．空行より上は 1 行が 1 ページです．行頭に `A` から `Z` までの 1 文字でページ ID を書き，その後に ASCII で最大 511 バイトの HTML を続けます．最初に開くのは `A` です．空行より下のコマンドを変えて実行してみましょう．

`1` から `9` でリンクをたどり，`b` で戻り，`f` で進みます．`w` で表示幅を 32 桁と 20 桁の間で切り替えます．ブラウザは受け取ったコマンドを `>` の後に表示し，`q` または入力の終わりで終了します．入力例をそのまま実行した結果を見てみましょう．

```text
--- A / 32 cols ---
# Harbor guide
Follow the blue tiles from the
pier to the old town.
[1]Ferry or [2]Market
> 1
--- B / 32 cols ---
# Ferry
Boats leave at noon & dusk.
Gate 4 faces the lighthouse.
[1]Market
> w
--- B / 20 cols ---
# Ferry
Boats leave at noon
& dusk.
Gate 4 faces the
lighthouse.
[1]Market
> b
--- A / 20 cols ---
# Harbor guide
Follow the blue
tiles from the pier
to the old town.
[1]Ferry or
[2]Market
> 2
--- C / 20 cols ---
# Market
Try the lemon bread
while it is warm.
> f
No later page.
```

## HTML をトークンに分ける {#tokens}

`next_token` が `<a href="B">Ferry</a>` をどう読むか追ってみましょう．開始タグは 12 バイトです．字句解析器は `B` のバイト値を持つ `anchor` と，次に読む `F` の位置を返します．続く 5 回の呼び出しで `Ferry` を 1 文字ずつ読みます．終了タグは，未知のタグと同じく `hidden` になります．

ここで扱う HTML ではタグを小文字で書き，リンクは上の例と同じ形で二重引用符を使います．`<h1>` は見出し，`<p>` は段落，`<br>` は改行です．`&amp;`，`&lt;`，`&gt;` はそれぞれ 1 文字に戻して表示するので，幅は 1 桁です．

## 単語を行に収める {#layout}

ブラウザは文字を `word` にためます．各ページの先頭から 9 個までのリンクについて，`layout` は行き先を `links` に記録し，`[1]` のような番号をリンクの文字列と同じバッファに書き込みます．これで `[1]Ferry` を幅 8 桁の 1 語として扱えます．

空白を読むと，`place` がたまった単語を出力します．区切りの空白を出すかどうかは次の単語がそろってから決めます．フェリーのページでは `Boats leave at noon` が 19 桁です．空白と `&` を加えると 21 桁になるので，幅が 20 桁なら `&` は次の行の先頭に来ます．1 語だけで幅を超えるときは，`paint` が 1 バイトずつ出力しながら途中で折り返します．

## 履歴の現在位置を追う {#history}

最初の `1` で，最大 64 件の履歴に `A` に続いて `B` が入ります．表示幅を変えると履歴を増やさずに `B` を描き直します．戻ると `cursor` は `A` に移り，`last` は `B` を指したままです．ここで `2` を選ぶと `B` が `C` に置き換わります．最後に進む先がないと表示されるのはこのためです．

コマンドを `1 b f 1 q` に変えてみましょう．2 回目の `1` でどのページが開くでしょうか？

:::answer 答えを確認する
市場のページ `C` が開きます．進む操作でフェリーのページを再び表示すると，リンクの表も作り直します．港のページでは 2 番だった市場へのリンクが，フェリーのページでは 1 番です．
:::

## 参照資料 {#sources}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
