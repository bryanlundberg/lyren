# Pages as programs

[Library modules of the next dialect](README.md)

With `env.std.html` a page is a function that says what stands on it. An element is a
block, a component is a function, and a click is a value of your own type.

```lyren
let env.core.mem.(ref)
let env.core.num.(u32)
let env.std.html
let env.std.html.(button, h1, html, li, progress, text, ul)
let env.std.io.(print)

let votes := (
  tea    : u32,
  coffee : u32,
)

let message := (
  | tea
  | coffee
)

let main :=
  | () -> html.play view change (votes (tea := 0, coffee := 0)) script |> print

let change : message -> ref votes -> votes :=
  | tea v    -> votes (..v, tea    := v.tea    + 1)
  | coffee v -> votes (..v, coffee := v.coffee + 1)

let view : ref votes -> () / html message :=
  | v ->
    with h1
      text "Tea or coffee?"
    with ul
      row "Tea"    tea    v.tea    (v.tea + v.coffee)
      row "Coffee" coffee v.coffee (v.tea + v.coffee)

let row : string -> message -> u32 -> u32 -> () / html message :=
  | name vote count all -> with li
    with button vote
      text "${name}"
    text " ${count} "
    progress count all

let script := """
  click Tea
  click Coffee
  """
```

It prints what a person reads at first and after each click:

```text
Tea or coffee?
[Tea] 0
[Coffee] 0
> click Tea
Tea or coffee?
[Tea] 1
[Coffee] 0
> click Coffee
Tea or coffee?
[Tea] 1
[Coffee] 1
```

## Blocks

`with` opens the block of an element, and each line below says one thing about it: an
attribute, a text or another element. An attribute counts for the element around it,
wherever it stands in the block.

A component is a function to `() / html message`. One whose buttons say nothing has the
type `() / html a` and fits into every page.

| Name | What it is |
| --- | --- |
| `text words` | Words, which are never markup |
| `h1` to `h4`, `p`, `ul`, `ol`, `li`, `main`, `section`, `table` and others | An element with a block |
| `button message` | A button with a block. Its message comes when somebody clicks it |
| `link place` | A link with a block |
| `image place words` | A picture, and the words for those who do not see it |
| `input name` | A field with a block. It answers with what stands in it |
| `progress done all` | A bar |
| `class`, `id`, `label`, `lang`, `placeholder`, `pressed`, `size` | Attributes |
| `rule selector looks`, `set property value` | The look of something |
| `trusted markup` | Markup of another program, as it is |

`input` answers, so a message is whole when its button is written:

```lyren
let env.core.mem.(ref)
let env.core.text.(string)
let env.std.html.(button, html, input, p, placeholder, text)

let message := (
  | greet string
)

let view : ref string -> () / html message :=
  | last ->
    with p
      text "Hello, ${last}!"
    let name := with (input "name") (placeholder "Ada")
    with button (greet name)
      text "Greet"
```

## What to do with a page

| Function | Result |
| --- | --- |
| `with render (view ())` | The markup |
| `with (html.page title) (view ())` | A whole document, with the rules of all components in its head, each once |
| `html.play view change start script` | What a person reads, after each `click NAME` and `type FIELD WORDS` |
| `html.seen markup` | What a person reads in markup of this library |

`render` and `page` take `html ()`, so a page with buttons that nobody would hear does
not check. A click finds the first button of that name: what is written on it, or its
`label`.

[env.std.http](http.md) sends a page to a browser:

```lyren
let env.core.mem.(ref)
let env.core.num.(u32)
let env.std.html
let env.std.html.(h1, html, text)
let env.std.http
let env.std.http.(get, missing, reply, request)

let main :=
  | () -> http.serve 8080 app 0

let app : request -> ref u32 -> reply u32 :=
  | (get "/") _ -> http.html (with (html.page "Hello") (view ()))
  | _ _         -> missing

let view : () -> () / html () :=
  | () -> with h1 (text "Hello")
```

## What cannot happen

- **A text becomes no markup.** `text` and every attribute write `&`, `<` and `>` as
  entities, attributes also both quotes. Only `trusted` writes a text as it is.
- **An address runs no program.** `link` and `image` keep `http`, `https`, `mailto`,
  `tel` and addresses without a scheme. Any other becomes `about:invalid`.
- **A look stays in its rule.** `rule` and `set` write nothing if a selector, a property
  or a value has a quote, a brace, a bracket, a semicolon, `<`, `@`, a backslash, a
  comment, `url(` or a parenthesis without its other one.

[attacks.lyr](../../../tests/next/html/attacks.lyr) puts hostile texts into each of
these places and compares the shape of the page with that of a harmless one.
[laws.lyr](../../../tests/next/html/laws.lyr) checks these laws for 1,331 texts:

- `seen (render (text s))` is `s`.
- The markup of two parts is that of the first and then that of the second.
- An attribute may stand anywhere in its block.

## Why a page is a block and no tree

A tree of elements would be a value that one could look into. It would hold its children
in a list, which needs storage. So every component would have `/ alloc, fail oom` in its
type, and so would whoever calls it. As a block it has `/ html message`, which says what
the page is about. The same view is also read in several ways: `render` collects its
markup, and `play` looks for the message of a button.

Two changes to the language would make a tree worth another look: sums that hold
themselves as elements of an array literal, as in `ul [li [text "a"]]`, and one name for
a row of several effects, which could hide the storage.

## Not there yet

- A page in a browser that changes after a click. That takes a third reader of the same
  view, which changes the document.
- Other events than a click, and fields other than one line of text.
- Media queries. And `seen` knows the five entities that are written here, no others.

## What it makes needless

In `lyren/std/web`, `web_text`, `web_raw` and `web_number` of `server.lyr` for new
programs. The site still uses them. Nothing is removed here.
