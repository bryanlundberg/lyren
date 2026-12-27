# Glued types

[Contents](README.md) · [Checking](12-kernel.md) · [Universes](11-levels.md) · [Formal judgments](41-semantics.md)

These rules make a path between two types out of an equivalence. They use the paths,
faces and compositions of [chapter 12](12-kernel.md#paths-by-points).

## Types and paths

A glued type is a type b with an equivalence from another type on each of some faces.
Where such a face holds, it is that other type. No program writes one. It comes from
the prelude name `ua`, which takes an equivalence to a path between its types. This is
the stage contract of the
[dependent checker](../../compiler/dependent/paths.md#equal-types):

```text
ua f g s c d : a = b    for a, b : type u, f : a -> b and
  g : b -> a
  s : ∀ (y : b) -> y = f (g y)
  c : ∀ (y : b) (x : a) (q : y = f x) -> g y = x
  d : ∀ (y : b) (x : a) (q : y = f x) -> path {| i -> y = f (c y x q i)} (s y) q

ua f g s c d = | i -> glue b [i = 0 -> (a, f, g, s, c, d), i = 1 -> (b, same)]

glue b [r -> (t, e), ..] : type u    for b : type u, with t : type u and e an
                                     equivalence from t to b where r holds
glue b [r -> (t, e), ..] = t         where r holds
```

- **Equivalence.** For each y the pair of g y and s y is one x with a path from y to
  f x, and c and d lead from it to each other one. So the fibers of f are contractible,
  as section 6 of [CCHM](https://arxiv.org/abs/1611.02108v1) asks. The parts are
  inputs of their own, which needs no pairs. `same` is the equivalence of b with
  itself.
- **Two inverses.** A map with an inverse on both sides is not enough. It is if the two
  proofs [fit together](../../compiler/examples/dependent/equivalence.lyr), and then c
  and d follow by induction along q.
- **Ends.** `ua f g s c d` is a at 0 and b at 1 by conversion. At another place it is
  neither, also if a and b are one type and f is the identity. An element of a or b is
  no element of it (E38). A [glued element](#glued-elements) is.
- **Domains.** The map has a plain function type `a -> b`, without a usage and without a
  result that depends on the input. Both types live in one universe. Everything else is
  rejected (E37). `ua` without a map has no type (E36).
- **Usage.** A value can move along the path by the map, so `ua` uses f and the four
  proofs, and none of them can be erased (E49). It does not use a and b.
- **Conversion.** Two glued types convert if the types b do and if they have the same
  faces in the same order with equal types, maps and proofs. So the paths of two maps
  differ, and so do those of two proofs about one map.
- **What stays.** A transport along a line of glued types is neutral, and no code comes
  from it (E47).
- **Kernel.** It checks each equivalence on each cell of its face, with the endpoints of
  the cell in place of the dimensions in the equivalence, in b and in the types of all
  variables in scope. It states the types of the four proofs itself. Two sides must have
  the same equivalence on each cell that both have.

## Glued elements

An element of a glued type has a base in b and a point of each t on its face, which the
map there takes to the base. No program writes one. The prelude names `glue` and
`unglue` lead between the paths over a line of glued types and those between the bases
of their ends:

```text
glue q   : path {| i -> ua f g s c d i} x y    for q : f x = y
unglue h : f x = y                             for h : path {| i -> ua f g s c d i} x y

glue q   = | i -> elem [i = 0 -> x, i = 1 -> y] (q i)
unglue h = | i -> base (h i)

elem [r -> x, ..] z : glue b [r -> (t, e), ..]    for z : b, with x : t and e x = z
                                                  where r holds
elem [r -> x, ..] z = x                           where r holds
base w : b                                        for w : glue b [r -> (t, e), ..]
base w = e w                                      where r holds
base (elem [r -> x, ..] z) = z
w = elem [r -> w, ..] (base w)
```

A composition in a glued type is an element again. Its point on a side is the
composition in t, and its base follows the images of that one. These are the rules of
CCHM, section 6:

```text
comp (glue b [r -> (t, e), ..]) [f -> u] w
  = elem [r -> comp t [f -> u] w, ..]
      (comp b [f -> base u, r -> e (to i), ..] (base w))
to i = comp t [f -> u at (i ∧ k), i = 0 -> w] w
```

- **Inputs.** `glue` takes the type of its result from outside. It has to be a path over
  a line of glued types where each face is one end of that line (E38). `unglue` takes a
  path over such a line (E37). A bare `glue` or `unglue` has no type (E36).
- **Ends.** The path q leads from the base of x to that of y (E37). Along `ua f g s c d`
  these are f x and y itself.
- **Conversion.** An element and another term of its type convert if their bases do and
  if they have equal points on each cell of each side. So one base with two points on a
  side is two elements.
- **Usage.** `glue q` uses q, x and y. `unglue h` uses h and all maps and proofs of the
  line. None of them can be erased (E49).
- **Kernel.** It asks for a base in b and one point for each side, on the same faces. On
  each cell the point has to be of the type t there, and its map has to take it to the
  base. Two points must agree on each cell that both have. For a base it checks the
  glued type and that the element has it.
