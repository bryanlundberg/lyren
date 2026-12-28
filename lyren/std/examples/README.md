# Examples

Small programs that do a whole job with the [standard library](../README.md). Each
one holds its input, so it runs as it is:

```sh
lyr run lyren/std/examples/photos.lyr
```

| Program | What it does | Modules |
| --- | --- | --- |
| [feed](s0/feed.lyr) | Turns an RSS feed into a page, with whole links and without the ones that run a script | [xml](../encoding/README.md#xml), [html](../encoding/README.md#texts-inside-of-other-texts), [url](../net/README.md#urls), [template](../text/README.md#templates) |
| [guest_book](s0/guest_book.lyr) | Answers a request of HTTP that brings a form and a cookie | [http](../net/http/README.md), [cookie](../net/http/README.md#cookies), [query](../net/README.md#urls), [media](../encoding/mime/README.md), [template](../text/README.md#templates) |
| [login](s0/login.lyr) | Follows the answer of a server: the next request has the right target, host and cookie | [http](../net/http/README.md), [cookie](../net/http/README.md#cookies), [url](../net/README.md#urls) |
| [letter](s0/letter.lyr) | Lists the parts of a mail with their names, types and sizes | [multipart](../encoding/mime/README.md), [table](../text/README.md#tables) |
| [strangers](strangers.lyr) | Finds the addresses in a log that are in no allowed network | [regex](../regex/README.md), [address and block](../next/address.md) |
| [expenses](s0/expenses.lyr) | Adds up the rows of a CSV file by one of its columns | [csv](../encoding/README.md#tables), [digits](../num/README.md#numerals), [table](../text/README.md#tables) |
| [notes](s0/notes.lyr) | Turns lines of JSON into a table of Markdown and into CSV | [json](../encoding/README.md#json), [csv](../encoding/README.md#tables), [table](../text/README.md#tables) |
| [photos](photos.lyr) | Gives files a name that starts with their date, and tells of dates that do not exist | [regex](../regex/README.md), [calendar](../time/README.md#the-calendar), [path](../fs/path.md) |
| [ignored](ignored.lyr) | Applies the last matching ignore rule, as in the [S0 example](s0/ignored.lyr) | [pattern](../next/text.md#globs), [text](../next/text.md) |
| [setting](setting.lyr) | Changes the first matching setting or adds it, then shows a unified diff with one line of context | [diff](../next/diff.md), [text](../next/text.md) |

The programs in [s0](s0) read an empty input, as in
`lyr run lyren/std/examples/s0/feed.lyr < /dev/null`. The [S0 version of
setting](s0/setting.lyr) prints the same diff, including the final newline.

[transcript.txt](transcript.txt) and [s0/transcript.txt](s0/transcript.txt) have the
output of all of them. The
[tests of the command line](../../../.x/cli_tests.lyr) run them again and compare, so
write the new output into it after a change.
