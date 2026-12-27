# Lyren in Markdown

`lyr fmt` also takes pages whose names end in `.md`, with the same options as for a
[source](README.md). It lays out the blocks of Lyren code and leaves every other byte
of the page alone. [markdown.lyr](markdown.lyr) has the code.

A block starts at a fence of three or more backquotes or tildes with the word `lyren`
behind it. The dialect is the one of the folder, as for a source there. One more word
on the fence says otherwise:

| Fence | The block |
| --- | --- |
| `lyren` | is laid out in the dialect of the folder |
| `lyren full` | is laid out in the full dialect |
| `lyren s0` | is laid out in S0 |
| `lyren verbatim` | keeps its bytes, for a page about odd layouts |

A block in a list stands behind the spaces of its fence and keeps them. An error names
the line of the page.

A formatter reads whole declarations, and a page often shows a few steps out of a
function. Steps with a `;` behind them, or with spaces in front of the first, are laid
out as the body of a function and put back at their column:

```lyren s0
let xs   := [1, 2];
let part := sum xs;
part + 1
```

The [page of the suite](../../tests/usage/pages/plain.md) has a block of each kind, and
the [transcript](../../tests/usage/transcript.txt) shows what comes out.
