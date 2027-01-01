# Worlds of a source

What [World mode](README.md#world-mode) of `next_coda` puts into a module for a component.
[world.lyr](world.lyr) writes the world of the source, and
[world_border.lyr](world_border.lyr) builds the functions around those that need one.

- A `{pub}` declaration of the final module is offered if WIT has its types: `bool`, `u8` to
  `u64`, `i8` to `i64`, `f32`, `f64`, `string`, and `str` as an input. `u33` to `u53` and
  `i33` to `i53` are `f64` in the world, so that a caller in JavaScript gets
  [no `BigInt`](../build/next.md#components) for them. A name with an upper case letter, a
  word that starts with a digit, or one of this filter's own prefixes is not offered.
- An offered function whose name is a word of `api.wit` is a root. The filter lowers a
  function only if a root reaches it, so neither a text nor an unsupported form of another
  function comes into the way. If there is no root, there is no module.
- A function with a string gets a function around it, since a `string` is one address here
  and two words in the Canonical ABI, where a `str` is the same two words as here.
  `cabi_realloc` makes room for the inputs.
- So does a function with an integer that is an `f64` in the world. It changes such an input
  with `to_u` or `to_s` and the result with `from_u` or `from_s`. A `check` compares the
  float with what the integer gives back, so a fraction traps, and another one keeps the
  value inside its type. `to_u` and `to_s` themselves trap for a NaN and an infinity.
- Each `cabi_post_NAME` sets the cursor of the memory back and clears what the call used.
  This is sound because a constant makes its value again at each use. Only a lent array
  stays in static memory. One that would keep the address of a block, as of a text that
  a call joins, is refused here, so no address outlives a call.

## The memory of a program

With `W` a module has the memory of a library: a heap that only grows, no drops and a trap
without room. That makes the smallest components. But a handler, a scope of a provider and a
function value that can fail need more. With `WP` the functions are lowered as those of a
program, so `box`, `vec` and texts come from free lists, each owner is dropped and a request
without room fails with `oom`. The exports of the world take the place of `main`.

- The heap is that of a [command](command.md): up to 64 MiB, whose pages cost nothing until a
  call uses them, and no runs of pages.
- All of its state is in the [request header](requests.lyr). So `cabi_post_NAME` clears the
  header, and the next call finds the memory as the first one did, whatever a call left.
- A program says on the error output why it stops. A component has no stream that its world
  does not name, so it traps.
- A closure that leaves the frame of its maker makes `coda_lower` lower the module a second
  time. So it reads the text of the world once, in front of both.

[`lyr build --world`](../cli/world.lyr) asks for `W` first and for `WP` only after a refusal,
so a component that needs none of this stays as small. After a refusal of a recursion it asks
for `WPR`. `env.std.http` needs `WP`: [`answered`](../std/next/http/exchange.lyr) runs the
program under a handler, and `http.play` works in a component too.

## Size and tests

A component takes
[as many bytes](../../coda/graph/wire.md#constants-in-webassembly) from either format.

[Suite 84](../../tests/compiler/coda/api/README.md) holds this mode to modules of sources
that have nothing but what a world needs.
