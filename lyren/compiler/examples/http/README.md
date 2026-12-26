# An HTTP server

[Examples](../README.md)

A server that keeps notes in memory, written in the [full dialect](../../../build/next.md)
to see how far the language carries a program of this kind. It speaks HTTP/1.1 with
connections that stay open, on 127.0.0.1 alone.

```text
$ lyr build --memory 1024 lyren/compiler/examples/http/server.lyr --out server
$ ./server 8080
http://127.0.0.1:8080/
```

```text
$ curl -d tea http://127.0.0.1:8080/notes
{"id":1,"text":"tea"}
$ curl http://127.0.0.1:8080/notes
[{"id":1,"text":"tea"}]
$ curl -X DELETE http://127.0.0.1:8080/notes/1
{"id":1,"text":"tea"}
```

`/nap` answers after a second. 32 of them at once take one second in all.

Four [workers](../../../generate/turns.md#tasks-on-other-workers) with eight seats each
serve 32 connections at a time. Workers share no memory, so one of them owns the notes. A
seat sends it the method, the path and the body of each request that is about notes, over a line of
[`env.std.channel`](../../../std/next/channel.md), and gets the finished reply. All other
requests stay with the worker of the seat.

Answers a second with 8 connections, on a machine with 4 cores that also ran the client,
the mean of three runs on 26 December 2026:

| Request | One worker | Four workers |
| --- | --- | --- |
| `/` | 22,000 | 67,000 |
| `/notes/1` | 17,000 | 19,000 |

A note is so little work that the way to another worker and back costs about as much. So
four workers answer hardly more of these than one, and need more than twice the time of the
processors for it. An owner pays off where most requests do not need it, or where each worker has more to do.

| File | What it holds | What it may do, by its types |
| --- | --- | --- |
| [message.lyr](message.lyr) | Requests and replies as values | Nothing, or `fail refusal` |
| [json.lyr](json.lyr) | JSON for the replies | Nothing |
| [notes.lyr](notes.lyr) | The notes, as a log in an arena | `state` |
| [app.lyr](app.lyr) | The routes | `state`, and no `net` or `async` |
| [desk.lyr](desk.lyr) | The way from the seats to the owner of the notes | `net`, `async`, `state` |
| [input.lyr](input.lyr) | The pieces that a client sent | `state` |
| [connection.lyr](connection.lyr) | Connections and their time limits | `net`, `async`, `state` |
| [server.lyr](server.lyr) | `main` | `io` as well |

[spec.lyr](spec.lyr) tests the answers without a connection, with `lyr test`.
[visit.lyr](visit.lyr) is a seat of the server and a client in one program. The
[transcript](transcript.txt) has both runs.

## What the language does here

- A failure of any function below `answer` is a reply. `refuse 404 "no such note"` stands
  where the note is missing, the row `fail refusal` carries it, and one `attempt refusal`
  takes it. A full heap goes past that `attempt`.
- A route is a sum, and one match takes route and method together. Without the arm for
  `nap` the checker names the missing case, `(post, nap, _)`.
- `u32 n` for a parsed number needs the guard before it. The slices of a body need theirs.
- `race` of a read and a pause is the time limit, and `join` of the seats is the
  concurrency of a worker. No seat needs a lock, since the row of `notes.read` admits no `async`.

## What gets in the way

Observed on 26 December 2026:

- **The program ends.** Its texts end with their owners, so they no longer fill its room.
  But the process linker gives each worker a budget of instructions. With `--memory 1024`
  the first worker stops with `Out of fuel after 5120 billion steps` after about 6,000,000
  answers of `/`, or 1,000,000 of `/notes/1`. The others go on without it if they do not
  need it, and clients that it had wait in vain.
- **The bytes of the requests stay until then**. `tcp.read_into` puts them in a vector
  instead, and a seat may keep one in an arena of its own while it waits. The server does
  not do so yet.
- **`tcp.accept` takes no handler with `state`.** That is unsupported `sync` for any function
  that waits and takes another one. So a seat asks the operations of the host itself, and
  the promise that a connection is closed is gone.
- **A cell takes no value from the heap** through a `ref` in native code. The log lies in
  a declared arena for that reason, which holds 1,000 entries and gets none back. So a
  removal needs an entry, too.
- **A connection stays open if its seat runs out of memory.** The seat should catch that and
  close it. But with one more `attempt` in `seat` the generator stops with `Out of fuel`.
- **A handler cannot be the store.** Its clauses may not fail, so they cannot allocate,
  and they hold no loan of a cell. A function with an open handler may not wait either.
- **The seats are counted in the source.** A `join` has a fixed number of children. One of
  six seats in `serve` stops the generator with `Out of fuel`. In a function of its own one
  of eight passes, and one of twelve does not.
- **A long chain of calls in one file is too deep.** The checker reads a function where it is
  first used, so with `main` on top it nests them all. The lint wants that order. When
  connection.lyr and server.lyr were one file, this reached the limit on depth.
- `fields (..old, keep := false)` is unsupported, so `taken` in message.lyr writes all
  fields of a record again.

It is no server for the open network: there is no TLS, no `Transfer-Encoding`, no answer
to `Expect`, and a client that sends its head byte by byte costs more than it should. A
request in more than 500 pieces ends its connection.
