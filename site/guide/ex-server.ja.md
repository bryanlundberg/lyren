# Web サーバー

HTTP/1.1 の接続を 1 本使って，赤と青の人気投票をします．どちらかに投票して，途中経過を見てみましょう．Playground では入力欄がクライアントの役割を果たし，出力欄に応答が順に並びます．

:::hint redPOST のどこからが次のリクエスト？
直前のリクエストが指定した本文の長さは 3 バイトです．`r`，`e`，`d` と数えたら，次の `P` はもう新しいメソッドの先頭です．
:::

リクエストのバイト列を受け取り，ルートを選んで HTTP 応答を返します．[プロジェクトを開く](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/server)

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, put, size)

// One HTTP/1.1 connection carries one poll. Reuse the line buffer for bodies.
let line := (
  | ended
  | broken
  | too_long
  | ready u32
)

let action := (
  | show_score
  | cast_vote
  | wrong_method bytes
  | reject       u32
)

let absent := 4294967295

let main :=
  | () -> serve (alloc 512) 0 0

let serve : bytes -> u32 -> u32 -> u32 :=
  | buf red blue -> match read_line buf 0 with
    | ended    -> 0
    | broken   -> fail buf false 400
    | too_long -> fail buf false 414
    | ready n  -> (
      let (head, a) := request buf n;
      let next := handle buf red blue head;
      match a with
        | reject code    -> (match code with
          | 400 -> fail buf head 400
          | _   -> next a)
        | wrong_method _ -> next a
        | show_score     -> next a
        | cast_vote -> next a
    )

let read_line : bytes -> u32 -> line :=
  | buf i -> (
    let b := read 0;
    match b with
      | 4294967295 when i = 0 -> ended
      | 4294967295            -> broken
      | 10 -> ready i
      | 13 -> (match read 0 with
        | 10 -> ready i
        | _  -> broken)
      | _ when i = size buf -> too_long
      | _ when printable b  -> (
        let _ := put (buf, i, b);
        read_line buf (i + 1)
      )
      | _                   -> broken
  )

let printable : u32 -> bool :=
  | c -> match c with
    | 9 -> true
    | _ -> c - 32 < 95

let fail : bytes -> bool -> u32 -> u32 :=
  | buf head code -> reply buf code 0 0 head true (reject code)

// The final cursor is Content-Length, even when HEAD omits the body.
let reply : bytes -> u32 -> u32 -> u32 -> bool -> bool -> action -> u32 :=
  | buf code red blue head close a -> (
    let label := status code;
    let end   := match code with
      | 200 -> (
        let r := digits buf (append buf 0 bytes "red=" 0) red;
        digits buf (append buf r bytes " blue=" 0) blue
      )
      | _   -> append buf 0 label 0;
    let _ := put (buf, end, 10);
    let _ := send_text bytes "HTTP/1.1 ";
    let _ := send_text label;
    let _ := send_text bytes "\r\nContent-Type: text/plain\r\nContent-Length: ";
    // Leave the first 64 bytes for the body, including its final LF.
    let limit := digits buf 64 (end + 1);
    let _     := send_bytes buf 64 limit;
    let _     := match code with
      | 405 -> (match a with
        | wrong_method methods -> (
          let _ := send_text bytes "\r\nAllow: ";
          send_text methods
        )
        | reject _   -> 0
        | cast_vote  -> 0
        | show_score -> 0)
      | _   -> 0;
    let _ := match close with
      | true  -> send_text bytes "\r\nConnection: close"
      | false -> 0;
    let _ := send_text bytes "\r\n\r\n";
    match head with
      | true  -> 0
      | false -> send_bytes buf 0 (end + 1)
  )

let status : u32 -> bytes :=
  | code -> match code with
    | 200 -> bytes "200 OK"
    | 404 -> bytes "404 Not Found"
    | 405 -> bytes "405 Method Not Allowed"
    | 411 -> bytes "411 Length Required"
    | 413 -> bytes "413 Content Too Large"
    | 414 -> bytes "414 URI Too Long"
    | 417 -> bytes "417 Expectation Failed"
    | 422 -> bytes "422 Unprocessable Content"
    | 431 -> bytes "431 Request Header Fields Too Large"
    | _   -> bytes "400 Bad Request"

let digits : bytes -> u32 -> u32 -> u32 :=
  | buf i x -> (
    let j := match x / 10 with
      | 0 -> i
      | _ -> digits buf i (x / 10);
    let _ := put (buf, j, 48 + x % 10);
    j + 1
  )

let append : bytes -> u32 -> bytes -> u32 -> u32 :=
  | buf i s j -> match j = size s with
      | true  -> i
      | false -> (
        let _ := put (buf, i, get (s, j));
        append buf (i + 1) s (j + 1)
      )

let send_text : bytes -> u32 :=
  | s -> send_bytes s 0 (size s)

let send_bytes : bytes -> u32 -> u32 -> u32 :=
  | buf i n -> match i = n with
    | true  -> 0
    | false -> (
      let _ := write (get (buf, i));
      send_bytes buf (i + 1) n
    )

let request : bytes -> u32 -> (bool, action) :=
  | buf n -> (
    let m    := find buf 0 n 32;
    let head := same buf 0 m bytes "HEAD";
    let bad  := (head, reject 400);
    match m with
      | 0 -> bad
      | _ when m + 1 < n -> (
        let stop := find buf (m + 1) n 32;
        match stop with
          | _ when stop = n -> bad
          | _ when get (buf, m + 1) = 47 -> (
            let path_end := find buf (m + 1) stop 63;
            match token buf 0 m with
              | false -> bad
              | true  -> match target buf (m + 1) stop with
                | false -> bad
                | true  -> match same buf (stop + 1) n bytes "HTTP/1.1" with
                  | false -> bad
                  | true  -> (head, route buf m path_end head)
          )
          | _                            -> bad
      )
      | _                -> bad
  )

let find : bytes -> u32 -> u32 -> u32 -> u32 :=
  | buf i n sep -> match i with
    | _ when i = n              -> n
    | _ when get (buf, i) = sep -> i
    | _                         -> find buf (i + 1) n sep

let same : bytes -> u32 -> u32 -> bytes -> bool :=
  | buf lo hi word -> match hi - lo = size word with
      | true  -> equal_at buf lo word 0
      | false -> false

// All spans are half open. Never compare bytes left over from a longer line.
let equal_at : bytes -> u32 -> bytes -> u32 -> bool :=
  | buf start word i -> match i with
      | _ when i = size word -> true
      | _ when get (buf, start + i) = get (word, i) ->
        equal_at buf start word (i + 1)
      | _                                           -> false

let token : bytes -> u32 -> u32 -> bool :=
  | buf i n -> match i = n with
    | true  -> true
    | false -> (
      let c := get (buf, i);
      match c with
        | _ when c - 65 < 26 -> token buf (i + 1) n
        | _ when c - 97 < 26 -> token buf (i + 1) n
        | _ when c - 48 < 10 -> token buf (i + 1) n
        | 45                 -> token buf (i + 1) n
        | _                  -> false
    )

let target : bytes -> u32 -> u32 -> bool :=
  | buf i n -> match i with
    | _ when i = n             -> true
    | _ when get (buf, i) < 33 -> false
    | _ when get (buf, i) = 35 -> false
    | _                        -> target buf (i + 1) n

let route : bytes -> u32 -> u32 -> bool -> action :=
  | buf m path_end head -> (
    let path := same buf (m + 1) path_end;
    match m with
      | _ when path bytes "/score" -> (match head with
        | true  -> show_score
        | false -> match same buf 0 m bytes "GET" with
          | true  -> show_score
          | false -> wrong_method bytes "GET, HEAD")
      | _ when path bytes "/vote"  -> (match same buf 0 m bytes "POST" with
        | true  -> cast_vote
        | false -> wrong_method bytes "POST")
      | _                          -> reject 404
  )

// Consume the entire body even for 404 and 405 before looking for another line.
let handle : bytes -> u32 -> u32 -> bool -> action -> u32 :=
  | buf red blue head a -> (
    let (error, len, close) := fields buf 0 absent false false;
    let n := match len = absent with
      | true  -> 0
      | false -> len;
    let missing := match a with
      | cast_vote      -> len = absent
      | show_score     -> false
      | wrong_method _ -> false
      | reject _       -> false;
    match error with
      | 0 when missing -> fail buf head 411
      | 0 -> (match body buf 0 n with
        | false -> fail buf head 400
        | true  -> (
          let (code, r, b) := apply a buf n red blue;
          let _ := reply buf code r b head close a;
          match close with
            | true  -> 0
            | false -> serve buf r b
        ))
      | _ -> fail buf head error
  )

// Return an error code, the declared length and whether to close.
let fields : bytes -> u32 -> u32 -> bool -> bool -> (u32, u32, bool) :=
  | buf count len host close -> (
    let bad := (400, 0, true);
    match read_line buf 0 with
      | ended    -> bad
      | broken   -> bad
      | too_long -> (431, 0, true)
      | ready n  -> match n with
        | 0 -> (match host with
          | true  -> (0, len, close)
          | false -> bad)
        | _ when count = 32 -> (431, 0, true)
        | _ -> (
          let k := find buf 0 n 58;
          match k with
            | 0            -> bad
            | _ when k = n -> bad
            | _ when token buf 0 k -> (
              let _    := fold buf 0 k;
              let name := same buf 0 k;
              let lo   := left buf (k + 1) n;
              let hi   := right buf lo n;
              let more := fields buf (count + 1);
              match k with
                | _ when name bytes "transfer-encoding" -> bad
                | _ when name bytes "expect"            -> (417, 0, true)
                | _ when name bytes "host" -> (match lo with
                  | _ when host    -> bad
                  | _ when lo = hi -> bad
                  | _              -> more len true close)
                | _ when name bytes "content-length" -> (
                  let amount := length buf lo hi 0;
                  match amount with
                    | 4294967295          -> bad
                    | _ when lo = hi      -> bad
                    | _ when 32 < amount  -> (413, 0, true)
                    | _ when len = absent -> more amount host close
                    | _                   -> bad
                )
                | _ when name bytes "connection"     -> (
                  let _ := fold buf lo hi;
                  match lo with
                    | _ when same buf lo hi bytes "close"      -> more len host true
                    | _ when same buf lo hi bytes "keep-alive" -> more len host close
                    | _                                        -> bad
                )
                | _                                  -> more len host close
            )
            | _                    -> bad
        )
  )

// Only header names and Connection options need case folding.
let fold : bytes -> u32 -> u32 -> u32 :=
  | buf i n -> match i = n with
    | true  -> 0
    | false -> (
      let c := get (buf, i);
      let _ := match c - 65 < 26 with
        | true  -> put (buf, i, c + 32)
        | false -> c;
      fold buf (i + 1) n
    )

let left : bytes -> u32 -> u32 -> u32 :=
  | buf i n -> match i with
    | _ when i = n                -> n
    | _ when space (get (buf, i)) -> left buf (i + 1) n
    | _                           -> i

let space : u32 -> bool :=
  | c -> match c with
    | 9  -> true
    | 32 -> true
    | _  -> false

let right : bytes -> u32 -> u32 -> u32 :=
  | buf i n -> match n with
    | _ when n = i -> i
    | _ when space (get (buf, n - 1)) -> right buf i (n - 1)
    | _                               -> n

// Cap the accumulator before another multiplication can overflow.
let length : bytes -> u32 -> u32 -> u32 -> u32 :=
  | buf i n acc -> match i with
    | _ when i = n -> acc
    | _ -> (
      let digit := get (buf, i) - 48;
      match digit with
        | _ when 9 < digit -> absent
        | _ when 32 < acc  -> length buf (i + 1) n 33
        | _                -> length buf (i + 1) n (acc * 10 + digit)
    )

let body : bytes -> u32 -> u32 -> bool :=
  | buf i n -> match i = n with
    | true  -> true
    | false -> (
      let b := read 0;
      match b with
        | 4294967295 -> false
        | _ -> (
          let _ := put (buf, i, b);
          body buf (i + 1) n
        )
    )

let apply : action -> bytes -> u32 -> u32 -> u32 -> (u32, u32, u32) :=
  | a buf n red blue -> match a with
    | reject code    -> (code, red, blue)
    | wrong_method _ -> (405,  red, blue)
    | show_score     -> (200,  red, blue)
    | cast_vote -> match n with
      | _ when same buf 0 n bytes "red"  -> (200, red + 1, blue)
      | _ when same buf 0 n bytes "blue" -> (200, red, blue + 1)
      | _                                -> (422, red, blue)

```

:::play ex-server
Playground で開く
:::

## 投票してみる {#run}

用意された入力のまま実行します．最初に両方とも 0 票であることを確認してから，3 票を投じます．`pink` を送った後の得票数に注目してください．最後の 2 回は `HEAD` と `GET` で同じ集計結果を問い合わせます．

```text
HTTP/1.1 200 OK
Content-Type: text/plain
Content-Length: 13

red=0 blue=0
HTTP/1.1 200 OK
Content-Type: text/plain
Content-Length: 13

red=1 blue=0
HTTP/1.1 422 Unprocessable Content
Content-Type: text/plain
Content-Length: 26

422 Unprocessable Content
HTTP/1.1 200 OK
Content-Type: text/plain
Content-Length: 13

red=1 blue=1
HTTP/1.1 200 OK
Content-Type: text/plain
Content-Length: 13

HTTP/1.1 200 OK
Content-Type: text/plain
Content-Length: 13
Connection: close

red=1 blue=1
```

## リクエストの境界を見つける {#framing}

`read_line` は CRLF に加えて，Playground で入力しやすいように LF も受け付けます．ヘッダーの後の空行を読むと，そこからはバイト数を数えます．入力の最後の空行も残してください．`red` の後に改行を入れて本文の長さを変えずにおくと，その改行は次のリクエストの一部になります．

`request` は先頭行を 2 つの空白で区切り，バージョンを確認します．`route` は最初の `?` までをパスとして扱うので，`/score?final` は `/score` と同じ処理になります．ここで処理の種類を保存しておけば，`fields` がヘッダーを 1 行読むたびに同じ 512 バイトのバッファを上書きしても困りません．

この例では簡単な名前のヘッダーを 32 個まで受け付けます．値が空でない `Host` が 1 つ必要です．`Content-Length` は 1 つだけ指定でき，値は十進数で最大 32 バイトです．投票時に長さを省くと `411` が返ります．長さの重複，本文の途中での入力終了，`Transfer-Encoding` の指定には `400` を返して接続を閉じます．次のリクエストの先頭を確実に見つけられないためです．

## 得票数を引き継ぐ {#state}

`POST /vote` の本文には `red` か `blue` をそのまま書きます．得票数を変えるのは `apply` だけです．戻り値はステータスと 2 色の得票数です．`handle` はこの結果を使って `reply` で応答し，接続を続ける場合は得票数を次の `serve` に渡します．実行し直すと両方とも 0 票に戻ります．

本文を読み切っても色が無効なら `422`，未知のパスなら `404`，メソッドが違えば `405` と使えるメソッドの一覧を返します．どの場合も `body` が指定されたバイト数を読み終えているので，接続を続けられます．

## 応答の長さを測る {#response}

`append` と `digits` は次に書き込める位置を返します．`red=1 blue=1` は 12 バイトで，末尾の LF を足すと 13 バイトです．ステータス行とヘッダーの各行は CRLF で終わり，本文の長さには含めません．`HEAD /score` では `reply` が `GET` と同じ長さを計算して，本文の出力を省きます．空行の直後に次のステータス行が来るところを確認しましょう．

## ホストの通信路につなぐ {#transport}

手元で試すには，ネイティブのプロセスに 2 本のパイプをつなぎます．ホストは標準入力にリクエストを書き込みながら，並行して標準出力を読み取ります．ホストに接続済みのストリームがあれば，受け取ったバイト列を入力側のパイプに渡し，出力側のバイト列をそのまま送り返せます．接続ごとにプロセスを 1 つ起動します．この例自体はソケットを開きません．

応答はその都度転送します．入力待ちに入る前に出力を送り出す実行環境を使ってください．クライアントが送信を終えたら，入力側を閉じて出力を最後まで読みます．`Connection: close` を受け取ると，プログラムは応答を返して終了します．タイムアウトの管理とストリームの切断はホストが担当します．扱える構文が限られるので，信頼できるローカルの通信路で試してください．

## 1 票を変えてみる {#try}

入力の `pink` を `blue` に変えます．どのヘッダーを書き換える必要がありますか？ 最後の応答はどうなるでしょうか？

:::answer 答えを確認する
どちらも 4 バイトなのでヘッダーはそのままです．3 番目の応答は `200 OK` になります．最後の本文は `red=1 blue=2` と末尾の LF で，長さは 13 バイトのままです．
:::

## 参照資料 {#sources}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
