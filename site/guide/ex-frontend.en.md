# An interactive frontend

A web page is a function of its state, and a click is a value. This page counts votes for tea and coffee, and nothing in it handles HTML as text.

:::hint Where is the JavaScript?
There is none. A click sends a form to the program, which counts the vote and shows the page again.
:::

[Open the project](https://github.com/ubugeeei-prod/lyren/tree/main/lyren/examples/frontend)

```lyren
// A poll as a web page. view says what stands on it, and change what a click does.
let env.core.mem.(ref)
let env.core.num.(u32)
let env.core.text.(string)
let env.std.html.(button, css, h1, html, li, progress, text, ul)
let env.std.html.live

let votes := (
  tea    : u32,
  coffee : u32,
)

let message := (
  | tea
  | coffee
)

let main :=
  | () -> votes (tea := 0, coffee := 0) |> live.serve 8080 "Tea or coffee?" view change

let change : message -> ref votes -> votes :=
  | tea v    -> votes (..v, tea    := v.tea    + 1)
  | coffee v -> votes (..v, coffee := v.coffee + 1)

let view : ref votes -> () / html message :=
  | v ->
    looks ()
    with h1
      text "Tea or coffee?"
    with ul
      row "Tea"    tea    v.tea    (v.tea + v.coffee)
      row "Coffee" coffee v.coffee (v.tea + v.coffee)

let row : string -> message -> u32 -> u32 -> () / html message :=
  | name vote count all -> with li
    with button vote
      text "${name}"
    progress count all
    text " ${count}"

let looks : () -> () / html a :=
  | () -> css """
    body     { font: 20px system-ui; margin: 4em auto; width: 20em }
    ul       { display: grid; gap: 1em; padding: 0 }
    li       { display: flex; align-items: center; gap: 1em }
    button   { font: inherit; padding: 0.4em; width: 6em }
    progress { accent-color: seagreen; flex: 1; height: 1em }
    """
```

## Run it {#run}

Build the program, start it, and open the address that it tells you.

```text
$ lyr build lyren/examples/frontend/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

Two buttons appear, each with a bar and a count. Click one, and the page shows the new votes. Only browsers on this computer reach the page, and all of them see the same votes.

## Click it without a browser {#script}

`view` and `change` know nothing of a browser, so a script can click too. Give the program this `main` instead. [script.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/examples/frontend/script.lyr) is that program:

```lyren
let env.std.html
let env.std.io.(print)

let main :=
  | () -> html.play view change (votes (tea := 0, coffee := 0)) script |> print

let script := """
  click Tea
  click Coffee
  click Tea
  click Milk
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
> click Tea
Tea or coffee?
[Tea] 2
[Coffee] 1
> click Milk
no button has this name
```

That is a test of the whole page, buttons included. Nobody defined a button for milk, and the script says so.

## Read the page {#view}

`with` opens an element, and the lines below it are what stands inside. `row` is a component: a function that is called once for tea and once for coffee. A component can take anything a function can take, here a name, a message and two numbers.

`css` takes a style sheet as you know it. It can stand next to what it belongs to, and the page has it once, however often a component is used.

## Follow a click {#click}

1. `button vote` says which `message` the button means. For the first row that is `tea`.
2. A click on it calls `change` with `tea` and the current votes.
3. `change` answers with the next votes. The old ones stay as they were.
4. `view` shows the page for the next votes.

The type `() / html message` says that a page can send a `message` and nothing else. A button with any other value does not compile.

## What the library does {#library}

| You never write | Because the library |
| --- | --- |
| `&lt;` for `<` | Escapes every text and every attribute |
| Closing tags | Closes an element where its block ends |
| Names that join a button to its code | Finds the message of the button that was clicked |
| Routes and forms | Makes the page one form and reads what comes back |
| Defenses | Refuses clicks that another site sends, and answers to no foreign host name |

:::sources
[env.std.html](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/std/next/html.md) · [The attacks that it is tested with](https://github.com/ubugeeei-prod/lyren/blob/main/tests/next/html/attacks.lyr) · [An HTTP server](/learn/ex-server/)
:::
