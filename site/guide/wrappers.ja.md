# 同じ数値に異なる型を付ける

音の高さと音量をどちらも 65 とします．値が同じでも，別々の型を使えば，引数の取り違えをコンパイラが検出できます．

:::hint どちらも 65 なら入れ替えてもいい？
`play note` を `play loud` に変えてみましょう．エラーメッセージにはどんな型の名前が出てくるでしょうか．
:::

```lyren
let env.core.(
  effect.(fail, log),
  failure.(out_of_range),
  io.(print, println),
  num.(u8, u32),
  result.(err, ok),
  text.(str, string),
)

let pitch := (
  | note_of u32
)

let volume := (
  | volume_of u32
)

let main :=
  | () -> (
    let note := note_of 65;
    let loud := volume_of 65;
    play note;
 // ^?
    println (level loud)
  )

let play : pitch -> () / log, fail out_of_range :=
  | (note_of n) -> (
    let data := [u8 n];
    match str.from_utf8 data[0..1] with
      | ok s  -> print "${s}"
      | err _ -> print "�"
  )

let level : volume -> string :=
  | (volume_of n) -> match n with
    | _ when n < 64 -> "-"
    | _             -> "+"

```

:::play wrappers
Playground で開く
:::

## 実行する {#section-1}

`full` dialect で実行すると，`A+` が表示され，改行されます．

## 値を包んで取り出す {#section-2}

型 `pitch` には `note_of` という構築子が一つあります．`note_of 65` で数値を包み，`play` のパターン `note_of n` で中の値を取り出して `n` と名付けます．

もう一つの 65 は `volume_of` で包みます．この値を使うのは `level` です．中の数と 64 を比べて記号を選びます．二つの値が同じでも，コンパイラは型から用途を区別できます．

## 書き換えて試す {#section-3}

`play` に `loud` を渡して検査します．そのあと呼び出しを元に戻し，音量だけを 63 に下げます．

:::answer 答え合わせ
`play` が求める型は `pitch` で，渡した値の型は `volume` なので，N30 が出ます．元の呼び出しで音量を 63 にすると，出力は `A-` です．
:::

## 境界値を出力で確かめる {#boundary}

音の高さは 65 のまま，音量を順に 63，64，65 と変えます．出力は `A-`，`A+`，`A+` です．条件 `n < 64` に 64 自身は含まれないので，63 と 64 の間で記号が変わります．

今度は音量を 64 に固定して `note_of 66` を試します．最初の文字だけが `B` に変わり，どの値がどの文字を決めているかが分かります．

## 型だけで守れること {#limits}

`note_of 256` を試しましょう．構築子が受け取る `u32` に 256 は収まります．一方，1 バイトで表せる最大の値は 255 なので，`play` の中で `u8 n` に変換すると失敗します．この可能性を `play` の型に `fail out_of_range` と書いています．

1 バイトだけで UTF-8 の文字を表せるのは ASCII の範囲です．`str.from_utf8` でその 1 バイトを調べると，65 なら文字列 A が得られます．255 ならエラーの節で置換文字 `�` を出力します．この例は文字列を出力するので，UTF-8 として不正なバイトはそのまま送れません．

## 出力を順に追う {#writes}

[元の例](#section-1)をたどります．`play` のパターンで 65 を取り出し，`ok` の節で A を出力します．もう一つの 65 は `n < 64` を満たさないので，`level` は `"+"` を返します．その記号を出力して改行するのは，外側の `println` です．

元の音の高さで `volume_of 256` を試すと，`A+` と改行が出ます．音量はそのまま比較に使い，1 バイトに変換するのは音の高さだけです．

## 音の高さに別名を付ける {#alias}

`note` を束縛した直後に `let key := note;` を挿入し，`play key` と書きます．名前を変えても型は `pitch` のままで，出力も変わりません．

束縛を `let key := 65;` に変えると，検査に失敗します．`play 65` と書いても同じです．`play` が求める型から，どの構築子で値を包んだかまでさかのぼってみましょう．

## 包む前の取り違えを見つける {#raw-values}

入力が音の高さ 66，音量 63 の順に届くとします．最初の数を音量，次の数を音の高さとして包むとどうなるでしょうか．

型の検査は通ります．音の高さ 63 は `?`，音量 66 は `+` なので，期待した `B-` が `?+` になります．入力順の検査には 64 を挟む異なる二つの値を使いましょう．同じ値だとこの誤りに気付けません．

## 実習　投稿履歴に署名を付ける {#wrappers-byline}

掲示板の履歴を 1 件ずつ出力します．投稿番号に続いて投稿者の番号を載せ，後からその人の投稿をたどれるようにします．S0 の例 [identifiers.lyr](/ja/playground/?example=identifiers) を Playground で開き，入力を空にして実行します．[テストの期待値](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr)は `post 42 by user 7` と改行です．

`main` を読むと，先に用意するのは投稿者の `author` で，先に表示するのは投稿の `reply` です．表示順を変えても番号の意味が分かるように，それぞれの接頭辞をどの関数が引き受けているか探してください．

## 番号を取り出す場所を決める {#wrappers-formatting}

`show_post` は `post_id n` で番号を取り出し，`emit "post "` に続けて `emit n` を呼びます．`show_user` は `user_id` を受け取り，先に `user ` と書きます．両方の関数で，何の番号かを表示するところまで型の違いを利用し，数字の書き方は共通の `emit` に任せています．

試しに `show_user author` を `show_user reply` にすると E11 になります．一方，`show_user` の中で接頭辞だけを `"post "` に書き換えても，元の呼び出しは検査を通ります．型が合っていても出力は `post 42 by post 7` になります．出力のテストには数字と一緒に接頭辞も残しましょう．

## 表示した番号をもう一度使いたい {#wrappers-receipt}

接頭辞を戻します．投稿番号を行末にも載せるため，`let _ := show_post reply;` の左辺で `_` を `last` に変えたとします．この値を使えば 42 を再利用できるでしょうか．

数を受け取る `emit` は，42 を 10 で割った商の 4 を先に出力します．最後の式は余りの 2 に 48 を足した `write 50` です．その戻り値が `show_post` からも返るので，`last` は 50 です．末尾の改行の前に `let _ := emit " / ";` と `let _ := emit last;` を足すと，行末は ` / 50` になります．

ここで `post_id last` と包み直せば投稿の型には戻せますが，別の投稿を指してしまいます．区切りの後の `emit last` を `show_post reply` に置き換えると，元の番号を使って ` / post 42` と表示できます．

## 練習問題　編集者を記録する {#wrappers-editor}

元の例に `let editor := user_id 9;` を加えます．投稿者に続けて ` edited by user 9` と表示するには，改行の前に何を足しますか．編集者の位置に投稿者を渡すミスは検査で見つかるでしょうか．

答えは `let _ := emit " edited by ";` と `let _ := show_user editor;` です．後者に `author` を渡しても，どちらも `user_id` なので検査を通ります．投稿者と編集者が同じ人の履歴だけでは，誤った表示も正しく見えます．別の人が編集した履歴を一つ残し，7 と 9 がそれぞれどの語の後に現れるか確かめます．

## 参照資料 {#section-4}

:::sources
[Lyren · Declarations](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/declarations.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
