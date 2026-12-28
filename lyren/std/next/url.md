# URLs

[Library modules of the next dialect](README.md)

`env.std.net.url` takes a URL or a link such as `../logo.png` apart, by RFC 3986.
`parse` reads the text once and lends each part from it, so no part is a new text.

```text
$ cat page.lyr
// The parts of a URL in front of its fragment, each one that is missing as -.
let env.std.net.url

let main : () -> () / log :=
  | () -> (
    about "https://shop.example/books/list?page=2#top";
    about "foo://example.com:8042/over/there?name=ferret#nose";
    about "http://u@[2001:db8::7]:/c=GB?one";
    about "../img/a b.png";
    about "http://a b/";
    about "a%"
  )

let about : str -> () / log :=
  | source -> match with (attempt url.problem) (url.parse source) with
    | ok it -> log "${word it.scheme} ${place it.server} [${it.path}] ${word it.query}"
    | err why -> log "${source} ${url.message why}"

let word : option str -> str :=
  | some it -> it
  | none    -> "-"

let place : option url.server -> string :=
  | some it -> "${word it.user}@${it.host}:${word it.port}"
  | none    -> "-"
$ lyr exec page.lyr
https -@shop.example:- [/books/list] page=2
foo -@example.com:8042 [/over/there] name=ferret
http u@2001:db8::7: [/c=GB] one
- - [../img/a b.png] -
http://a b/ has no name or address of a host at offset 8
a% has a % without two hexadecimal digits behind it at offset 1
value ()
```

| Name | Answer |
| --- | --- |
| `parse text` | A `url`, or it fails with a `problem`, which is a `flaw` and the offset where it stands |
| `url` | `scheme`, `server`, `path`, `query` and `fragment`. The path is a `str`, each other part an `option` |
| `server` | `user`, `host` and `port`. The host of `[::1]` is `::1` |
| `message problem` | The problem in words |

- A part that is missing differs from an empty one. `http://a?` has an empty query and
  `http://a` has none. `http://a:/` has an empty port.
- A part stands as it was written, with its percent signs, since `%2F` in a path is no
  `/`. [percent.text](encoding.md#texts-inside-of-a-url) gives the meaning of one
  segment.
- A space and a character above 127 can stand in the path, the query and the fragment,
  as people type them. The server takes neither.
- `parse` refuses a control character, a `%` without two hexadecimal digits, a `:`
  behind something that is no scheme, a second `@`, an address in brackets that is not
  of IPv6, and a port above 65535. A text with a line break can thus not add a line to a
  request, and no second `@` hides the host behind another name.
- A `\` is a character of the path, as the RFC has no other meaning for it. Browsers
  read it as a `/`, so they take `/\evil.example` to the host `evil.example`, and
  `parse` gives a path without a server. A program that lets a link through because
  it has no server refuses a `\` in the path too.
- The parts live as long as the text. A program that keeps them longer copies them.

```text
the parts of parse t in their order, each with its sign, are t
```

A [program](../../../tests/next/net/url/url_laws.lyr) tries four laws on 15 texts.
Among them: no part holds a sign that ends it.

The regular expression of appendix B of the RFC, run by Python, gives the parts of the
right texts of the [cases](../../../tests/next/net/url/cases.lyr). The texts that are
wrong, with their offsets, are those of the [library in S0](../net/README.md#urls). The
[transcript](../../../tests/next/net/url/transcript.txt) runs them with the evaluator
and as a native program, and ends with the error for bytes in the place of a text.

The module does not join parts, follow a link or read the pairs of a query yet. The
library in S0 does.
