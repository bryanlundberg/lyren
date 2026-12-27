# 同じ数値に異なる型を付ける

音の高さと音量をどちらも 65 とします．値が同じでも，別々の型を使えば，引数の取り違えをコンパイラが検出できます．

:::hint どちらも 65 なら入れ替えてもいい？
`play note` を `play loud` に変えてみよう．エラーメッセージにはどんな型の名前が出てくるかな．
:::

```lyren
let env.core.num.(u32)
let env.s0.io.(write)

let pitch  := new u32

let volume := new u32

let main :=
  | () -> (
    let note := pitch 65;
     // ^?
    let loud := volume 65;
    let _    := play note;
    let _    := level loud;
    write 10
  )

let play : pitch -> u32 :=
  | (pitch n) -> write n

let level : volume -> u32 :=
  | (volume n) -> match n with
    | _ when n < 64 -> write 45
    | _             -> write 43

```

:::play wrappers
Playground で開く
:::

## 実行する {#section-1}

標準入力は空のまま「実行」を押してください．`A+` が表示され，続いて改行されます．

## 値を包んで取り出す {#section-2}

`let pitch := new u32` は，`u32` を包む新しい型 `pitch` を定義します．`pitch 65` で値を包み，パターン `pitch n` で中の数値を `n` として取り出します．

`play` は取り出した 65 を 1 バイト出力します．ASCII では `A` です．`level` は音量が 64 未満なら `-`，それ以外なら `+` を出力します．`play` が受け取るのは `pitch`，`level` が受け取るのは `volume` です．

## 書き換えて試す {#section-3}

`play` に `loud` を渡して，型エラーを確かめましょう．変更を元に戻してから，音量だけを 63 に下げてみてください．

:::answer 答えを確認する
`play loud` は引数の型が合わず，エラー E11 になります．`play note` に戻して音量を 63 にすると，出力は `A-` です．なお，`pitch` の中身は `u32` なので，1 バイトに収まるかどうかは別途確かめる必要があります．
:::

## 境界値を耳でなく出力で確かめる {#boundary}

`note` は 65 に固定し，`loud` の値だけを 63，64，65 の順で変えてみます．出力は `A-`，`A+`，`A+` です．`n < 64` に 64 自身は含まれないため，記号が変わるのは 63 と 64 の間です．

次は音量を 64 に固定して `pitch 66` を試します．先頭だけが `B` に変われば，どちらの値がどの文字を決めたかを説明できます．

## 型だけで守れること {#limits}

`pitch 256` は音量との取り違えを起こしていません．それでも `play` の中で `write 256` に達すると実行が停止します．`new u32` によって用途は区別できても，数値の範囲は元のままです．

値が外から届くなら，`pitch` で包む前に `n < 256` を確かめ，範囲外のときの結果を決めておきます．[短い入力を扱う](/ja/learn/packets/)では失敗を別の値で返す方法を学びます．

## 3 回の出力を順に追う {#writes}

[最初の実行結果](#section-1)を呼び出しごとに追います．`play` で 65 を取り出すと，`write 65` は `A` を出力し，戻り値として 65 を返します．`let _ := play note` で捨てるのはこの戻り値です．その時点で `A` はすでに出力されています．

`level` が取り出すもう一方の 65 は `n < 64` を満たしません．選ばれた分岐で 43 を出力し，43 を返します．最後に `write 10` が改行を加えます．もし `A+` のはずが `+A` になったら，呼び出しの順序を調べましょう．二つの呼び出しの行を入れ替えても引数の型は合ったままで，先頭の 2 バイトが逆になります．

次に音の高さを元のままにして `volume 256` を試します．[音の高さを 256 にした実験](#limits)と違い，今度は `A+` と改行が出力されて正常に終わります．256 は 64 と比較するために使われ，この分岐で `write` に届く値は 43 です．異常終了するかを予想するときは，実際に出力する値まで追いましょう．

## 音の高さに別名を付ける {#alias}

型の宣言の隣に `let key := pitch` と書き，`key 65` で音の高さを指定してみましょう．[S0 の別名の規則](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#uniform-definitions-in-revision-7)により，`key` と `pitch` は同じ型を指します．引き続き `play` を呼べて，`A` が出力されます．

宣言だけを `let key := new u32` に変えると，今度は `play note` で E11 が出ます．数値を直接渡す `play 65` も同じエラーです．`play` が求める型から，渡した値をどこで何の型に包んだかまでさかのぼりましょう．同じ用途にもう一つ名前を付けるなら別名を使い，用途の取り違えを検出したいなら `new` を使います．

## 包む前の取り違えを見つける {#raw-values}

音の高さ 66，音量 63 の順に数値が届きます．誤って先頭を音量，次を音の高さとして包み，その後はそれぞれ正しい関数に渡したら，何が表示されるでしょうか．

型検査は通ります．音の高さは 63 になっているので，最初の文字は `?` です．音量は 66 なので，[しきい値の判定](#boundary)で `+` が選ばれます．期待した `B-` に対して，実際の出力は `?+` です．どちらも 1 バイトに収まるため，範囲の検査でも見つかりません．入力の順序を試すには，64 を挟んで異なる二つの値を選びましょう．元の例のように両方が 65 だと，逆に包んでも出力が変わりません．

## 実習　投稿履歴に署名を付ける {#wrappers-byline}

掲示板の履歴を 1 件ずつ印刷します．投稿番号に続いて投稿者の番号を載せ，後からその人の投稿をたどれるようにします．[identifiers.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr) を Playground に貼り，入力を空にして実行します．[テストの期待値](https://github.com/ubugeeei-prod/lyren/blob/main/tests/compiler/playground/programs.lyr)は `post 42 by user 7` と改行です．

`main` を読むと，先に用意するのは投稿者の `author` で，先に表示するのは投稿の `reply` です．表示順を変えても番号の意味が分かるように，それぞれの接頭辞をどの関数が引き受けているか探してください．

## 番号を取り出す場所を決める {#wrappers-formatting}

`show_post` は `post_id n` で番号を取り出し，`emit "post "` に続けて `emit n` を呼びます．`show_user` は `user_id` を受け取り，先に `user ` と書きます．両方の関数で，何の番号かを表示するところまで型の違いを利用し，数字の書き方は共通の `emit` に任せています．

試しに `show_user author` を `show_user reply` にすると E11 になります．一方，`show_user` の中で接頭辞だけを `"post "` に書き換えても，元の呼び出しは検査を通ります．型が合っていても紙には `post 42 by post 7` と出ます．出力のテストには数字と一緒に接頭辞も残しましょう．

## 表示した番号をもう一度使いたい {#wrappers-receipt}

接頭辞を戻します．投稿番号を行末にも載せるため，`let _ := show_post reply;` の左辺で `_` を `last` に変えたとします．この値を使えば 42 を再利用できるでしょうか．

数を受け取る `emit` は，42 を 10 で割った商の 4 を先に出力します．最後の式は余りの 2 に 48 を足した `write 50` です．その戻り値が `show_post` からも返るので，`last` は 50 です．末尾の改行の前に `let _ := emit " / ";` と `let _ := emit last;` を足すと，行末は ` / 50` になります．

ここで `post_id last` と包み直せば投稿の型には戻せますが，別の投稿を指してしまいます．区切りの後の `emit last` を `show_post reply` に置き換えると，元の番号を使って ` / post 42` と表示できます．

## 練習問題　編集者を記録する {#wrappers-editor}

元の例に `let editor := user_id 9;` を加えます．投稿者に続けて ` edited by user 9` と表示するには，改行の前に何を足しますか．編集者の位置に投稿者を渡すミスは検査で見つかるでしょうか．

答えは `let _ := emit " edited by ";` と `let _ := show_user editor;` です．後者に `author` を渡しても，どちらも `user_id` なので検査を通ります．投稿者と編集者が同じ人の履歴だけでは，誤った表示も正しく見えます．別の人が編集した履歴を一つ残し，7 と 9 がそれぞれどの語の後に現れるか確かめます．

## 参照資料 {#section-4}

:::sources
[S0 · Types](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
