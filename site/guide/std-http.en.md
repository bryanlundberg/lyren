# Web pages and HTTP

This page writes a menu in HTML, answers requests with texts and sends a page to a browser.

## Write a page {#page}

Save this as `menu.lyr`.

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

An element such as `h1` opens a block. The lines below it say what stands in the element. `row` is a function that makes one line of the menu, and `menu` calls it twice.

`text` writes `&` and `<` so that a browser shows them. A name that a person has typed cannot add markup to the page.

## Answer requests {#answer}

A server is a function from a request to a reply. `http.play` calls it with the requests of a text, so this program needs no network.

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

Each clause of `app` answers one path. `query "name"` reads the value behind the `?` in the address. It may be missing, so it is an [option](/learn/std-option/). `missing` answers with the status 404.

The second input of `app` is the state of the server. This one has none, so its state is `()`.

## Send a page {#site}

`html.page` makes a whole document with a title, and `http.html` sends it.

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

## Listen on a port {#port}

Save the program as `serve.lyr` with this `main`. `http.at_localhost` answers only requests that name this computer.

```lyren
let main :=
  | () -> http.serve 8080 (http.at_localhost 8080 app) ()
```

Start it with `lyr exec --native serve.lyr` and open `http://localhost:8080/`. The program runs until you stop it with Ctrl+C.

[An HTTP server](/learn/ex-server/) keeps votes in its state. [An interactive frontend](/learn/ex-frontend/) has buttons, and a click calls a function of the program.

## Replies {#replies}

| Name | Type | What it sends |
| --- | --- | --- |
| `http.text` | `string -> reply s` | A plain text |
| `http.html` | `string -> reply s` | A page |
| `http.json` | `string -> reply s` | A text in JSON |
| `http.sent` | `string -> string -> reply s` | A text of another kind, such as `"text/css"` |
| `http.moved` | `string -> reply s` | Sends the browser to another path |
| `http.wrong` | `string -> reply s` | Says what is wrong with the request |
| `http.status` | `u32 -> reply s -> reply s` | The same reply with another status |
| `http.with_field` | `string -> string -> reply s -> reply s` | The same reply with one more header field |
| `http.keeping` | `s -> reply s -> reply s` | The reply, and a new state for the next requests |

## Functions for pages {#html}

| Name | Type | What it does |
| --- | --- | --- |
| `html.text` | `string -> () / html a` | Words, in which a `<` is only a `<` |
| `html.class` | `string -> () / html a` | The class of the element around it |
| `html.link` | `string -> (() -> b / (html a, e)) -> b / (html a, e)` | A link with a block |
| `html.image` | `string -> string -> () / html a` | A picture and the words for it |
| `html.css` | `string -> () / html a` | A style sheet for the page |
| `html.render` | `(() -> () / (html (), e)) -> string / e` | The markup of a block |
| `html.page` | `string -> (() -> () / (html (), e)) -> string / e` | A whole document with a title |

The elements `h1` to `h4`, `p`, `ul`, `ol`, `li`, `table`, `tr`, `td`, `section` and others all take a block, as in the menu.

:::sources
[env.std.http](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/http.md) · [env.std.html](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/html.md)
:::
