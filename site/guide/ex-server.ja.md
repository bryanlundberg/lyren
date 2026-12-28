# Web サーバー

Web サーバーは関数です．リクエストを受け取り，応答を返します．ここでは紅茶とコーヒーの票を数えます．残りの仕事はライブラリが引き受けます．

:::hint 票数を書き換えるのは誰？
誰も書き換えません．投票への応答が次の票数を持っていて，ライブラリがそれを次のリクエストに渡します．
:::

[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/server)

```lyren
// A poll that anybody can ask over HTTP. app says what each request means, and main puts
// it behind a port.
let env.core.mem.(ref)
let env.core.num.(u32)
let env.std.http
let env.std.http.(get, missing, post, reply, request)

let votes := (
  tea    : u32,
  coffee : u32,
)

let main :=
  | () -> votes (tea := 0, coffee := 0) |> http.serve 8080 app

let app : request -> ref votes -> reply votes :=
  | (get "/score") v             -> http.text "tea ${v.tea}, coffee ${v.coffee}\n"
  | (post ("/vote", "tea"))    v -> voted (votes (..v, tea    := v.tea    + 1))
  | (post ("/vote", "coffee")) v -> voted (votes (..v, coffee := v.coffee + 1))
  | (post ("/vote", other))    _ -> http.wrong "no ${other} here"
  | _ _ -> missing

let voted : votes -> reply votes :=
  | v -> http.moved "/score" |> http.keeping v
```

## 動かす {#run}

ビルドして起動すると，待ち受けている場所が表示されます．

```text
$ lyr build lyren/examples/server/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

別のターミナルから投票します．`-L` を付けると，フォームを送った後のブラウザと同じように，応答が示す新しい集計まで進みます．

```text
$ curl http://127.0.0.1:8080/score
tea 0, coffee 0
$ curl -L -d tea http://127.0.0.1:8080/vote
tea 1, coffee 0
$ curl -d milk http://127.0.0.1:8080/vote
no milk here
```

## ポートなしで試す {#script}

`app` は答えるだけです．何も開かず，何も書き出しません．だから同じ関数がテキストにも答えられます．`main` を次のものに替えると，台本の 1 行が 1 つのリクエストになります．そのプログラムが [script.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/examples/server/script.lyr) です．

```lyren
let env.std.http
let env.std.io.(print)

let main :=
  | () -> http.play app (votes (tea := 0, coffee := 0)) requests |> print

let requests := """
  GET /score
  POST /vote tea
  POST /vote coffee
  POST /vote tea
  POST /vote milk
  GET /score
  DELETE /score
  GET /tea
  """
```

```text
> GET /score
200 OK
tea 0, coffee 0
> POST /vote tea
303 See Other
see /score
> POST /vote coffee
303 See Other
see /score
> POST /vote tea
303 See Other
see /score
> POST /vote milk
422 Unprocessable Content
no milk here
> GET /score
200 OK
tea 2, coffee 1
> DELETE /score
405 Method Not Allowed
try GET, HEAD
> GET /tea
404 Not Found
nothing is here
```

これだけで，ネットワークを使わずにサーバー全体をテストできます．`DELETE` と `/tea` は `app` に書いていませんが，正しい応答が返ります．

## ルートを読む {#routes}

`app` の各行は，左がリクエスト，右がその応答です．`post` はパスと本文を持ち，パターンは両方を同時に調べます．`("/vote", "tea")` は紅茶への票で，`("/vote", other)` はそれ以外への票です．どの行にも当てはまらなければ `missing` になります．

## 票を引き継ぐ {#state}

投票があると，古い `votes` から次の `votes` を作ります．`http.keeping v` がそれを応答に添え，ライブラリが次のリクエストまで預かります．`/score` のように読むだけの処理は，状態について何も書きません．リクエストには 1 つずつ順に答えるので，票が失われることはなく，ロックも要りません．

## ライブラリの仕事 {#library}

| 書かなくてよいもの | ライブラリがすること |
| --- | --- |
| リクエストのバイト列 | 分かれて届いても読み取る |
| 応答の長さ | 数えて書く．`HEAD` には本文を送らない |
| 404 と 405 | どのパスとメソッドがあるかを `app` から知る |
| 上限 | ヘッダーは 8,192 バイト，本文は 65,536 バイト，1 つのリクエストは 30 秒まで |
| 防御 | 二通りに読めるリクエストと，フィールドに改行が入った応答を拒む |

:::sources
[env.std.http](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/http.md) · [テストに使っている攻撃](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/http/attacks.lyr)
:::
