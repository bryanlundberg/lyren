# An HTTP server

This program is a web server that counts votes for tea and coffee. The function `app` takes a request and gives the reply. The library `env.std.http` reads the requests, calls `app` and sends the replies.

:::hint How the server keeps the votes
The reply to a vote contains the new count, and the library gives this count to `app` with the next request. The program changes no variable.
:::

[Open the project](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/server)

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

## Run it {#run}

Build the program and start it. It tells you where it listens.

```text
$ lyr build lyren/examples/server/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

Vote from a second terminal. `-L` follows the reply to the new score, as a browser does after a form.

```text
$ curl http://127.0.0.1:8080/score
tea 0, coffee 0
$ curl -L -d tea http://127.0.0.1:8080/vote
tea 1, coffee 0
$ curl -d milk http://127.0.0.1:8080/vote
no milk here
```

## Test it without a network {#script}

`app` opens no port and writes no file, so a test can call it too. With this `main` in place of the first one, the program reads its requests from a text, one on each line. [script.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/examples/server/script.lyr) is that program:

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

`DELETE` and `/tea` have no line in `app`. The library answers them with 405 and 404.

## Routes {#routes}

Each line of `app` is a request on the left and its reply on the right. A `post` has a path and a body, and the pattern looks at both at once: `("/vote", "tea")` is a vote for tea, and `("/vote", other)` is a vote for anything else. Whatever no line takes is `missing`.

## State {#state}

A vote builds the next `votes` from the old one. `http.keeping v` puts it into the reply, and the library keeps it for the request that comes next. The line for `/score` only reads the votes, so it does not need `http.keeping`. The server answers one request after another, so no vote gets lost and the program needs no lock.

## What the library does {#library}

| Task | What the library does |
| --- | --- |
| The bytes of a request | Reads them, also when they come in pieces |
| The length of a reply | Counts it, and sends no body to a `HEAD` |
| 404 and 405 | Knows from `app` which paths and methods there are |
| Limits | Takes 8,192 bytes of a head, 65,536 of a body and 30 seconds for a request |
| Defenses | Refuses requests that two readers could read in two ways, and replies whose fields hold a line end |

:::sources
[env.std.http](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/http.md) · [The attacks that it is tested with](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/http/attacks.lyr)
:::
