# Changes to glued types

The [kernel probe](mutations.md) checks a program, changes its evidence and checks that
again. These are its cases for [chapter 47](../../../lyren/.x/spec/47-glued-types.md).

The first filter has the
[evidence of glued types](../../../lyren/compiler/dependent/tests/cases.glue.lyr), for
the [rules of chapter 47](../../../lyren/.x/spec/47-glued-types.md). The program
takes types a and b, a map f from a to b, all proofs that it is an equivalence, and x in
a. Cases 0 to 20 and 42 move x along a line of glued types over b that they build from
these inputs. The first side is f where the dimension of the line is 0.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0–1 | x as it is, and moved to b without a side | 0, K |
| 2–6 | Take a map, an inverse or one of the three proofs that asks for its input once | 1, E38@4 and LF |
| 7 | Let a live in a higher universe than b | 1, E38@4 and LF |
| 8 | A face about a dimension that nothing binds | 1, E38@4 and LF |
| 9 | Two sides on one face whose last proofs differ | 1, E38@4 and LF |
| 10 | The same side twice | 0, K |
| 11 | A second side, at 1, with the map of case 2 | 1, E38@4 and LF |
| 12 | The first side at both ends | 0, K |
| 13 | One side at both ends over a line of types from b to another one | 1, E38@4 and LF |
| 14 | It at the start alone, over that line | 0, K |
| 15 | A map that is f only at the start | 0, K |
| 16 | Claim b, although the glued type without a side is not b | 1, E38@4 and LF |
| 17 | Claim a, which is the type at the other end | 1, E38@4 and LF |
| 18 | Put the map in place of the equivalence | 1, E38@4 and LF |
| 19 | Put the equivalence in place of the sides | 1, E38@0 and LF |
| 20 | Claim a glued type over another type, both without a side | 1, E38@4 and LF |
| 21 | A constructor that takes a glued type over the functions of numbers | 0, K |
| 22 | The same over functions from the sum itself | 1, E38@4 and LF |
| 23 | Such functions as the type of a side that holds nowhere | 1, E38@4 and LF |
| 42 | A second side, at 1, with the equivalence of a with itself | 1, E38@4 and LF |

Without a premise of the kernel one of them gives another answer: 2 to 7 for the parts
of an equivalence, 8 for a face, 9 for two sides that hold together, 11 for the second
side, 13 for the second cell and 42 for an equivalence without a map. In 14 and 15 the
type and the map have a meaning on the cell alone, so the kernel would refuse them if it did not go there. The sources
PRF.GLUE.008 to 013 ask the same of both halves.

That a side holds an equivalence at all has no such case. A side with another record
gives no type where it holds, and every line of types is read at its ends.

The other cases return a path that they give by a [glued
element](../../../lyren/.x/spec/47-glued-types.md#glued-elements) or a base at each
place. The line has f at 0 and the equivalence of b with itself at 1. The element is
between x and f x, with f x as its base. In 39 to 41 and 44 to 46 any two elements of a
are one, and the map takes each x to one e.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 24 | The element as it is | 0, K |
| 25 | f (g (f x)) as its base | 1, E38@4 and LF |
| 26 | That one as its point at 1 | 1, E38@4 and LF |
| 27–28 | Leave the second point out, or give one more | 1, E38@4 and LF |
| 29 | The two points in the other order | 1, E38@4 and LF |
| 30 | b as the type of the element | 1, E38@4 and LF |
| 31 | One side at both ends, with a base that is f x only at 0 | 1, E38@4 and LF |
| 32 | The same with the base f x | 0, K |
| 33 | The base of the element | 0, K |
| 34 | The base of x, which is no glued element | 1, E38@4 and LF |
| 35 | The base over a type with another last proof | 1, E38@4 and LF |
| 36 | The base by a side that holds everywhere, over a type that f does not lead to | 1, E38@4 and LF |
| 37 | The same over b | 0, K |
| 38 | The base over another type than b | 1, E38@4 and LF |
| 39 | Two sides on one face with the point x | 0, K |
| 40 | The same with x and e | 1, E38@4 and LF |
| 41 | A proof that the map takes to e as well, in place of the point | 1, E38@4 and LF |
| 43 | A base of type a, over b without a side | 1, E38@4 and LF |
| 44 | `refl` for two elements with one base and different points at 1 | 1, E38@4 and LF |
| 45 | The same with one point | 0, K |
| 46 | A second point on the first face again | 1, E38@4 and LF |
| 47 | `refl` for a box and the element that the chapter gives for it | 0, K |
| 48 | The same with the points in place of the element in the sides of its base | 1, E38@4 and LF |
| 49 | 24 over a line whose second equivalence is written out | 1, E38@4 and LF |
| 50 | 24, if a type takes no result from the [cell](../../../lyren/compiler/dependent/arena.lyr) of another record | 0, K |
| 51 | 24, if it takes none from a record that is no cell | 0, K |
| 52 | 24 with a cell that says something wrong, under the key of the first substitution of the kernel | 0, K |

Without a premise of the kernel one of them gives another answer: 25 and 31 for a base
that does not meet its points, 27 and 28 for their number, 30 for the type of an
element, 31 for the second cell, 35 for the element of a base, 36 for its type, 40 for
two points that hold together, 41 for the type of a point, 43 for that of a base and 46
for the faces. Case 47 fails without any part of the rule for boxes. In 48 both elements
are one by the paper too. The checker refuses it, since two boxes compare their sides
also off their faces. Case 52 fails if the kernel does not clear the cells of the
evidence first.

Three premises have no such case. The type of an element is checked although each type
that it can meet was checked before. Two bases compare their types and sides too, and
one element has only one type. A base asks for the type of the element that it takes
apart, and each element that a transport puts there has the type at that place.

The kernel has no rule of its own for transport along glued types, so no evidence can
miss one. The [rows](../../../lyren/.x/tests/evidence/paths/moves.lyr) and the
[attacks](../../soundness/README.md) test each step of the shared code.

## Lines of types

A side of a [box of types](../../../lyren/.x/spec/47-glued-types.md#boxes-of-types) has a
line of types in place of a map. The kernel asks for its ends and writes out no map and
no proof. [The next filter](../../../lyren/compiler/dependent/tests/cases.lines.lyr) has
the reason. Its program takes types t and a and a path p between them, about which
nothing is known. Case 0 returns the path that `ua` would make of the five parts that
[glue.lyr](../../../lyren/compiler/dependent/glue.lyr) has for that line. The kernel
checks each of them, so they hold for every path that is given in place of p.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0 | All five parts, written out | 0, K |
| 1 | The map gives its input | 1, E38@4 and LF |
| 2 | So does the inverse | 1, E38@4 and LF |
| 3 | The first proof stays at y | 1, E38@4 and LF |
| 4 | The second one stays at the inverse of y | 1, E38@4 and LF |
| 5 | The last one ends in the points of q, where q is asked for | 1, E38@4 and LF |
| 6 | The line itself | 0, K |
| 7 | The line from t to a, where one from a to t is asked for | 1, E38@4 and LF |
| 8 | A path from a to t that is not given by its points | 1, E38@4 and LF |
| 9 | The line for a side whose type is a | 1, E38@4 and LF |
| 10 | The line that stays at a, for that side | 0, K |
| 11 | A line about a dimension that nothing binds | 1, E38@4 and LF |
| 12 | A link in place of the line | 1, E38@4 and LF |
| 13 | The line that stays at t, whose start is not a | 1, E38@4 and LF |
| 14 | A map besides the line | 1, E38@4 and LF |

Without a premise of the kernel one of them gives K: 8 for the form of the line, 13 for
its start and 9 for its end.
