# Web ページと HTTP

このページでは，メニューを HTML で書き，要求にテキストで答え，ページをブラウザに送ります．

## ページを書く {#page}

次のプログラムを `menu.lyr` として保存します．

```lyren full
let env.core.(
  mem.(ref),
  num.(u32),
  text.(string),
)
let env.std.(html, html.(h1, html, li, render, text, ul), io.(println))

let main :=
  | () -> println (with render (menu ()))

let menu : () -> () / html a :=
  | () ->
    with h1
      text "Menu"
    with ul
      row "Tea & cake" 900
      row "<Soup>"     700

let row : string -> u32 -> () / html a :=
  | name price -> with li
    text "${name}, ${price} yen"
```

```sh
lyr exec menu.lyr
```

```text
<h1>Menu</h1><ul><li>Tea &amp; cake, 900 yen</li><li>&lt;Soup&gt;, 700 yen</li></ul>
value ()
```

`h1` のような要素はブロックを開きます．その下の行が，要素の中身です．`row` はメニューの 1 行を作る関数で，`menu` が 2 回呼びます．

`text` は，`&` や `<` がそのまま表示されるように書きます．人が入力した名前が，ページにマークアップを足すことはありません．

## 要求に答える {#answer}

サーバーは，要求を受け取って返事を返す関数です．`http.play` は，テキストに書いた要求でその関数を呼びます．このプログラムにネットワークは要りません．

```lyren
let env.core.(
  mem.(ref),
  option.(none, option, some),
  text.(string),
)
let env.std.(http, http.(get, missing, query, reply, request), io.(print))

let main :=
  | () -> http.play app () requests |> print

let requests := """
  GET /
  GET /hello?name=Ada
  GET /hello
  GET /tea
  """

let app : request -> ref s -> reply s / query :=
  | (get "/") _      -> http.text "Welcome\n"
  | (get "/hello") _ -> hello (query "name")
  | _ _              -> missing

let hello : option string -> reply s :=
  | some name -> http.text  "Hello, ${name}\n"
  | none      -> http.wrong "a name is missing"
```

```text
> GET /
200 OK
Welcome
> GET /hello?name=Ada
200 OK
Hello, Ada
> GET /hello
422 Unprocessable Content
a name is missing
> GET /tea
404 Not Found
nothing is here
```

`app` の節が，それぞれ 1 つのパスに答えます．`query "name"` は，アドレスの `?` の後ろの値を読みます．値がないこともあるので，[option](/ja/learn/std-option/) です．`missing` はステータス 404 を返します．

`app` の 2 つ目の引数は，サーバーの状態です．このサーバーは何も覚えないので，状態は `()` です．

## ページを送る {#site}

`html.page` は題名の付いた文書全体を作り，`http.html` がそれを送ります．

```lyren
let env.core.mem.(ref)
let env.std.(
  html,
  html.(h1, html, link, p, text),
  http,
  http.(get, missing, reply, request),
  io.(print),
)

let main :=
  | () -> http.play app () "GET /" |> print

let app : request -> ref s -> reply s :=
  | (get "/")    _ -> http.html (with (html.page "Welcome") (welcome ()))
  | (get "/tea") _ -> http.text "Tea is 450 yen\n"
  | _ _            -> missing

let welcome : () -> () / html a :=
  | () ->
    with h1
      text "Welcome"
    with p
      with link "tea"
        text "What is tea?"
```

```text
> GET /
200 OK
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Welcome</title>
</head>
<body><h1>Welcome</h1><p><a href="tea">What is tea?</a></p></body>
</html>
```

## ポートで待つ {#port}

`main` を次のように変えて，`serve.lyr` として保存します．`http.at_localhost` は，このコンピューターを指す要求にだけ答えます．

```lyren
let main :=
  | () -> http.serve 8080 (http.at_localhost 8080 app) ()
```

`lyr exec --native serve.lyr` で起動し，`http://localhost:8080/` を開きます．プログラムは，Ctrl+C で止めるまで動き続けます．

[Web サーバー](/ja/learn/ex-server/)は，投票の数を状態として覚えます．[フロントエンドを作る](/ja/learn/ex-frontend/)の画面にはボタンがあり，クリックするとプログラムの関数が呼ばれます．

## 返事 {#replies}

| 名前 | 型 | 送るもの |
| --- | --- | --- |
| `http.text` | `string -> reply s` | ただのテキスト |
| `http.html` | `string -> reply s` | ページ |
| `http.json` | `string -> reply s` | JSON のテキスト |
| `http.sent` | `string -> string -> reply s` | `"text/css"` のような，ほかの種類のテキスト |
| `http.moved` | `string -> reply s` | ブラウザを別のパスに移す |
| `http.wrong` | `string -> reply s` | 要求のどこが間違っているかを伝える |
| `http.status` | `u32 -> reply s -> reply s` | ステータスを変えた返事 |
| `http.with_field` | `string -> string -> reply s -> reply s` | ヘッダーフィールドを 1 つ足した返事 |
| `http.keeping` | `s -> reply s -> reply s` | 返事と，次の要求のための新しい状態 |

## ページの関数 {#html}

| 名前 | 型 | すること |
| --- | --- | --- |
| `html.text` | `string -> () / html a` | 言葉．`<` はただの `<` になる |
| `html.class` | `string -> () / html a` | 外側の要素のクラス |
| `html.link` | `string -> (() -> b / (html a, e)) -> b / (html a, e)` | ブロックの付いたリンク |
| `html.image` | `string -> string -> () / html a` | 画像と，その説明 |
| `html.css` | `string -> () / html a` | ページのスタイルシート |
| `html.render` | `(() -> () / (html (), e)) -> string / e` | ブロックのマークアップ |
| `html.page` | `string -> (() -> () / (html (), e)) -> string / e` | 題名の付いた文書全体 |

`h1` から `h4`，`p`，`ul`，`ol`，`li`，`table`，`tr`，`td`，`section` などの要素は，メニューの例と同じようにブロックを受け取ります．

:::sources
[env.std.http](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/http.md) · [env.std.html](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/html.md)
:::
