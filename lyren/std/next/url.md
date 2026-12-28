# URLs and relative links

[Library modules in the full dialect](README.md)

[`env.std.net.url`](net/url.lyr) takes a URL or a link such as `../tea?q=green`
apart. Each text in the answer borrows from the input. Keep the input alive
through the last use of the parts. [Returning them from a local string](../../../tests/next/net/url/expired.lyr)
would let them outlive it.

```lyren
let env.std.net.url

let main :=
  | () -> (
    let source := "https://example.org/tea%2Fgreen?page=2#stock";
    match with (attempt url.problem) (url.parse source) with
      | ok parts -> log "${parts.path}"
      | err why  -> log "Bad URL at byte ${why.at}"
  )
```

This prints `/tea%2Fgreen`. A slash separates names and `%2F` belongs to one
name. [Decode](encoding.md#texts-inside-of-a-url) a name after finding its ends.

## What the reader gives

`parse : str -> parts / fail problem` needs no allocation and makes no connection.

| Field of `parts` | Type | In the example |
| --- | --- | --- |
| `scheme` | `option str` | `some "https"` |
| `server` | `option authority` | A server with host `example.org` and no user or port |
| `path` | `str` | `"/tea%2Fgreen"` |
| `query` | `option str` | `some "page=2"` |
| `fragment` | `option str` | `some "stock"` |

Only a colon before any `/`, `?` or `#` ends the scheme. A leading `//` after
the scheme or at the start of a link introduces a server. Its `user` and `port`
are each an `option str`. The `host` is a `str`, without the brackets of IPv6.
For `//u:p@[::1]:0080` these fields give `some "u:p"`, `some "0080"` and `"::1"`.

A missing query gives `none`. In `/tea?` it gives `some ""`. The same distinction
holds for the fragment, user and port. A question mark after the first `#`
belongs to the fragment. A space or a non-ASCII character may stand in the path,
query or fragment.

## Problems

`problem.what` names the [flaw](../../../tests/next/net/url/cases.lyr).
`problem.at` counts bytes from zero. The reader first checks the whole text
for control characters and bad escapes, then the scheme and server.

| Flaw | Offset |
| --- | --- |
| `control_character` | The byte below 32 or equal to 127 |
| `wrong_escape` | The `%` without two hexadecimal digits |
| `wrong_scheme` | The start of the text. A scheme starts with an ASCII letter and continues with letters, digits, `+`, `-` or `.` |
| `wrong_user` | The first byte the user field cannot hold |
| `wrong_host` | The offending byte, the opening bracket of an invalid IPv6 address, or the end of the server when a valid address lacks its closing bracket |
| `wrong_port` | The start of a nonempty port that is no decimal number from 0 to 65535 |
