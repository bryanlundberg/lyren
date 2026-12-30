# Handlers in Coda modules

[`lsp_parse`](../elaborate/handlers.md#how-it-works) leaves `ANSWERS` for a handler and
`REQUEST` for a request. [links.lyr](links.lyr) and [link_requests.lyr](link_requests.lyr)
lower them for Program mode, where each clause ends with `k`. [Futures, handlers and workers](suspension.md#2-handlers) has the
design for the rest.

## The word of the innermost link

A handler keeps a link in the frame of its function. A word of the request header, behind
that of the [provider](providers.md#the-word-of-the-provider-in-place), holds the address
of the innermost link in place, and 0 without a handler.

| Offset | Holds |
| --- | --- |
| 0 | The address of the link around this one, or 0 |
| 4 | The number of the handler in the module |
| 8 | The provider in place around the handler |
| 12 | A word for each clause, the address of what it captures or 0 |
| Behind them | The inputs that the handler keeps, each at its own alignment |

- `ANSWERS` runs the inputs from left to right, fills the link, writes its address into
  the word and lowers the computation without tail calls. Behind it the old word returns,
  and the inputs are read from the link again.
- A failure that leaves the computation writes the old word back and then drops the
  inputs. Both are entries among the [owners](drops.lyr), so they run in the reverse
  order of the handlers and scopes, and an `attempt` inside leaves them alone.
- No function gets an input for its handlers. So a function that puts a handler around a
  call of itself has one instance, and a function value finds the handlers around its call.

`with h (e)` for a function `h` is the call of `h` with a function of `e`. The parse
filter has made that function, and `link_apply_handlers` writes the call into the tree.

## A request

Each operation with its type has one function, `cl_ask_<n>`, which a request calls, also
as a tail call. It goes from link to link and chooses by the number whether the handler
has a clause for the operation. The checker accepts no request without a handler, so the
end of the list is a trap.

1. The word gets the link around the handler, and the provider that around it. So a clause
   asks the handlers outside of its own, and its boxes come from where the handler stands.
2. The clause takes its captures, the inputs in the link and those of the request. It is a
   function that is known at the call. It owns the inputs, so it drops what it does not
   pass on before the request comes back.
3. The new inputs go into the link, both words get back what they held, and the request
   returns the answer.

A request costs a step for each link between, and neither a block nor a slot. A second
operation with the same name in another module is another operation.

## Recursions

A handler calls its body, a body can ask, and a clause can install a handler. The calls
through function values go by type. So one handler around another with a body of the same
type is a cycle for the check of [recursions beside frames](recursion.md), and such a
program is lowered with `PR`, as the driver does after `unsupported recursion`. There
the functions of requests ask for room in the stack like a function value.

## What is refused

| Program | Verdict |
| --- | --- |
| A handler in a library or a world, which has no such header | `unsupported effects` |
| An operation that never comes back, `LOST`, and work behind `k`, `LATER` | `unsupported effects`, `unsupported expression` |
| A clause for an operation of the [host](coverage.md#operations-of-the-host) | `unsupported effects` |
| A vec, an array or a cell as an input of a handler or a request, since its elements lie in the frame of the clause | `unsupported memory` |
| An operation whose row has a type, as `get s`, in a function that is an instance | `unsupported generic` |

The [programs](../../tests/compiler/coda/next/handler_programs.txt) of suite 75 agree with
the evaluator, and `deep_links` of [deep_programs.txt](../../tests/compiler/coda/next/deep_programs.txt)
puts a handler around itself. `links_turns` uses up, returns and loses a box in the link
20,000 times in one page.
