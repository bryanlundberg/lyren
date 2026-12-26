# A loopback HTTP server in Lyren

Send UTF-8 text to a local service to count its words and lines or echo it back.
The executable uses [env.std.net.tcp](../../std/next/tcp.md) in the
[full dialect](../../build/next.md). It binds only to `127.0.0.1`.

## Build and run

With a current workspace `lyr`, run these commands from the repository root.
The first test uses no sockets. The last command opens the listener.

```text
lyr test lyren/examples/server/spec.lyr
lyr build --memory 256 lyren/examples/server/main.lyr --out .work/server
.work/server 8080
```

Omit the port for 8080 or use 0 to ask the OS for a free port. The first line
on stdout gives the actual URL. Stop the server with Ctrl-C. Invalid arguments
exit with status 2. A failed listen, port lookup, startup message or accept
exits with status 1.

Try these requests from a second terminal with the port shown at startup.
The curl options skip local configuration and bypass proxies.

```text
$ curl -q --noproxy '*' -i http://127.0.0.1:8080/health
HTTP/1.1 200 OK
Content-Type: text/plain; charset=utf-8
Content-Length: 3
Connection: close

ok
$ curl -q --noproxy '*' --data-binary 'tea and 猫' http://127.0.0.1:8080/stats
{"bytes":11,"words":3,"lines":1}
$ curl -q --noproxy '*' --data-binary 'hello' http://127.0.0.1:8080/echo
hello
```

| Method | Path | Result |
| --- | --- | --- |
| GET, HEAD | `/` | Short usage guide |
| GET, HEAD | `/health` | `ok` followed by LF |
| POST | `/echo` | Original bytes, with no extra newline |
| POST | `/stats` | JSON with byte, word and line counts |

Words are runs separated by ASCII whitespace. LF ends a line, including an
empty one. A final unterminated line counts too. Empty text has zero lines.
Routes ignore the query string and match the path literally. Unknown paths
give 404. Other methods on known paths give 405 and an `Allow` field. HEAD
keeps the representation length and omits the body, including on errors.

## How a request moves through the server

1. [main.lyr](main.lyr) selects a port and accepts one peer at a time.
   [connection.lyr](connection.lyr) runs the exchange against a ten-second
   timer inside the accept callback. Returning closes the stream.
2. [exchange.lyr](exchange.lyr) receives the accumulated bytes. While looking
   for CRLF CRLF it revisits only the last three bytes of the previous read.
   Once [request.lyr](request.lyr) has parsed the head, the next read asks
   only for the missing body bytes. A phase keeps offsets and owned strings
   so growing the vector cannot invalidate a retained slice.
3. [routes.lyr](routes.lyr) handles the complete body.
   [response.lyr](response.lyr) writes the status, fields and body as one
   string. TCP writes all of it or reports an error. The server closes after
   one reply and discards any pipelined bytes.

## Assembly order

The driver follows the imports beside the entry file. No workspace member
or external packages are needed. To assemble a unit for the native filters,
join the following files in order, with LF between files. All names below
have the extension `.lyr`. Keep the closing `let env.module` declarations
and use exactly one entry file, last.

1. From `lyren/std/next` take `host`, `num`, `parse`, `text`, `text/ascii`.
2. From that same directory take `net/tcp` for the server or loopback test,
   or `testing` for the offline suite.
3. From this directory take `request`, `response`, `routes`, `exchange`.
4. For the server append `connection`, `main`. For the socket test append
   `connection`, `loopback`. For the offline suite append only `spec`.

The [generator](../../generate/README.md) takes the parsed tree, declaration
table and settled types. For a native executable, use its
[program runtime](../../generate/program.md) and the wide process binder.

## Tests and limits

[spec.lyr](spec.lyr) checks exact replies, fragmented inputs, malformed
requests, byte limits and EOF. The optional [loopback test](loopback.lyr)
opens an ephemeral port, joins a client with the real connection callback,
and checks a multibyte echo in small reads through EOF. Run it only where
local TCP is permitted. Success is silent with exit status 0.

```text
lyr exec --native --memory 256 lyren/examples/server/loopback.lyr
```

To check timeout and recovery on the same listener, allow 15 seconds for
both exchanges. The first client declares four bytes, sends the three bytes
of `猫` and keeps its write side open. The test requires EOF without a reply
and at least ten seconds on the monotonic clock from just before accept.
A second connection declares three bytes and must receive the exact echo
through EOF. An early close, a read error or a failed echo exits with status 1.
An unknown option exits with status 2.

```text
lyr exec --native --memory 256 lyren/examples/server/loopback.lyr -- --timeout
```

This is a teaching example with a deliberately small HTTP/1.1 subset.

- Use CRLF, one nonempty Host field and a visible ASCII path starting with
  a slash. Methods and field names accept ASCII letters, digits and hyphens.
  Host is checked for presence and visible text, without authority parsing.
- The head may contain 100 fields and at most 8,192 bytes including the
  terminator (431). Bodies must be UTF-8 and at most 16,384 bytes (413).
  POST requires Content-Length (411). Duplicate or malformed lengths,
  invalid UTF-8 and premature EOF on a partial request give 400.
- Transfer-Encoding gives 501 and Expect gives 417. There is no TLS,
  keep-alive, percent decoding or form decoding. A stalled client occupies
  the only slot until timeout. Timeouts, failed reads or writes and allocation
  failures end the exchange without attempting another reply.
- The native process has a finite instruction budget. See the
  [native program limits](../../build/next.md#native-programs).
