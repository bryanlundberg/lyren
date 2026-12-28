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
| `css sheet` | A style sheet, which the page has once however often it is said |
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
| `with (html.page title) (view ())` | A whole document, with the style sheets of all components in its head, each once |
| `html.play view change start script` | What a person reads, after each `click NAME` and `type FIELD WORDS` |
| `html.seen markup` | What a person reads in markup of this library |
| `live.serve port title view change start` | [A page in a browser](#a-page-that-people-use) |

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

## A page that people use

`env.std.html.live` puts a view behind a port. The program stays the same as for `play`,
only `main` is another one:

```lyren
let env.core.mem.(ref)
let env.core.num.(u32)
let env.std.html.(button, html, text)
let env.std.html.live

let message := (
  | more
)

let main :=
  | () -> live.serve 8080 "Counter" view change 0

let change : message -> ref u32 -> u32 :=
  | more n -> n + 1

let view : ref u32 -> () / html message :=
  | n -> with button more
    text "${n} clicks"
```

The page is one form, so no script runs in the browser. A click sends the name of the
button and the fields, `change` makes the next state, and the browser loads the page
again. `live.app` is the same as a program of `env.std.http`, for `http.play` and for a
server with more pages. It answers to every name, see
[at_hosts](http.md#which-names-it-answers-to).

- All who open the page share one state, which is gone when the program ends.
- Two buttons with one name are one button, the first. Give them different words or a
  `label`.
- A click goes by the name of its button and counts for the state of now. If somebody
  else has changed the state since the page was shown, the button may mean another
  message. If it is gone, nothing changes and the browser shows the page as it is now.
- A field whose name starts with a colon has one more in the markup, since `:click` is
  the name of the button in the form.
- `live.serve` is for the browsers of this computer. It listens at 127.0.0.1 and answers
  to `localhost`, `127.0.0.1` and `[::1]` with its own port. Any other name in `Host`
  gets 421, so no site can make its own name lead here.
- `live.serve_at "0.0.0.0" 8080 ["tea.example:8080"] title view change start` lets others
  in, and says at which names.
- A form on a page of another site gets 403. The browser says where a form comes from in
  `Sec-Fetch-Site` or `Origin`.

## What cannot happen

- **A text becomes no markup.** `text` and every attribute write `&`, `<` and `>` as
  entities, attributes also both quotes. Only `trusted` writes a text as it is.
- **An address runs no program.** `link` and `image` keep `http`, `https`, `mailto`,
  `tel` and addresses without a scheme. Any other becomes `about:invalid`.
- **A style sheet stays in its element.** `css` writes each `<` as `\3c `, which is how
  CSS escapes it, so no text ends the element. What stands in `${…}` is still CSS. It can
  add rules and load pictures from anywhere, so a text from outside never belongs there.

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

- A page that changes in the browser without loading again. That takes another reader of
  the same view, which changes the document.
- Other events than a click, and fields other than one line of text.
- `<` as a comparison in a style sheet. Write `@media (max-width: 40em)` and not
  `@media (width < 40em)`.
- `seen` knows the five entities that are written here, no others.

## What it makes needless

In `lyren/std/web`, `web_text`, `web_raw` and `web_number` of `server.lyr` for new
programs. The site still uses them. Nothing is removed here.
