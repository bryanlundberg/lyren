# Implicit bindings

```lyren full
let ticket := new u32

let score :=
  | t -> (run : t -> u32,)

let read : {d : score t} -> t -> u32 :=
  | x -> d.run x

let {points : score ticket} := (run := (| _ -> u32 1),)

let bonus : score ticket := (run := (| _ -> u32 9),)

let main :=
  | () -> (read (ticket 2), read {d := bonus} (ticket 2))
```

By [chapter 18](../.x/spec/18-interfaces.md#implicit-bindings) this is `(1, 9)`. A record
with type parameters is a protocol, and a value of it a dictionary.

- **Three steps.** The parse filter writes `read` with an ordinary first input and each
  binding with a signature, see [implicits.lyr](implicits.lyr). A call that names no
  dictionary gets a place for one. [dictionaries.lyr](dictionaries.lyr) chooses what stands
  there from the finished type, and the evaluator and the generator read its name.
- **Tiers.** An argument in braces comes first, then the one local of the type, which
  braces bind in a block or in the signature of the function, then the canonical one of
  the unit. Two locals of the type are `ambiguous` at the call, also from different blocks
  and with one value. No dictionary is `evidence` there.
- **When.** The end of a declaration chooses among the locals, before a numeral takes its
  default. So `read 3` is `ambiguous` and `read (u32 3)` is not. The canonical ones follow
  once the whole unit has its types.
- **Canonical ones.** The module that declares the first type which the protocol takes
  owns the dictionary, and that of the protocol where no module declares the type, as for
  `score u32`. One from another module, and a second one for a type, are `evidence` at its
  name. Without `{pub}` only its own module finds it. With it every module that sees it has
  to see each name written in its type, even a transparent alias. A hidden name
  there is `scope` at that name.
- **Values that serve again.** Any number of calls may take one dictionary, so its value
  has to copy, wherever it is bound. An owner in a field would have several owners else.
  This includes a function input used to fill a place. The call takes it before
  the arguments that tell its type. Pass a non-copying input explicitly to move it
  in source order. The initializer has to be pure, which is `effect` otherwise.
- **Loans.** A place uses the local as its name would, so its loans and captures count. The
  arguments behind the place tell its type and are checked first, so a local of another
  type is not used.
- **Order.** The checker, evaluator and generators visit named dictionaries in
  [source order](../.x/spec/28-computation.md) using [the same walk](argument_order.lyr).
  Each keeps its own input type and loan number. The checker sends the inferred type
  arguments to the generator so a literal can precede the argument that fixes its type.
- **Values.** `read` without a call chooses where it is named, so `map read xs` works.
- **Cycles.** Each chosen canonical declaration is checked once. A value leads to
  the declaration its name resolves to. A field label or a local of the same name
  adds no such edge. Types in signatures can still lead to defaults and initializers.
  What a declaration leads to waits in a list, so a long chain of functions behind a
  dictionary takes no more [depth](limits.md) than a short one.

Unsupported, each at the place named here:

| Form | Verdict |
| --- | --- |
| A binder behind an explicit input, in the type of a local function or in that of an input | `type` or `binder` at the binder |
| A protocol without type parameters, and a type that is none | `binder` at the name |
| A dictionary whose value does not copy | `binder` at the name |
| A canonical dictionary with type parameters, as for each `option t`, so no dictionary has prerequisites | `generic` at the letter |
| A type that nothing tells, and a local that a nearer name hides | `generic` at the call |
| A canonical one with a scope between a module and all of them, as `{package}`, from another module | `visibility` at the call |
| A canonical one whose value leads back to itself through a place. The walk reads the signatures on its way too, since a default call or an omitted field runs code of a type that only they name | `recursion` at that place |
| A dictionary of `env.std.sized` for a type of the unit | `generic` at its name |

[INF.DICT](../.x/tests/inference/evidence/selection.lyr) shows the rules.
